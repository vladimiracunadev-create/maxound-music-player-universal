//! Stream only bounded edges; no whole-file PCM allocation, even for long mixes.
use crate::{AudioResult, AudioSource, Frame};
#[derive(Clone, Copy, Debug)]
pub struct Silence {
    pub enabled: bool,
    pub threshold_db: f32,
    pub minimum_seconds: f32,
    pub max_seconds: f32,
}
impl Default for Silence {
    fn default() -> Self {
        Self {
            enabled: false,
            threshold_db: -55.,
            minimum_seconds: 0.3,
            max_seconds: 10.,
        }
    }
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Bounds {
    pub start: u64,
    pub end: Option<u64>,
}
impl Bounds {
    pub fn duration(&self) -> Option<u64> {
        self.end.map(|end| end.saturating_sub(self.start))
    }
}
/// RMS windows are small and independent of file length. Scan the first and last
/// at most max_seconds. The source must return output-rate frames and support seek.
pub fn analyze(source: &mut dyn AudioSource, rate: u32, settings: Silence) -> AudioResult<Bounds> {
    let total = source.duration_frames();
    let original = Bounds {
        start: 0,
        end: total,
    };
    if !settings.enabled {
        return Ok(original);
    }
    let Some(total) = total else {
        return Ok(original);
    };
    let max = ((settings.max_seconds.clamp(1., 20.) * rate as f32) as u64).min(total / 3);
    let window = ((rate as usize) / 50).max(1);
    let count = (max / window as u64) as usize;
    if count == 0 {
        return Ok(original);
    }
    let threshold = 10_f64.powf(f64::from(settings.threshold_db.clamp(-75., -30.)) / 20.);
    let mut buf = vec![Frame::ZERO; window]; // one 20 ms PCM window only
    let mut read_quiet = |source: &mut dyn AudioSource| -> AudioResult<Option<bool>> {
        let mut n = 0;
        while n < window {
            let got = source.read(&mut buf[n..])?;
            if got == 0 {
                break;
            }
            n += got;
        }
        if n != window {
            return Ok(None);
        }
        let mut l = 0.;
        let mut r = 0.;
        for f in &buf {
            l += f64::from(f.l).powi(2);
            r += f64::from(f.r).powi(2)
        }
        Ok(Some(
            (l / n as f64).sqrt().max((r / n as f64).sqrt()) < threshold,
        ))
    };
    source.seek(0)?;
    let mut head = 0;
    for _ in 0..count {
        if read_quiet(source)? == Some(true) {
            head += window as u64
        } else {
            break;
        }
    }
    source.seek(total - (count * window) as u64)?;
    let mut tail = 0;
    for _ in 0..count {
        if read_quiet(source)? == Some(true) {
            tail += window as u64
        } else {
            tail = 0
        }
    }
    let min = (settings.minimum_seconds.clamp(0.15, 2.) * rate as f32) as u64;
    let guard = (0.06 * rate as f32) as u64;
    // Preserve at least half a second. Do not assume the entire quiet file is expendable.
    let all_edges = head >= count as u64 * window as u64 && tail >= count as u64 * window as u64;
    let start = if !all_edges && head >= min {
        head.saturating_sub(guard)
    } else {
        0
    };
    let end = if !all_edges && tail >= min {
        total - tail.saturating_sub(guard)
    } else {
        total
    };
    let result = if end.saturating_sub(start) < rate as u64 / 2 {
        original
    } else {
        Bounds {
            start,
            end: Some(end),
        }
    };
    source.seek(result.start)?;
    Ok(result)
}
