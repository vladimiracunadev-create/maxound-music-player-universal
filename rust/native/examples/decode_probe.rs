//! Prints what the embedded decoder produces for each file given, as one JSON
//! line per file: duration, tags, level, a coarse fingerprint and seek accuracy.
//! Used to compare decoder upgrades against a recorded baseline:
//!   cargo run -p maxound-native --example decode_probe -- file1.mp3 file2.flac
use maxound_core::{AudioSource, Frame};
use maxound_native::decoder::StreamDecoder;
use std::path::Path;
const RATE: u32 = 48000;
fn main() {
    for arg in std::env::args().skip(1) {
        let path = Path::new(&arg);
        let name = path.file_name().unwrap().to_string_lossy().into_owned();
        let mut d = match StreamDecoder::open_with_tags(path, RATE, true) {
            Ok(d) => d,
            Err(e) => {
                println!("{}", serde_json::json!({"file": name, "error": e}));
                continue;
            }
        };
        let tags = d.tags().clone();
        let duration = d.duration_seconds();
        let mut buf = vec![Frame::ZERO; 4096];
        let (mut frames, mut energy) = (0u64, 0f64);
        let mut blocks: Vec<f64> = Vec::new();
        let (mut acc, mut accn) = (0f64, 0u32);
        loop {
            let n = d.read(&mut buf).unwrap();
            if n == 0 {
                break;
            }
            for f in &buf[..n] {
                let e = f64::from(f.l * f.l + f.r * f.r) / 2.;
                energy += e;
                acc += e;
                accn += 1;
                if accn == 4800 {
                    blocks.push((acc / 4800.).sqrt());
                    acc = 0.;
                    accn = 0;
                }
            }
            frames += n as u64;
        }
        // Seek accuracy: read 0.1 s at 1.5 s after a seek and compare its level
        // with the same window from the linear decode.
        let mut seek_rms = None;
        if d.seek((RATE as u64 * 3) / 2).is_ok() {
            let mut w = vec![Frame::ZERO; 4800];
            let n = d.read(&mut w).unwrap_or(0);
            let e: f64 = w[..n].iter().map(|f| f64::from(f.l * f.l + f.r * f.r) / 2.).sum();
            seek_rms = Some(if n > 0 { (e / n as f64).sqrt() } else { 0. });
        }
        println!(
            "{}",
            serde_json::json!({
                "file": name, "frames": frames, "duration": duration,
                "rms": (energy / frames.max(1) as f64).sqrt(),
                "title": tags.title, "artist": tags.artist,
                "source_rate": d.source_rate(),
                "blocks": blocks.iter().map(|b| (b * 1000.).round() / 1000.).collect::<Vec<_>>(),
                "seek_rms_1_5s": seek_rms, "linear_rms_1_5s": blocks.get(15),
            })
        );
    }
}
