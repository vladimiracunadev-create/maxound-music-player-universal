//! Headless real MP3/FLAC/WAV decoder + mixer. Renders a PCM WAV so DSP can
//! be tested without a physical sound device or proprietary audio fixtures.
use maxound_core::{AudioResult, Mixer, Mode, Options, Rendered, Track};
use maxound_native::decoder::SymphoniaFactory;
use std::{
    ffi::OsString,
    fs::{self, File, OpenOptions},
    io::{BufWriter, Seek, SeekFrom, Write},
    path::{Path, PathBuf},
};
/// Largest RIFF32 data chunk: the header stores `36 + bytes` in a u32.
const MAX_DATA: u32 = u32::MAX - 36;
fn wav_header(out: &mut impl Write, rate: u32, bytes: u32) -> std::io::Result<()> {
    out.write_all(b"RIFF")?;
    out.write_all(&(36 + bytes).to_le_bytes())?;
    out.write_all(b"WAVEfmt ")?;
    out.write_all(&16u32.to_le_bytes())?;
    out.write_all(&1u16.to_le_bytes())?;
    out.write_all(&2u16.to_le_bytes())?;
    out.write_all(&rate.to_le_bytes())?;
    out.write_all(&(rate * 4).to_le_bytes())?;
    out.write_all(&4u16.to_le_bytes())?;
    out.write_all(&16u16.to_le_bytes())?;
    out.write_all(b"data")?;
    out.write_all(&bytes.to_le_bytes())
}
/// `std::env::args` panics on a non-UTF-8 argument; report it instead.
fn text(arg: OsString) -> AudioResult<String> {
    arg.into_string()
        .map_err(|a| format!("Argumento no UTF-8 no admitido: {}", a.to_string_lossy()))
}
fn run() -> AudioResult<()> {
    let mut args = std::env::args_os().skip(1);
    let output = PathBuf::from(args
        .next()
        .ok_or("Uso: maxound-render OUTPUT.wav SECONDS [--trim] [--speed FACTOR] [--varispeed] INPUT1 INPUT2... (0=sin pausa)")?);
    let overlap: f32 = text(args.next().ok_or("Faltan segundos de mezcla")?)?
        .parse()
        .map_err(|_| "Segundos inválidos")?;
    let mut opts = Options {
        volume: 1.,
        mode: if overlap > 0. {
            Mode::Crossfade
        } else {
            Mode::Gapless
        },
        overlap_seconds: overlap.max(1.),
        ..Default::default()
    };
    let mut tracks = Vec::new();
    while let Some(path) = args.next() {
        let path = text(path)?;
        if path == "--speed" {
            let raw = text(args.next().ok_or("Falta multiplicador de velocidad")?)?;
            let rate: f32 = raw.parse().map_err(|_| "Velocidad inválida")?;
            if !rate.is_finite() || !(0.5..=2.).contains(&rate) {
                return Err("Velocidad debe estar entre 0.5 y 2".into());
            }
            opts.playback_rate = rate;
            continue;
        }
        if path == "--varispeed" {
            opts.preserve_pitch = false;
            continue;
        }
        if path == "--trim" {
            opts.silence.enabled = true;
            continue;
        }
        let title = Path::new(&path)
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned();
        tracks.push(Track {
            id: tracks.len().to_string(),
            title,
            path,
            level: None,
        })
    }
    if tracks.is_empty() {
        return Err("Sin archivos de entrada".into());
    }
    let rate = 44100;
    let mut mixer = Mixer::new(SymphoniaFactory, rate);
    mixer.set_options(opts);
    mixer.load(tracks, 0, 0)?;
    // create_new: never overwrite an existing file (including an input).
    let file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&output)
        .map_err(|e| format!("{}: {e}", output.display()))?;
    let result = render(&mut mixer, file, rate);
    if result.is_err() {
        // Only this run created the file; do not leave a truncated WAV behind.
        let _ = fs::remove_file(&output);
    }
    result
}
fn render(mixer: &mut Mixer<SymphoniaFactory>, file: File, rate: u32) -> AudioResult<()> {
    let mut f = BufWriter::new(file);
    wav_header(&mut f, rate, 0).map_err(|e| e.to_string())?;
    let mut rendered = [Rendered::default(); 1024];
    let mut bytes = 0u32;
    let mut overlap_frames = 0u64;
    let mut total_frames = 0u64;
    loop {
        let n = mixer.render(&mut rendered)?;
        if n == 0 {
            break;
        }
        for frame in &rendered[..n] {
            bytes = bytes
                .checked_add(4)
                .filter(|b| *b <= MAX_DATA)
                .ok_or("WAV excede RIFF32 (4 GiB)")?;
            for sample in [frame.audio.l, frame.audio.r] {
                f.write_all(&((sample.clamp(-1., 1.) * 32767.) as i16).to_le_bytes())
                    .map_err(|e| e.to_string())?
            }
            total_frames += 1;
            if frame.outgoing.is_some() {
                overlap_frames += 1
            }
        }
    }
    f.seek(SeekFrom::Start(0)).map_err(|e| e.to_string())?;
    wav_header(&mut f, rate, bytes).map_err(|e| e.to_string())?;
    f.flush().map_err(|e| e.to_string())?;
    println!(
        "frames={total_frames} overlap_frames={overlap_frames} session_seconds={:0.3}",
        total_frames as f64 / rate as f64
    );
    Ok(())
}
fn main() {
    if let Err(e) = run() {
        eprintln!("{e}");
        std::process::exit(1)
    }
}
