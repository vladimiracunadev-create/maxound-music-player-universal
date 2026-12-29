//! Native device smoke test and minimal terminal player. No GUI dependencies.
use maxound_core::{AudioResult, Mode, Options, Track};
use maxound_native::device::DevicePlayer;
use std::{
    io::{self, BufRead},
    path::Path,
    sync::mpsc,
    thread,
    time::Duration,
};
fn run() -> AudioResult<()> {
    // args_os: std::env::args panics on non-UTF-8 arguments.
    let mut args = std::env::args_os().skip(1).map(|a| {
        a.into_string()
            .map_err(|a| format!("Argumento no UTF-8 no admitido: {}", a.to_string_lossy()))
    });
    let seconds: f32 = args
        .next()
        .ok_or("Uso: maxound-play SECONDS INPUT1 INPUT2...")??
        .parse()
        .map_err(|_| "Segundos inválidos")?;
    let mut tracks = Vec::new();
    for path in args {
        let path = path?;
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
        return Err("Selecciona archivos de audio".into());
    }
    let p = DevicePlayer::new()?;
    p.set_options(Options {
        mode: if seconds > 0. {
            Mode::Crossfade
        } else {
            Mode::Gapless
        },
        overlap_seconds: seconds,
        volume: 0.8,
        ..Options::default()
    })?;
    p.load(tracks, 0, 0., true)?;
    println!("Pausa/reanuda: p | reinicio contador: r | anterior: b | siguiente: n | salir: q");
    let (tx, rx) = mpsc::channel();
    thread::spawn(move || {
        for line in io::stdin().lock().lines().map_while(Result::ok) {
            if tx.send(line).is_err() {
                break;
            }
        }
    });
    let mut started = false;
    loop {
        let s = p.status();
        if !s.error.is_empty() {
            return Err(s.error);
        }
        if started && s.ended {
            break;
        }
        started |= s.loaded;
        if let Ok(line) = rx.recv_timeout(Duration::from_millis(250)) {
            match line.trim() {
                "p" => {
                    if s.playing {
                        p.pause()?
                    } else {
                        p.play()?
                    }
                }
                "r" => p.reset_session(),
                "b" => p.previous()?,
                "n" => p.next()?,
                "q" => break,
                _ => {}
            }
        } else {
            thread::sleep(Duration::from_millis(100))
        }
        println!(
            "pista={:?} posición={:.2} sesión={:.3} reproduciendo={}",
            s.queue_index,
            s.position_seconds,
            s.session_ms as f64 / 1000.,
            s.playing
        );
    }
    let s = p.status();
    p.stop()?;
    println!("session_ms={} underruns={}", s.session_ms, s.underruns);
    Ok(())
}
fn main() {
    if let Err(e) = run() {
        eprintln!("{e}");
        std::process::exit(1)
    }
}
