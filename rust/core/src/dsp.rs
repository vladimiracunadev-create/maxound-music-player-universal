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
    fn configured(kind: Filter, rate: u32, freq: f64, gain: f64) -> Self {
        if gain.abs() < 1e-8 || rate < 1000 {
            return Self::default();
        }
        let w = 2. * PI * freq.min(f64::from(rate) * 0.45) / f64::from(rate);
        let (s, c) = w.sin_cos();
        let a = 10_f64.powf(gain / 40.);
        let alpha = s / 2.; // Q=1 (peaking)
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
    filters: [Biquad; 7],
    headroom: f32,
    enabled: bool,
}
impl Equalizer {
    pub fn new(rate: u32) -> Self {
        Self {
            rate,
            filters: [Biquad::default(); 7],
            headroom: 1.,
            enabled: false,
        }
    }
    pub fn set(&mut self, gains: [f32; 7]) {
        let mut largest = 0_f32;
        for (i, g) in gains.iter().enumerate() {
            let g = if g.is_finite() {
                g.clamp(-12., 12.)
            } else {
                0.
            };
            largest = largest.max(g);
            let kind = if i == 0 {
                Filter::LowShelf
            } else if i == 6 {
                Filter::HighShelf
            } else {
                Filter::Peak
            };
            self.filters[i] = Biquad::configured(kind, self.rate, BANDS[i], f64::from(g));
        }
        self.enabled = gains.iter().any(|g| g.is_finite() && g.abs() > 0.001);
        self.headroom = 10_f32.powf(-largest / 20.);
    }
    pub fn process(&mut self, mut f: Frame) -> Frame {
        if self.enabled {
            for filter in &mut self.filters {
                f = filter.process(f)
            }
            f = f.scale(self.headroom);
        }
        f.finite_clamped()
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
        e.set([0.; 7]);
        assert_eq!(e.process(Frame::mono(0.25)), Frame::mono(0.25));
    }
    #[test]
    fn filter_stable() {
        let mut e = Equalizer::new(44100);
        e.set([12., -12., 6., 0., 3., -6., 12.]);
        for i in 0..100000 {
            let f = e.process(if i == 0 { Frame::mono(1.) } else { Frame::ZERO });
            assert!(f.l.is_finite() && f.l.abs() <= 1.);
        }
    }
}
