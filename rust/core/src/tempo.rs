//! Bounded streaming tempo processor. Rate=1 is exact passthrough; varispeed
//! uses interpolation; pitch-preserving mode uses waveform-similarity overlap/add
//! (WSOLA) on short, stereo-coherent windows. File I/O stays on the worker.
use crate::{AudioResult, AudioSource, Frame};
use std::collections::VecDeque;

pub const MIN_SPEED: f32 = 0.5;
pub const MAX_SPEED: f32 = 2.0;
pub fn speed(value: f32) -> f32 {
    if value.is_finite() {
        value.clamp(MIN_SPEED, MAX_SPEED)
    } else {
        1.
    }
}
const READ: usize = 256;

pub struct Tempo {
    input: VecDeque<Frame>,
    base: u64,
    read_end: u64,
    end: Option<u64>,
    position: f64,
    rate: f32,
    preserve: bool,
    hop: usize,
    search: usize,
    step: usize,
    tail: Vec<Frame>,
    output: Vec<Frame>,
    at: usize,
    has_tail: bool,
}
impl Tempo {
    pub fn new(sample_rate: u32, start: u64, end: Option<u64>, rate: f32, preserve: bool) -> Self {
        let hop = (sample_rate as usize / 50).max(2);
        let search = (sample_rate as usize * 12 / 1000).max(1);
        Self {
            input: VecDeque::with_capacity(hop * 6 + READ),
            base: start,
            read_end: start,
            end,
            position: start as f64,
            rate: speed(rate),
            preserve,
            hop,
            search,
            step: (sample_rate as usize / 12000).max(1),
            tail: vec![Frame::ZERO; hop],
            output: vec![Frame::ZERO; hop],
            at: hop,
            has_tail: false,
        }
    }
    pub fn position(&self) -> u64 {
        self.position.floor() as u64
    }
    pub fn remaining(&self) -> Option<u64> {
        self.end
            .map(|end| ((end as f64 - self.position).max(0.) / self.rate as f64).ceil() as u64)
    }
    pub fn set(&mut self, rate: f32, preserve: bool) {
        let rate = speed(rate);
        if self.rate != rate || self.preserve != preserve {
            self.rate = rate;
            self.preserve = preserve;
            self.at = self.hop;
            self.has_tail = false;
        }
    }
    pub fn reset(
        &mut self,
        source: &mut dyn AudioSource,
        target: u64,
        end: Option<u64>,
    ) -> AudioResult<()> {
        source.seek(target)?;
        self.input.clear();
        self.base = target;
        self.read_end = target;
        self.end = end;
        self.position = target as f64;
        self.at = self.hop;
        self.has_tail = false;
        Ok(())
    }
    fn fill(&mut self, source: &mut dyn AudioSource, through: u64) -> AudioResult<()> {
        let mut buf = [Frame::ZERO; READ];
        while self.read_end <= through {
            let count = self.end.map_or(READ as u64, |e| {
                e.saturating_sub(self.read_end).min(READ as u64)
            }) as usize;
            if count == 0 {
                break;
            }
            let n = source.read(&mut buf[..count])?.min(count);
            if n == 0 {
                self.end = Some(self.read_end);
                break;
            }
            self.input.extend(buf[..n].iter().copied());
            self.read_end += n as u64;
        }
        Ok(())
    }
    fn frame(&self, index: u64) -> Frame {
        if index < self.base {
            return Frame::ZERO;
        }
        self.input
            .get((index - self.base) as usize)
            .copied()
            .unwrap_or(Frame::ZERO)
    }
    fn prune(&mut self) {
        // Retain search margin behind the logical cursor for live rate changes.
        let keep = (self.hop * 2 + self.search) as u64;
        let target = self.position().saturating_sub(keep);
        if target.saturating_sub(self.base) >= READ as u64 {
            let n = ((target - self.base) as usize).min(self.input.len());
            self.input.drain(..n);
            self.base += n as u64;
        }
    }
    fn score(&self, start: u64, nominal: u64, stride: usize) -> f64 {
        let mut dot = 0f64;
        let mut a = 0f64;
        let mut b = 0f64;
        for i in (0..self.hop).step_by(stride) {
            let x = self.tail[i];
            let y = self.frame(start + i as u64);
            for (x, y) in [(x.l, y.l), (x.r, y.r)] {
                let x = x as f64;
                let y = y as f64;
                dot += x * y;
                a += x * x;
                b += y * y;
            }
        }
        if a * b < 1e-16 {
            return -((start.abs_diff(nominal)) as f64) * 1e-6;
        }
        dot / (a * b).sqrt() - (start.abs_diff(nominal) as f64 / self.search.max(1) as f64) * 0.0002
    }
    fn make_hop(&mut self, source: &mut dyn AudioSource) -> AudioResult<()> {
        let nominal = self.position();
        self.fill(
            source,
            nominal.saturating_add((self.search + 2 * self.hop) as u64),
        )?;
        let mut best = nominal;
        if self.has_tail {
            let lo = nominal.saturating_sub(self.search as u64).max(self.base);
            let hi = nominal
                .saturating_add(self.search as u64)
                .min(self.end.unwrap_or(u64::MAX).saturating_sub(1));
            if lo <= hi {
                let stride = (self.hop / 128).max(1);
                let step = self.step;
                let mut best_score = self.score(nominal.clamp(lo, hi), nominal, stride);
                best = nominal.clamp(lo, hi);
                for candidate in (lo..=hi).step_by(step) {
                    let s = self.score(candidate, nominal, stride);
                    if s > best_score {
                        best_score = s;
                        best = candidate
                    }
                }
                let coarse = best;
                for candidate in coarse.saturating_sub(step as u64).max(lo)
                    ..=coarse.saturating_add(step as u64).min(hi)
                {
                    let s = self.score(candidate, nominal, stride);
                    if s > best_score {
                        best_score = s;
                        best = candidate
                    }
                }
            }
        }
        for i in 0..self.hop {
            let f = self.frame(best + i as u64);
            self.output[i] = if self.has_tail {
                let t = (i as f32) / (self.hop - 1) as f32;
                self.tail[i].combine(f, 1. - t, t)
            } else {
                f
            };
        }
        for i in 0..self.hop {
            self.tail[i] = self.frame(best + self.hop as u64 + i as u64)
        }
        self.has_tail = true;
        self.at = 0;
        Ok(())
    }
    pub fn next(&mut self, source: &mut dyn AudioSource) -> AudioResult<Option<Frame>> {
        if self.remaining() == Some(0) {
            return Ok(None);
        }
        let frame = if self.preserve && self.rate != 1. {
            if self.at >= self.hop {
                self.make_hop(source)?
            }
            if self.remaining() == Some(0) {
                return Ok(None);
            }
            let f = self.output[self.at];
            self.at += 1;
            f
        } else {
            let i = self.position();
            self.fill(source, i.saturating_add(1))?;
            if self.remaining() == Some(0) || i >= self.read_end {
                return Ok(None);
            }
            let a = self.frame(i);
            let b = if i + 1 < self.read_end {
                self.frame(i + 1)
            } else {
                a
            };
            let t = (self.position - i as f64) as f32;
            a.combine(b, 1. - t, t)
        };
        self.position += self.rate as f64;
        if let Some(end) = self.end {
            self.position = self.position.min(end as f64)
        }
        self.prune();
        Ok(Some(frame))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    struct Tone {
        pos: u64,
        end: u64,
        rate: u32,
        hz: f64,
    }
    impl AudioSource for Tone {
        fn read(&mut self, out: &mut [Frame]) -> AudioResult<usize> {
            let n = out.len().min((self.end - self.pos) as usize);
            for x in &mut out[..n] {
                *x = Frame::mono(
                    (std::f64::consts::TAU * self.hz * self.pos as f64 / self.rate as f64).sin()
                        as f32
                        * 0.5,
                );
                self.pos += 1
            }
            Ok(n)
        }
        fn seek(&mut self, f: u64) -> AudioResult<()> {
            self.pos = f.min(self.end);
            Ok(())
        }
        fn duration_frames(&self) -> Option<u64> {
            Some(self.end)
        }
    }
    fn render(rate: f32, preserve: bool) -> Vec<f32> {
        let sr = 16000;
        let mut src = Tone {
            pos: 0,
            end: sr as u64 * 3,
            rate: sr,
            hz: 400.,
        };
        let mut t = Tempo::new(sr, 0, Some(src.end), rate, preserve);
        let mut out = vec![];
        while let Some(f) = t.next(&mut src).unwrap() {
            out.push(f.l);
            assert!(t.input.len() < 10000)
        }
        out
    }
    fn freq(x: &[f32], sr: f64) -> f64 {
        let n = x.windows(2).filter(|w| w[0] <= 0. && w[1] > 0.).count();
        n as f64 * sr / x.len() as f64
    }
    #[test]
    fn accelerated_pitch_preserved_and_varispeed() {
        let a = render(1.5, true);
        assert_eq!(a.len(), 32000);
        assert!((freq(&a[4000..24000], 16000.) - 400.).abs() < 15.);
        let b = render(1.5, false);
        assert_eq!(b.len(), 32000);
        assert!((freq(&b[4000..24000], 16000.) - 600.).abs() < 5.)
    }
    #[test]
    fn slower_and_exact_unity() {
        let a = render(0.5, true);
        assert_eq!(a.len(), 96000);
        assert!((freq(&a[4000..64000], 16000.) - 400.).abs() < 15.);
        assert_eq!(render(1., true), render(1., false))
    }
    #[test]
    fn live_rate_change_keeps_position() {
        let sr = 16000;
        let mut src = Tone {
            pos: 0,
            end: 32000,
            rate: sr,
            hz: 400.,
        };
        let mut t = Tempo::new(sr, 0, Some(src.end), 1., true);
        for _ in 0..8000 {
            t.next(&mut src).unwrap();
        }
        assert_eq!(t.position(), 8000);
        t.set(2., true);
        let mut n = 0;
        while t.next(&mut src).unwrap().is_some() {
            n += 1
        }
        assert_eq!(n, 12000);
        assert_eq!(t.position(), 32000)
    }
}
