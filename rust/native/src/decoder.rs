use maxound_core::{AudioResult, AudioSource, Factory, Frame, Track};
use std::{
    fs::File,
    panic::{catch_unwind, AssertUnwindSafe},
    path::Path,
};
use symphonia::{
    core::{
        audio::SampleBuffer,
        codecs::{Decoder, DecoderOptions},
        errors::Error,
        formats::{FormatOptions, FormatReader, SeekMode, SeekTo},
        io::MediaSourceStream,
        meta::{MetadataOptions, MetadataRevision, StandardTagKey},
        probe::Hint,
        units::{Time, TimeBase},
    },
    default::{get_codecs, get_probe},
};
/// Symphonia 0.5 can panic on some malformed headers/packets (for example a
/// WAV `fmt ` chunk with a zero sample rate panics in `TimeBase::new`). The
/// decoder runs on the audio owner thread and on library import workers, so a
/// panic would kill playback or abort a whole import. Convert it to an error.
/// (Only effective with `panic = "unwind"`, the default for the desktop app.)
fn guarded<T>(f: impl FnOnce() -> AudioResult<T>) -> AudioResult<T> {
    catch_unwind(AssertUnwindSafe(f))
        .unwrap_or_else(|_| Err("Archivo de audio dañado o no admitido".into()))
}
pub struct SymphoniaFactory;
impl Factory for SymphoniaFactory {
    fn open(&mut self, t: &Track, rate: u32) -> AudioResult<Box<dyn AudioSource>> {
        open_audio(Path::new(&t.path), rate)
    }
}
/// Prefer the embedded Rust decoder; optional fallback only when the format/codec cannot open.
pub fn open_audio(path: &Path, rate: u32) -> AudioResult<Box<dyn AudioSource>> {
    match StreamDecoder::open(path, rate) {
        Ok(source) => Ok(Box::new(source)),
        Err(first) => crate::ffmpeg::Source::open(path, rate)
            .map(|s| Box::new(s) as Box<dyn AudioSource>)
            .map_err(|second| format!("{first}; {second}")),
    }
}
pub fn inspect_audio(path: &Path, art: bool) -> AudioResult<(Tags, Option<f64>)> {
    match StreamDecoder::open_with_tags(path, 44100, art) {
        Ok(source) => Ok((source.tags().clone(), source.duration_seconds())),
        Err(first) => crate::ffmpeg::inspect(path)
            .map(|info| (info.tags, info.duration))
            .map_err(|second| format!("{first}; {second}")),
    }
}
#[derive(Default, Clone, Debug)]
pub struct Tags {
    pub title: String,
    pub artist: String,
    pub album: String,
    pub album_artist: String,
    pub genre: String,
    pub year: String,
    pub track: u32,
    pub disc: u32,
    pub artwork: Option<(String, Vec<u8>)>,
}
fn parse_number(s: &str) -> u32 {
    s.split('/')
        .next()
        .unwrap_or("")
        .trim()
        .parse()
        .unwrap_or(0)
}
fn read_tags(tags: &mut Tags, rev: &MetadataRevision, art: bool) {
    for t in rev.tags() {
        let v = t.value.to_string();
        match t.std_key {
            Some(StandardTagKey::TrackTitle) => tags.title = v,
            Some(StandardTagKey::Artist) => tags.artist = v,
            Some(StandardTagKey::Album) => tags.album = v,
            Some(StandardTagKey::AlbumArtist) => tags.album_artist = v,
            Some(StandardTagKey::TrackNumber) => tags.track = parse_number(&v),
            Some(StandardTagKey::DiscNumber) => tags.disc = parse_number(&v),
            Some(StandardTagKey::Genre) => tags.genre = v,
            Some(StandardTagKey::Date) => tags.year = v,
            _ => {}
        }
    }
    if art && tags.artwork.is_none() {
        if let Some(v) = rev.visuals().iter().find(|v| {
            v.data.len() <= 5 * 1024 * 1024
                && ["image/jpeg", "image/png", "image/webp"].contains(&v.media_type.as_str())
        }) {
            tags.artwork = Some((v.media_type.clone(), v.data.to_vec()));
        }
    }
}
pub struct StreamDecoder {
    format: Box<dyn FormatReader>,
    decoder: Box<dyn Decoder>,
    track: u32,
    source_rate: u32,
    output_rate: u32,
    time_base: Option<TimeBase>,
    start_ts: u64,
    total: Option<u64>,
    samples: Vec<f32>,
    channels: usize,
    at: usize,
    a: Option<Frame>,
    b: Option<Frame>,
    phase: f64,
    tags: Tags,
    pos: u64,
}
impl StreamDecoder {
    pub fn open(path: &Path, output_rate: u32) -> AudioResult<Self> {
        Self::open_with_tags(path, output_rate, false)
    }
    pub fn open_with_tags(path: &Path, output_rate: u32, art: bool) -> AudioResult<Self> {
        guarded(|| Self::open_unguarded(path, output_rate, art))
    }
    fn open_unguarded(path: &Path, output_rate: u32, art: bool) -> AudioResult<Self> {
        if output_rate == 0 {
            return Err("Frecuencia de salida cero".into());
        }
        let source = File::open(path).map_err(|e| e.to_string())?;
        let mss = MediaSourceStream::new(Box::new(source), Default::default());
        let mut hint = Hint::new();
        if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
            hint.with_extension(ext);
        }
        let mut probed = get_probe()
            .format(
                &hint,
                mss,
                &FormatOptions {
                    enable_gapless: true,
                    ..Default::default()
                },
                &MetadataOptions::default(),
            )
            .map_err(|e| e.to_string())?;
        let mut tags = Tags::default();
        if let Some(meta) = probed.metadata.get() {
            if let Some(r) = meta.current() {
                read_tags(&mut tags, r, art)
            }
        }
        if let Some(r) = probed.format.metadata().current() {
            read_tags(&mut tags, r, art)
        }
        let params = probed
            .format
            .default_track()
            .ok_or("No hay pista de audio")?
            .codec_params
            .clone();
        let track = probed.format.default_track().unwrap().id;
        // A malformed header may declare a zero rate; reject it instead of
        // dividing by zero below or never advancing the resampler phase.
        let source_rate = params
            .sample_rate
            .filter(|r| *r > 0)
            .ok_or("Frecuencia de origen desconocida")?;
        let total = params.n_frames.map(|n| {
            ((n as u128 * output_rate as u128) / source_rate as u128).min(u64::MAX as u128) as u64
        });
        let decoder = get_codecs()
            .make(&params, &DecoderOptions::default())
            .map_err(|e| e.to_string())?;
        if tags.title.is_empty() {
            tags.title = path
                .file_stem()
                .unwrap_or_default()
                .to_string_lossy()
                .into_owned()
        }
        Ok(Self {
            format: probed.format,
            decoder,
            track,
            source_rate,
            output_rate,
            // Symphonia asserts on a zero time base; treat it as absent.
            time_base: params.time_base.filter(|tb| tb.numer > 0 && tb.denom > 0),
            start_ts: params.start_ts,
            total,
            samples: Vec::new(),
            channels: 0,
            at: 0,
            a: None,
            b: None,
            phase: 0.,
            tags,
            pos: 0,
        })
    }
    pub fn tags(&self) -> &Tags {
        &self.tags
    }
    pub fn source_rate(&self) -> u32 {
        self.source_rate
    }
    pub fn duration_seconds(&self) -> Option<f64> {
        self.total.map(|n| n as f64 / f64::from(self.output_rate))
    }
    fn refill(&mut self) -> AudioResult<bool> {
        guarded(|| self.refill_unguarded())
    }
    fn refill_unguarded(&mut self) -> AudioResult<bool> {
        loop {
            let packet = match self.format.next_packet() {
                Ok(p) => p,
                Err(Error::IoError(e)) if e.kind() == std::io::ErrorKind::UnexpectedEof => {
                    return Ok(false)
                }
                Err(e) => return Err(e.to_string()),
            };
            if packet.track_id() != self.track {
                continue;
            }
            match self.decoder.decode(&packet) {
                Ok(decoded) => {
                    let channels = decoded.spec().channels.count();
                    if channels == 0 {
                        return Err("Pista sin canales".into());
                    }
                    if decoded.spec().rate != self.source_rate {
                        return Err("Cambio de frecuencia dentro del archivo no soportado".into());
                    }
                    let mut buf =
                        SampleBuffer::<f32>::new(decoded.capacity() as u64, *decoded.spec());
                    buf.copy_interleaved_ref(decoded);
                    self.samples.clear();
                    self.samples.extend_from_slice(buf.samples());
                    self.channels = channels;
                    self.at = 0;
                    if self.samples.is_empty() {
                        continue;
                    }
                    return Ok(true);
                }
                Err(Error::DecodeError(_)) => continue,
                Err(e) => return Err(e.to_string()),
            }
        }
    }
    fn raw(&mut self) -> AudioResult<Option<Frame>> {
        if self.at + self.channels > self.samples.len() || self.channels == 0 {
            if !self.refill()? {
                return Ok(None);
            }
        }
        let frame = &self.samples[self.at..self.at + self.channels];
        self.at += self.channels;
        // Stereo or mono digital files. For multichannel, retain L/R and include
        // remaining channels at a conservative level; no channel-layout claim.
        let (mut l, mut r) = if frame.len() == 1 {
            (frame[0], frame[0])
        } else {
            (frame[0], frame[1])
        };
        if frame.len() > 2 {
            let rest = frame[2..].iter().sum::<f32>() / (frame.len() - 2) as f32;
            l = l * 0.65 + rest * 0.35;
            r = r * 0.65 + rest * 0.35
        }
        Ok(Some(Frame { l, r }))
    }
    fn prime(&mut self) -> AudioResult<()> {
        if self.a.is_none() {
            self.a = self.raw()?;
            self.b = self.raw()?
        }
        Ok(())
    }
}
impl AudioSource for StreamDecoder {
    fn read(&mut self, out: &mut [Frame]) -> AudioResult<usize> {
        if out.is_empty() {
            return Ok(0);
        }
        self.prime()?;
        let ratio = f64::from(self.source_rate) / f64::from(self.output_rate);
        let mut n = 0;
        for destination in out {
            if self.total.is_some_and(|total| self.pos >= total) {
                break;
            }
            let Some(a) = self.a else { break };
            let b = self.b.unwrap_or(a);
            let f = self.phase as f32;
            *destination = a.combine(b, 1. - f, f);
            n += 1;
            self.pos += 1;
            self.phase += ratio;
            while self.phase >= 1. {
                self.phase -= 1.;
                self.a = self.b;
                if self.a.is_some() {
                    self.b = self.raw()?
                } else {
                    self.b = None;
                    break;
                }
            }
        }
        Ok(n)
    }
    fn seek(&mut self, frame: u64) -> AudioResult<()> {
        let frame = frame.min(self.total.unwrap_or(u64::MAX));
        // Seeking to exact EOF does not require a demuxer packet.
        if self.total == Some(frame) {
            self.a = None;
            self.b = None;
            self.samples.clear();
            self.at = 0;
            self.pos = frame;
            return Ok(());
        }
        let sec = frame as f64 / f64::from(self.output_rate);
        let t = Time::new(sec.floor() as u64, sec.fract());
        let track = self.track;
        let format = &mut self.format;
        let seek = guarded(|| {
            format
                .seek(
                    SeekMode::Accurate,
                    SeekTo::Time {
                        time: t,
                        track_id: Some(track),
                    },
                )
                .map_err(|e| e.to_string())
        })?;
        self.decoder.reset();
        self.samples.clear();
        self.channels = 0;
        self.at = 0;
        self.a = None;
        self.b = None;
        let actual = if let Some(tb) = self.time_base {
            let t = tb.calc_time(seek.actual_ts.saturating_sub(self.start_ts));
            t.seconds as f64 + t.frac
        } else {
            seek.actual_ts as f64 / f64::from(self.source_rate)
        };
        let raw_target = sec * f64::from(self.source_rate);
        let raw_actual = (actual * f64::from(self.source_rate)).round();
        if raw_actual > raw_target + 2. {
            return Err("La búsqueda no puede alcanzar la posición solicitada".into());
        }
        // Decoder may return whole packets. Discard from the actual position,
        // never retain the entire prefix. Accurate seek normally stays close.
        let discard = (raw_target.floor() - raw_actual).max(0.) as u64;
        for _ in 0..discard {
            if self.raw()?.is_none() {
                break;
            }
        }
        self.phase = raw_target.fract();
        self.pos = frame;
        Ok(())
    }
    fn duration_frames(&self) -> Option<u64> {
        self.total
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    fn wav(name: &str, rate: u32, channels: u16) -> std::path::PathBuf {
        let path = std::env::temp_dir().join(format!(
            "maxound-decoder-{}-{name}.wav",
            std::process::id()
        ));
        let mut f = File::create(&path).unwrap();
        let data = 400u32;
        let block = 2 * u32::from(channels);
        for chunk in [
            &b"RIFF"[..],
            &(36 + data).to_le_bytes(),
            b"WAVEfmt ",
            &16u32.to_le_bytes(),
            &1u16.to_le_bytes(),
            &channels.to_le_bytes(),
            &rate.to_le_bytes(),
            &(rate * block).to_le_bytes(),
            &(block as u16).to_le_bytes(),
            &16u16.to_le_bytes(),
            b"data",
            &data.to_le_bytes(),
            &[0u8; 400],
        ] {
            f.write_all(chunk).unwrap();
        }
        path
    }
    #[test]
    fn zero_sample_rate_header_is_an_error_not_a_panic() {
        let path = wav("zero-rate", 0, 2);
        let r = StreamDecoder::open(&path, 48000);
        let _ = std::fs::remove_file(&path);
        assert!(r.is_err());
    }
    #[test]
    fn valid_header_still_decodes() {
        let path = wav("ok", 8000, 1);
        let mut d = StreamDecoder::open(&path, 8000).unwrap();
        let mut out = [Frame::ZERO; 512];
        let n = d.read(&mut out).unwrap();
        let _ = std::fs::remove_file(&path);
        assert_eq!(n, 200);
    }
}
