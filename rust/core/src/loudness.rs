//! Integrated loudness (ITU-R BS.1770-4 / EBU R128) and sample peak.
//!
//! Used for volume normalization: each track gets one fixed gain, so its
//! dynamics are untouched. K-weighting coefficients are derived for any
//! sample rate (same formulas as libebur128), blocks are 400 ms with 75 %
//! overlap, gated at -70 LUFS absolute and -10 LU relative.
use crate::{player::AudioSource, AudioResult, Frame};

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Loudness {
    /// Integrated loudness in LUFS.
    pub lufs: f64,
    /// Highest absolute sample value (linear, 1.0 = full scale).
    pub peak: f32,
}

#[derive(Clone, Copy, Default)]
struct Biquad {
    b: [f64; 3],
    a: [f64; 2],
    z: [f64; 2],
}
impl Biquad {
    fn run(&mut self, x: f64) -> f64 {
        let y = self.b[0] * x + self.z[0];
        self.z[0] = self.b[1] * x - self.a[0] * y + self.z[1];
        self.z[1] = self.b[2] * x - self.a[1] * y;
        y
    }
}
fn k_weighting(rate: f64) -> [Biquad; 2] {
    let pi = std::f64::consts::PI;
    // Stage 1: high shelf (+4 dB above ~1.7 kHz), models the head.
    let (f0, g, q) = (1681.974450955533, 3.999843853973347, 0.7071752369554196);
    let k = (pi * f0 / rate).tan();
    let vh = 10f64.powf(g / 20.);
    let vb = vh.powf(0.4996667741545416);
    let a0 = 1. + k / q + k * k;
    let shelf = Biquad {
        b: [(vh + vb * k / q + k * k) / a0, 2. * (k * k - vh) / a0, (vh - vb * k / q + k * k) / a0],
        a: [2. * (k * k - 1.) / a0, (1. - k / q + k * k) / a0],
        z: [0.; 2],
    };
    // Stage 2: high-pass (~38 Hz), the "RLB" curve.
    let (f0, q) = (38.13547087602444, 0.5003270373238773);
    let k = (pi * f0 / rate).tan();
    let a0 = 1. + k / q + k * k;
    let hp = Biquad {
        b: [1., -2., 1.],
        a: [2. * (k * k - 1.) / a0, (1. - k / q + k * k) / a0],
        z: [0.; 2],
    };
    [shelf, hp]
}

/// Streaming meter: push stereo frames, then `finish`.
pub struct Meter {
    filters: [[Biquad; 2]; 2],
    sub_len: usize,
    acc: f64,
    count: usize,
    subs: Vec<f64>,
    peak: f32,
}
impl Meter {
    pub fn new(rate: u32) -> Self {
        let rate = rate.max(8000) as f64;
        let k = k_weighting(rate);
        Self {
            filters: [k, k],
            sub_len: (rate / 10.).round() as usize,
            acc: 0.,
            count: 0,
            subs: Vec::new(),
            peak: 0.,
        }
    }
    pub fn push(&mut self, f: Frame) {
        if !(f.l.is_finite() && f.r.is_finite()) {
            return;
        }
        self.peak = self.peak.max(f.l.abs()).max(f.r.abs());
        let mut e = 0.;
        for (c, x) in [f.l, f.r].into_iter().enumerate() {
            let [s, h] = &mut self.filters[c];
            let y = h.run(s.run(x as f64));
            e += y * y;
        }
        self.acc += e;
        self.count += 1;
        if self.count == self.sub_len {
            self.subs.push(self.acc / self.sub_len as f64);
            self.acc = 0.;
            self.count = 0;
        }
    }
    /// None when the audio is shorter than one 400 ms block or entirely silent.
    pub fn finish(&self) -> Option<Loudness> {
        let blocks: Vec<f64> = self.subs.windows(4).map(|w| w.iter().sum::<f64>() / 4.).collect();
        let lufs = |e: f64| -0.691 + 10. * e.log10();
        let abs: Vec<f64> = blocks.iter().copied().filter(|&e| e > 0. && lufs(e) > -70.).collect();
        if abs.is_empty() {
            return None;
        }
        let rel = lufs(abs.iter().sum::<f64>() / abs.len() as f64) - 10.;
        let gated: Vec<f64> = abs.into_iter().filter(|&e| lufs(e) > rel).collect();
        if gated.is_empty() {
            return None;
        }
        Some(Loudness {
            lufs: lufs(gated.iter().sum::<f64>() / gated.len() as f64),
            peak: self.peak,
        })
    }
}

/// Measure a whole source from its start. Reads in fixed blocks; memory is constant.
pub fn measure(source: &mut dyn AudioSource, rate: u32) -> AudioResult<Option<Loudness>> {
    let mut meter = Meter::new(rate);
    let mut buf = vec![Frame::default(); 4096];
    loop {
        let n = source.read(&mut buf)?;
        if n == 0 {
            break;
        }
        for &f in &buf[..n] {
            meter.push(f)
        }
    }
    Ok(meter.finish())
}

/// Linear gain that brings `lufs` to `target`, never lifting the peak above
/// -1 dBFS and never boosting more than `max_boost_db`.
pub fn gain(lufs: f64, peak: f32, target: f64, max_boost_db: f64) -> f32 {
    if !lufs.is_finite() {
        return 1.;
    }
    let mut db = (target - lufs).min(max_boost_db);
    if db > 0. && peak > 0. {
        let headroom = -1. - 20. * (peak as f64).log10();
        db = db.min(headroom.max(0.));
    }
    10f64.powf(db / 20.) as f32
}

#[cfg(test)]
mod tests {
    use super::*;
    fn sine(rate: u32, hz: f64, amp: f64, secs: f64) -> Meter {
        let mut m = Meter::new(rate);
        for i in 0..(rate as f64 * secs) as usize {
            let v = (amp * (2. * std::f64::consts::PI * hz * i as f64 / rate as f64).sin()) as f32;
            m.push(Frame { l: v, r: v });
        }
        m
    }
    #[test]
    fn ebu_tech_3341_sine_at_minus_23_dbfs_is_minus_23_lufs() {
        for rate in [44_100, 48_000, 16_000] {
            let l = sine(rate, 997., 10f64.powf(-23. / 20.), 20.).finish().unwrap();
            assert!((l.lufs + 23.).abs() < 0.1, "{rate} Hz: {}", l.lufs);
        }
    }
    #[test]
    fn six_db_quieter_measures_six_lu_lower() {
        let a = sine(48_000, 997., 0.5, 10.).finish().unwrap().lufs;
        let b = sine(48_000, 997., 0.25, 10.).finish().unwrap().lufs;
        assert!(((a - b) - 6.02).abs() < 0.05);
    }
    #[test]
    fn silence_and_tiny_clips_have_no_loudness() {
        assert!(sine(48_000, 997., 0., 5.).finish().is_none());
        assert!(sine(48_000, 997., 0.5, 0.2).finish().is_none());
    }
    #[test]
    fn gain_attenuates_loud_tracks_and_protects_peaks_when_boosting() {
        // Loud master: -8 LUFS to -14 → -6 dB.
        assert!((20. * (gain(-8., 1., -14., 6.) as f64).log10() + 6.).abs() < 1e-3);
        // Quiet track with a peak at -3 dBFS: wants +6 dB, gets only +2 dB.
        let p = 10f32.powf(-3. / 20.);
        assert!((20. * (gain(-20., p, -14., 6.) as f64).log10() - 2.).abs() < 1e-3);
        // Never more than the boost limit.
        assert!((20. * (gain(-40., 0.01, -14., 6.) as f64).log10() - 6.).abs() < 1e-3);
        assert_eq!(gain(f64::NAN, 1., -14., 6.), 1.);
    }
}
