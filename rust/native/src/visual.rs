//! Bounded analysis of mixed audio on the decoder worker, never on the CPAL callback.
//! FFT uses a Hann window and a radix-2 transform. Values are log-normalized from -85 dB.
use maxound_core::Frame;
const N: usize = 2048;
const BANDS: usize = 32;
const WAVE: usize = 96;
#[derive(Clone, Debug)]
#[cfg_attr(feature = "library", derive(serde::Serialize))]
pub struct Signal {
    pub bands: Vec<f32>,
    pub wave: Vec<f32>,
    pub peak: f32,
}
pub struct Analyzer {
    buffer: [f32; N],
    at: usize,
    rate: u32,
    previous: [f32; BANDS],
    re: [f32; N],
    im: [f32; N],
    window: [f32; N],
}
impl Analyzer {
    pub fn new(rate: u32) -> Self {
        let mut window = [0.; N];
        for (i, v) in window.iter_mut().enumerate() {
            *v = 0.5 - 0.5 * (2. * std::f32::consts::PI * i as f32 / (N - 1) as f32).cos();
        }
        Self {
            buffer: [0.; N],
            at: 0,
            rate: rate.max(1),
            previous: [0.; BANDS],
            re: [0.; N],
            im: [0.; N],
            window,
        }
    }
    pub fn reset(&mut self) {
        self.at = 0;
        self.previous.fill(0.);
    }
    pub fn push(&mut self, frame: Frame) -> Option<Signal> {
        // Preserve stereo energy better than raw L+R for opposite phase signals:
        // for a stereo opposition use left; otherwise use the mono waveform.
        let mono = (frame.l + frame.r) * 0.5;
        self.buffer[self.at] = if mono.abs() < 0.01 * (frame.l.abs() + frame.r.abs()) {
            frame.l
        } else {
            mono
        };
        self.at += 1;
        if self.at < N {
            return None;
        }
        self.at = 0;
        let bits = N.trailing_zeros();
        for i in 0..N {
            let j = i.reverse_bits() >> (usize::BITS - bits);
            self.re[j] = self.buffer[i] * self.window[i];
            self.im[j] = 0.;
        }
        let mut len = 2;
        while len <= N {
            let angle = -2. * std::f32::consts::PI / len as f32;
            let (si, co) = angle.sin_cos();
            for start in (0..N).step_by(len) {
                let (mut wr, mut wi) = (1., 0.);
                for k in 0..len / 2 {
                    let i = start + k;
                    let j = i + len / 2;
                    let tr = wr * self.re[j] - wi * self.im[j];
                    let ti = wr * self.im[j] + wi * self.re[j];
                    let (r, im) = (self.re[i], self.im[i]);
                    self.re[j] = r - tr;
                    self.im[j] = im - ti;
                    self.re[i] = r + tr;
                    self.im[i] = im + ti;
                    (wr, wi) = (wr * co - wi * si, wr * si + wi * co);
                }
            }
            len *= 2;
        }
        let hi = 16000f32.min(self.rate as f32 / 2.);
        for b in 0..BANDS {
            let bin = |i: usize| {
                35. * (hi / 35.).powf(i as f32 / BANDS as f32) * N as f32 / self.rate as f32
            };
            let start = (bin(b).floor() as usize).clamp(1, N / 2 - 1);
            let end = (bin(b + 1).ceil() as usize).clamp(start, N / 2 - 1);
            let mag = (start..=end)
                .map(|i| (self.re[i] * self.re[i] + self.im[i] * self.im[i]).sqrt() * 4. / N as f32)
                .fold(0., f32::max);
            let level = ((20. * mag.max(1e-8).log10() + 85.) / 73.).clamp(0., 1.);
            self.previous[b] = self.previous[b] * 0.35 + level * 0.65;
        }
        let peak = self
            .buffer
            .iter()
            .map(|x| x.abs())
            .fold(0., f32::max)
            .clamp(0., 1.);
        Some(Signal {
            bands: self.previous.to_vec(),
            wave: (0..WAVE)
                .map(|i| self.buffer[i * N / WAVE].clamp(-1., 1.))
                .collect(),
            peak,
        })
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn tone_spectrum_localizes_frequency_and_silence() {
        let mut a = Analyzer::new(48000);
        let mut result = None;
        for i in 0..N * 3 {
            let v = (2. * std::f32::consts::PI * 1000. * i as f32 / 48000.).sin() * 0.5;
            result = a.push(Frame { l: v, r: v }).or(result)
        }
        let s = result.unwrap();
        let (max, _) = s
            .bands
            .iter()
            .enumerate()
            .max_by(|a, b| a.1.total_cmp(b.1))
            .unwrap();
        assert!((15..=19).contains(&max), "band {max}");
        assert!(s.peak > 0.45 && s.peak < 0.51);
        assert_eq!(s.wave.len(), 96);
        a.reset();
        let mut blank = None;
        for _ in 0..N {
            blank = a.push(Frame::ZERO).or(blank)
        }
        assert!(blank.unwrap().bands.iter().all(|x| *x == 0.));
    }
}
