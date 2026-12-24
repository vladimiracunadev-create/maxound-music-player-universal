//! Inspect only edge silence, without decoding a complete long recording.
use maxound_core::{
    silence::{analyze, Silence},
    AudioResult, AudioSource,
};
use maxound_native::decoder::StreamDecoder;
use std::path::Path;
fn run() -> AudioResult<()> {
    let path = std::env::args().nth(1).ok_or("Uso: inspect INPUT")?;
    let rate = 44100;
    let mut decoder = StreamDecoder::open(Path::new(&path), rate)?;
    let total = decoder.duration_frames().ok_or("Duración desconocida")?;
    let bounds = analyze(
        &mut decoder,
        rate,
        Silence {
            enabled: true,
            ..Silence::default()
        },
    )?;
    println!(
        "duration_s={:.3} trim_start_s={:.3} trim_end_s={:.3}",
        total as f64 / rate as f64,
        bounds.start as f64 / rate as f64,
        (total - bounds.end.unwrap_or(total)) as f64 / rate as f64
    );
    Ok(())
}
fn main() {
    if let Err(e) = run() {
        eprintln!("{e}");
        std::process::exit(1)
    }
}
