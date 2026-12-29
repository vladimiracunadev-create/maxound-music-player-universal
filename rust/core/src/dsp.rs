use std::f64::consts::PI;

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Frame {
    pub l: f32,
    pub r: f32,
}
impl Frame {
    pub const ZERO: Self = Self { l: 0.0, r: 0.0 };
    pub fn mono(x: f32) -> Self {
        Self { l: x, r: x }
    }
    pub fn scale(self, gain: f32) -> Self {
        Self {
            l: self.l * gain,
            r: self.r * gain,
        }
    }
    pub fn combine(self, other: Self, a: f32, b: f32) -> Self {
        Self {
            l: self.l * a + other.l * b,
            r: self.r * a + other.r * b,
        }
    }
    pub fn finite_clamped(self) -> Self {
        fn safe(x: f32) -> f32 {
            if x.is_finite() {
                x.clamp(-1., 1.)
            } else {
                0.
            }
        }
        Self {
            l: safe(self.l),
            r: safe(self.r),
        }
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub enum Curve {
    #[default]
    Linear,
    Smooth,
}
pub fn gains(progress: f32, curve: Curve) -> (f32, f32) {
    // f32::clamp passes NaN through; a 0/0 progress (zero-length fade, e.g.
    // from the WebAssembly ABI) must still yield finite, complementary gains.
    let p = if progress.is_nan() {
        1.
    } else {
        progress.clamp(0., 1.)
    };
    let t = match curve {
        Curve::Linear => p,
        Curve::Smooth => p * p * (3. - 2. * p),
    };
    (1. - t, t)
}
pub const BANDS: [f64; 7] = [60., 150., 400., 1000., 2400., 6000., 12000.];
/// Bandas ISO por octava (31 Hz–16 kHz).
pub const BANDS_10: [f64; 10] = [
    31., 62., 125., 250., 500., 1000., 2000., 4000., 8000., 16000.,
];
/// Distribución de media octava de los ecualizadores clásicos de 18 bandas.
pub const BANDS_18: [f64; 18] = [
    55., 77., 110., 156., 220., 311., 440., 622., 880., 1250., 1750., 2500., 3500., 5000.,
    7000., 10000., 14000., 20000.,
];
pub const MAX_BANDS: usize = 18;
/// Centros de banda y Q para un número admitido (7, 10 o 18); cualquier otro usa 7.
pub fn layout(count: usize) -> (&'static [f64], f64) {
    match count {
        10 => (&BANDS_10, 1.41),
        18 => (&BANDS_18, 2.87),
        _ => (&BANDS, 1.),
    }
}
/// Ganancias en dB de una distribución admitida. Es `Copy` para que `Options` lo siga siendo.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct EqGains {
    count: u8,
    gains: [f32; MAX_BANDS],
}
impl Default for EqGains {
    fn default() -> Self {
        Self {
            count: 7,
            gains: [0.; MAX_BANDS],
        }
    }
}
impl EqGains {
    /// Una longitud no admitida queda como curva plana de 7 bandas; los valores se limitan a ±12 dB.
    pub fn new(values: &[f32]) -> Self {
        if layout(values.len()).0.len() != values.len() {
            return Self::default();
        }
        let mut gains = [0.; MAX_BANDS];
        for (g, v) in gains.iter_mut().zip(values) {
            *g = if v.is_finite() { v.clamp(-12., 12.) } else { 0. }
        }
        Self {
            count: values.len() as u8,
            gains,
        }
    }
    pub fn values(&self) -> &[f32] {
        &self.gains[..usize::from(self.count)]
    }
}

#[derive(Clone, Copy)]
struct Biquad {
    b: [f64; 3],
    a: [f64; 2],
    z: [[f64; 2]; 2],
}
impl Default for Biquad {
    fn default() -> Self {
        Self {
            b: [1., 0., 0.],
            a: [0., 0.],
            z: [[0.; 2]; 2],
        }
    }
}
#[derive(Clone, Copy)]
enum Filter {
    LowShelf,
    Peak,
    HighShelf,
}
impl Biquad {
    // RBJ audio EQ cookbook. Transposed direct form II, double precision state.
    fn configured(kind: Filter, rate: u32, freq: f64, gain: f64, q: f64) -> Self {
        if gain.abs() < 1e-8 || rate < 1000 {
            return Self::default();
        }
        let w = 2. * PI * freq.min(f64::from(rate) * 0.45) / f64::from(rate);
        let (s, c) = w.sin_cos();
        let a = 10_f64.powf(gain / 40.);
        let alpha = s / (2. * q); // peaking
        let beta = 2. * a.sqrt() * (s / 2. * 2_f64.sqrt()); // shelving S=1
        let (b0, b1, b2, a0, a1, a2) = match kind {
            Filter::Peak => (
                1. + alpha * a,
                -2. * c,
                1. - alpha * a,
                1. + alpha / a,
                -2. * c,
                1. - alpha / a,
            ),
            Filter::LowShelf => (
                a * ((a + 1.) - (a - 1.) * c + beta),
                2. * a * ((a - 1.) - (a + 1.) * c),
                a * ((a + 1.) - (a - 1.) * c - beta),
                (a + 1.) + (a - 1.) * c + beta,
                -2. * ((a - 1.) + (a + 1.) * c),
                (a + 1.) + (a - 1.) * c - beta,
            ),
            Filter::HighShelf => (
                a * ((a + 1.) + (a - 1.) * c + beta),
                -2. * a * ((a - 1.) + (a + 1.) * c),
                a * ((a + 1.) + (a - 1.) * c - beta),
                (a + 1.) - (a - 1.) * c + beta,
                2. * ((a - 1.) - (a + 1.) * c),
                (a + 1.) - (a - 1.) * c - beta,
            ),
        };
        Self {
            b: [b0 / a0, b1 / a0, b2 / a0],
            a: [a1 / a0, a2 / a0],
            z: [[0.; 2]; 2],
        }
    }
    fn magnitude(&self, w: f64) -> f64 {
        let (s1, c1) = w.sin_cos();
        let (s2, c2) = (2. * w).sin_cos();
        let num = (self.b[0] + self.b[1] * c1 + self.b[2] * c2).hypot(self.b[1] * s1 + self.b[2] * s2);
        let den = (1. + self.a[0] * c1 + self.a[1] * c2).hypot(self.a[0] * s1 + self.a[1] * s2);
        num / den.max(1e-12)
    }
    fn sample(&mut self, i: usize, x: f32) -> f32 {
        let x = f64::from(x);
        let y = self.b[0] * x + self.z[i][0];
        self.z[i][0] = self.b[1] * x - self.a[0] * y + self.z[i][1];
        self.z[i][1] = self.b[2] * x - self.a[1] * y;
        // Suppress denormals and malformed stream values.
        for z in &mut self.z[i] {
            if !z.is_finite() || z.abs() < 1e-25 {
                *z = 0.;
            }
        }
        if y.is_finite() {
            y as f32
        } else {
            0.
        }
    }
    fn process(&mut self, frame: Frame) -> Frame {
        Frame {
            l: self.sample(0, frame.l),
            r: self.sample(1, frame.r),
        }
    }
}
pub struct Equalizer {
    rate: u32,
    filters: [Biquad; MAX_BANDS],
    count: usize,
    headroom: f32,
    enabled: bool,
}
impl Equalizer {
    pub fn new(rate: u32) -> Self {
        Self {
            rate,
            filters: [Biquad::default(); MAX_BANDS],
            count: 0,
            headroom: 1.,
            enabled: false,
        }
    }
    pub fn set(&mut self, eq: EqGains) {
        let gains = eq.values();
        let (bands, q) = layout(gains.len());
        let last = gains.len() - 1;
        let mut largest = 0_f32;
        for (i, &g) in gains.iter().enumerate() {
            largest = largest.max(g);
            let kind = if i == 0 {
                Filter::LowShelf
            } else if i == last {
                Filter::HighShelf
            } else {
                Filter::Peak
            };
            self.filters[i] = Biquad::configured(kind, self.rate, bands[i], f64::from(g), q);
        }
        self.count = gains.len();
        self.enabled = gains.iter().any(|g| g.abs() > 0.001);
        // Las bandas vecinas se suman: se deja margen para el pico real de toda la curva.
        let peak = if largest > 0. { self.peak_db() } else { 0. };
        self.headroom = 10_f64.powf(-peak.max(0.) / 20.) as f32;
    }
    /// Mayor refuerzo de la cadena en dB, medido en una rejilla logarítmica de 20 Hz a Nyquist.
    fn peak_db(&self) -> f64 {
        let nyquist = f64::from(self.rate) * 0.5;
        (0..=240)
            .map(|i| {
                let f = 20. * (nyquist / 20.).powf(f64::from(i) / 240.);
                self.filters[..self.count]
                    .iter()
                    .map(|b| b.magnitude(2. * PI * f / f64::from(self.rate)))
                    .product::<f64>()
            })
            .fold(1_f64, f64::max)
            .log10()
            * 20.
    }
    pub fn process(&mut self, mut f: Frame) -> Frame {
        if self.enabled {
            for filter in &mut self.filters[..self.count] {
                f = filter.process(f)
            }
            f = f.scale(self.headroom);
        }
        f.finite_clamped()
    }
}
/// Crossfeed para audífonos (Bauer, estéreo a binaural): cada oído recibe también una
/// parte filtrada en graves y algo retrasada del canal opuesto, como con parlantes.
pub struct Crossfeed {
    level: f32,
    pole: f32,
    lp: [f32; 2],
    delay: usize,
    ring: [[f32; 2]; 64],
    at: usize,
}
impl Crossfeed {
    pub fn new(rate: u32) -> Self {
        let rate = f64::from(rate.max(1000));
        Self {
            level: 0.,
            pole: (-2. * PI * 700. / rate).exp() as f32,
            lp: [0.; 2],
            delay: ((0.0003 * rate).round() as usize).clamp(1, 63),
            ring: [[0.; 2]; 64],
            at: 0,
        }
    }
    /// Parte del canal opuesto en graves: 0 es desactivado; 0,335/0,5/0,6 son los
    /// ajustes Meier, Chu Moy y Bauer (el de bs2b por defecto).
    pub fn set(&mut self, level: f32) {
        let level = if level.is_finite() { level.clamp(0., 0.8) } else { 0. };
        if level == 0. {
            self.lp = [0.; 2];
            self.ring = [[0.; 2]; 64];
        }
        self.level = level;
    }
    pub fn process(&mut self, f: Frame) -> Frame {
        if self.level == 0. {
            return f;
        }
        let a = self.pole;
        self.lp[0] = (1. - a) * f.l + a * self.lp[0];
        self.lp[1] = (1. - a) * f.r + a * self.lp[1];
        let n = self.ring.len();
        self.ring[self.at] = self.lp;
        let past = self.ring[(self.at + n - self.delay) % n];
        self.at = (self.at + 1) % n;
        let norm = 1. / (1. + self.level);
        Frame {
            l: (f.l + self.level * past[1]) * norm,
            r: (f.r + self.level * past[0]) * norm,
        }
        .finite_clamped()
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn complementary_curves() {
        for c in [Curve::Linear, Curve::Smooth] {
            for i in 0..=100 {
                let (a, b) = gains(i as f32 / 100., c);
                assert!((a + b - 1.).abs() < 1e-6);
                assert!((0.0..=1.0).contains(&a));
            }
        }
    }
    #[test]
    fn non_finite_progress_gives_finite_gains() {
        for c in [Curve::Linear, Curve::Smooth] {
            assert_eq!(gains(f32::NAN, c), (0., 1.));
            assert_eq!(gains(f32::INFINITY, c), (0., 1.));
            assert_eq!(gains(f32::NEG_INFINITY, c), (1., 0.));
        }
    }
    #[test]
    fn flat_eq_exact() {
        let mut e = Equalizer::new(48000);
        e.set(EqGains::new(&[0.; 7]));
        assert_eq!(e.process(Frame::mono(0.25)), Frame::mono(0.25));
    }
    #[test]
    fn filter_stable() {
        let mut e = Equalizer::new(44100);
        e.set(EqGains::new(&[12., -12., 6., 0., 3., -6., 12.]));
        for i in 0..100000 {
            let f = e.process(if i == 0 { Frame::mono(1.) } else { Frame::ZERO });
            assert!(f.l.is_finite() && f.l.abs() <= 1.);
        }
    }
    #[test]
    fn layouts_are_stable_and_unknown_lengths_fall_back() {
        for n in [7, 10, 18] {
            let mut gains = vec![0_f32; n];
            gains[0] = 12.;
            gains[n - 1] = 12.;
            gains[n / 2] = 12.;
            let mut e = Equalizer::new(44100);
            e.set(EqGains::new(&gains));
            let mut peak = 0_f32;
            for i in 0..100000 {
                let f = e.process(if i == 0 { Frame::mono(1.) } else { Frame::ZERO });
                assert!(f.l.is_finite());
                peak = peak.max(f.l.abs());
            }
            assert!(peak <= 1.);
        }
        assert_eq!(EqGains::new(&[3.; 9]).values(), &[0.; 7]);
        assert_eq!(EqGains::new(&[30.; 10]).values(), &[12.; 10]);
    }
    #[test]
    fn boosted_curve_never_exceeds_unity() {
        // Un seno a escala completa en una banda reforzada no debe pasar de la escala completa.
        for (n, hz) in [(10, 1000.), (18, 1250.)] {
            let gains = vec![12_f32; n];
            let mut e = Equalizer::new(48000);
            e.set(EqGains::new(&gains));
            let mut peak = 0_f32;
            for i in 0..48000 {
                let x = (2. * PI * hz * f64::from(i) / 48000.).sin() as f32;
                peak = peak.max(e.process(Frame::mono(x)).l.abs());
            }
            assert!(peak <= 1.01, "{n} bands peak {peak}");
        }
    }
    #[test]
    fn crossfeed_off_is_exact_and_on_blends_low_frequencies() {
        let mut c = Crossfeed::new(44100);
        let f = Frame { l: 0.5, r: -0.25 };
        assert_eq!(c.process(f), f);
        c.set(0.5);
        // Una señal centrada (mono) conserva su nivel en graves.
        let mut out = Frame::ZERO;
        for _ in 0..20000 {
            out = c.process(Frame::mono(0.4));
        }
        assert!((out.l - 0.4).abs() < 1e-3 && (out.r - 0.4).abs() < 1e-3);
        // Un bajo solo a la izquierda llega también al oído derecho.
        let mut c = Crossfeed::new(44100);
        c.set(0.5);
        for _ in 0..20000 {
            out = c.process(Frame { l: 0.6, r: 0. });
        }
        assert!(out.r > 0.15 && out.l > out.r);
    }
}
