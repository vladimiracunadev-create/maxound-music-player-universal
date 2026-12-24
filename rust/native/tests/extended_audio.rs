//! Integration tests use original synthetic tones, never user music.
use maxound_core::Frame;
use maxound_native::{
    decoder::{inspect_audio, open_audio},
    ffmpeg, formats,
};
use std::{
    path::PathBuf,
    process::{Command, Stdio},
    time::{SystemTime, UNIX_EPOCH},
};
struct Temp(PathBuf);
impl Drop for Temp {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}
#[test]
fn extended_formats_decode_seek_and_preserve_source() {
    if !ffmpeg::available() {
        eprintln!("SKIP: system ffmpeg/ffprobe not available");
        return;
    }
    let path = std::env::temp_dir().join(format!(
        "maxound-formats-{}-{}",
        std::process::id(),
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    std::fs::create_dir_all(&path).unwrap();
    let dir = Temp(path);
    for (ext, codec) in [
        ("mp2", "mp2"),
        ("opus", "libopus"),
        ("wma", "wmav2"),
        ("wv", "wavpack"),
        ("caf", "pcm_s16le"),
        ("webm", "libopus"),
    ] {
        let file = dir.0.join(format!("sample.{ext}"));
        let status = Command::new("ffmpeg")
            .args([
                "-hide_banner",
                "-loglevel",
                "error",
                "-f",
                "lavfi",
                "-i",
                "sine=frequency=440:sample_rate=48000:duration=2",
                "-c:a",
                codec,
            ])
            .arg(&file)
            .stdin(Stdio::null())
            .status()
            .unwrap();
        // Not all FFmpeg distributions include the same encoders.
        if !status.success() {
            eprintln!("SKIP encoder {codec}");
            continue;
        }
        let original = std::fs::read(&file).unwrap();
        assert!(formats::allowed(&file));
        let (tags, duration) = inspect_audio(&file, false).unwrap_or_else(|e| panic!("{ext}: {e}"));
        assert_eq!(tags.title, "sample");
        assert!(duration.unwrap_or(2.) > 1.8, "{ext}");
        let mut source = open_audio(&file, 44100).unwrap();
        let mut frames = [Frame::ZERO; 1024];
        let mut peak = 0f32;
        let mut count = 0;
        loop {
            let n = source.read(&mut frames).unwrap();
            if n == 0 {
                break;
            }
            count += n;
            peak = peak.max(frames[..n].iter().map(|f| f.l.abs()).fold(0., f32::max));
            assert!(count < 120000, "{ext} length")
        }
        assert!((80000..=100000).contains(&count), "{ext}: {count}");
        assert!(peak > 0.03, "{ext} amplitude");
        source.seek(44100).unwrap();
        assert!(source.read(&mut frames).unwrap() > 0, "{ext}: seek");
        assert_eq!(std::fs::read(&file).unwrap(), original);
    }
}
