use maxound_core::{AudioResult, AudioSource, Factory, Frame, Track};
use std::{
    fs::File,
    panic::{catch_unwind, AssertUnwindSafe},
    path::Path,
};
use symphonia::{
    core::{
        codecs::{
            audio::{AudioDecoder, AudioDecoderOptions},
            CodecParameters,
        },
        errors::Error,
        formats::{probe::Hint, FormatOptions, FormatReader, SeekMode, SeekTo, TrackType},
        io::MediaSourceStream,
        meta::{MetadataContainer, MetadataOptions, MetadataRevision, StandardTag},
        units::{Time, TimeBase, Timestamp},
    },
    default::{get_codecs, get_probe},
};
/// Symphonia can panic on some malformed headers/packets (for example a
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
fn clean(v: &str) -> String {
    // Some taggers pad text frames with NULs; never show them.
    v.trim_end_matches('\0').to_string()
}
fn read_container(tags: &mut Tags, c: &MetadataContainer, art: bool) {
    for t in &c.tags {
        let Some(std) = &t.std else { continue };
        match std {
            StandardTag::TrackTitle(v) => tags.title = clean(v),
            StandardTag::Artist(v) => tags.artist = clean(v),
            StandardTag::Album(v) => tags.album = clean(v),
            StandardTag::AlbumArtist(v) => tags.album_artist = clean(v),
            StandardTag::TrackNumber(n) => tags.track = u32::try_from(*n).unwrap_or(0),
            StandardTag::DiscNumber(n) => tags.disc = u32::try_from(*n).unwrap_or(0),
            StandardTag::Genre(v) => tags.genre = clean(v),
            StandardTag::RecordingDate(v) | StandardTag::ReleaseDate(v) => {
                if tags.year.is_empty() {
                    tags.year = clean(v)
                }
            }
            _ => {}
        }
    }
    if art && tags.artwork.is_none() {
        if let Some((mime, v)) = c.visuals.iter().find_map(|v| {
            let mime = v.media_type.as_deref()?;
            (v.data.len() <= 5 * 1024 * 1024
                && ["image/jpeg", "image/png", "image/webp"].contains(&mime))
            .then(|| (mime.to_string(), v))
        }) {
            tags.artwork = Some((mime, v.data.to_vec()));
        }
    }
}
fn read_tags(tags: &mut Tags, rev: &MetadataRevision, track: u32, art: bool) {
    read_container(tags, &rev.media, art);
    for t in rev.per_track.iter().filter(|t| t.track_id == u64::from(track)) {
        read_container(tags, &t.metadata, art);
    }
}
/// Symphonia 0.6 no longer reads the RIFF `LIST/INFO` chunk of WAV files
/// (0.5 did), so read it directly: bounded walk over the top-level chunks.
fn wav_info(path: &Path, tags: &mut Tags) {
    use std::io::{Read, Seek, SeekFrom};
    let Ok(mut f) = File::open(path) else { return };
    let mut head = [0u8; 12];
    if f.read_exact(&mut head).is_err() || &head[0..4] != b"RIFF" || &head[8..12] != b"WAVE" {
        return;
    }
    for _ in 0..64 {
        let mut ch = [0u8; 8];
        if f.read_exact(&mut ch).is_err() {
            return;
        }
        let len = u64::from(u32::from_le_bytes([ch[4], ch[5], ch[6], ch[7]]));
        let next = match f.stream_position() {
            Ok(p) => p + len + (len & 1),
            Err(_) => return,
        };
        if &ch[0..4] == b"LIST" && (4..=1 << 20).contains(&len) {
            let mut body = vec![0u8; len as usize];
            if f.read_exact(&mut body).is_err() {
                return;
            }
            if &body[0..4] == b"INFO" {
                let mut i = 4;
                while i + 8 <= body.len() {
                    let id = &body[i..i + 4];
                    let n = u32::from_le_bytes([body[i + 4], body[i + 5], body[i + 6], body[i + 7]]) as usize;
                    let end = (i + 8 + n).min(body.len());
                    let v = String::from_utf8_lossy(&body[i + 8..end]).trim_end_matches('\0').trim().to_string();
                    let slot = match id {
                        b"INAM" => Some(&mut tags.title),
                        b"IART" => Some(&mut tags.artist),
                        b"IPRD" => Some(&mut tags.album),
                        b"IGNR" => Some(&mut tags.genre),
                        b"ICRD" => Some(&mut tags.year),
                        _ => None,
                    };
                    if let Some(s) = slot {
                        if s.is_empty() && !v.is_empty() {
                            *s = v.clone()
                        }
                    }
                    if (id == b"ITRK" || id == b"IPRT") && tags.track == 0 {
                        tags.track = v.split('/').next().unwrap_or("").trim().parse().unwrap_or(0)
                    }
                    i = i + 8 + n + (n & 1);
                }
            }
        }
        if f.seek(SeekFrom::Start(next)).is_err() {
            return;
        }
    }
}
pub struct StreamDecoder {
    format: Box<dyn FormatReader>,
    decoder: Box<dyn AudioDecoder>,
    track: u32,
    source_rate: u32,
    output_rate: u32,
    time_base: Option<TimeBase>,
    start_ts: Timestamp,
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
        let mut format = get_probe()
            .probe(
                &hint,
                mss,
                FormatOptions::default(),
                MetadataOptions::default(),
            )
            .map_err(|e| e.to_string())?;
        let track = format
            .default_track(TrackType::Audio)
            .ok_or("No hay pista de audio")?
            .clone();
        let Some(CodecParameters::Audio(params)) = track.codec_params.clone() else {
            return Err("No hay pista de audio".into());
        };
        // Revisions are queued oldest first (e.g. ID3 before the container's
        // own tags); later ones win, as with Symphonia 0.5.
        let mut tags = Tags::default();
        {
            let mut meta = format.metadata();
            loop {
                if let Some(r) = meta.current() {
                    read_tags(&mut tags, r, track.id, art)
                }
                if meta.pop().is_none() {
                    break;
                }
            }
        }
        // A malformed header may declare a zero rate; reject it instead of
        // dividing by zero below or never advancing the resampler phase.
        let source_rate = params
            .sample_rate
            .filter(|r| *r > 0)
            .ok_or("Frecuencia de origen desconocida")?;
        let total = track.num_frames.map(|n| {
            ((n as u128 * output_rate as u128) / source_rate as u128).min(u64::MAX as u128) as u64
        });
        let decoder = get_codecs()
            .make_audio_decoder(&params, &AudioDecoderOptions::default())
            .map_err(|e| e.to_string())?;
        if path
            .extension()
            .and_then(|e| e.to_str())
            .is_some_and(|e| e.eq_ignore_ascii_case("wav") || e.eq_ignore_ascii_case("wave"))
        {
            wav_info(path, &mut tags)
        }
        if tags.title.is_empty() {
            tags.title = path
                .file_stem()
                .unwrap_or_default()
                .to_string_lossy()
                .into_owned()
        }
        Ok(Self {
            format,
            decoder,
            track: track.id,
            source_rate,
            output_rate,
            time_base: track.time_base.or_else(|| TimeBase::try_from_recip(source_rate)),
            start_ts: track.start_ts,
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
                Ok(Some(p)) => p,
                Ok(None) => return Ok(false),
                Err(Error::IoError(e)) if e.kind() == std::io::ErrorKind::UnexpectedEof => {
                    return Ok(false)
                }
                Err(Error::ResetRequired) => {
                    self.decoder.reset();
                    continue;
                }
                Err(e) => return Err(e.to_string()),
            };
            if packet.track_id != self.track {
                continue;
            }
            match self.decoder.decode(&packet) {
                Ok(decoded) => {
                    let channels = decoded.spec().channels().count();
                    if channels == 0 {
                        return Err("Pista sin canales".into());
                    }
                    if decoded.spec().rate() != self.source_rate {
                        return Err("Cambio de frecuencia dentro del archivo no soportado".into());
                    }
                    decoded.copy_to_vec_interleaved::<f32>(&mut self.samples);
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
        let t = Time::try_from_secs_f64(sec).ok_or("Posición fuera de rango")?;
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
            tb.calc_time_saturating(seek.actual_ts).as_secs_f64()
                - tb.calc_time_saturating(self.start_ts).as_secs_f64()
        } else {
            (seek.actual_ts.get() - self.start_ts.get()) as f64 / f64::from(self.source_rate)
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
    fn wav_info_tags_are_read() {
        let path = wav("info", 8000, 1);
        let mut f = std::fs::OpenOptions::new().append(true).open(&path).unwrap();
        let mut info = b"INFO".to_vec();
        for (id, v) in [(b"INAM", &b"Cancion\0"[..]), (b"IART", &b"Artista\0"[..])] {
            info.extend_from_slice(id);
            info.extend_from_slice(&(v.len() as u32).to_le_bytes());
            info.extend_from_slice(v);
        }
        f.write_all(b"LIST").unwrap();
        f.write_all(&(info.len() as u32).to_le_bytes()).unwrap();
        f.write_all(&info).unwrap();
        drop(f);
        let d = StreamDecoder::open_with_tags(&path, 8000, false).unwrap();
        let _ = std::fs::remove_file(&path);
        assert_eq!(d.tags().title, "Cancion");
        assert_eq!(d.tags().artist, "Artista");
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
