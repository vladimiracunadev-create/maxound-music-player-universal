//! Audio-device history smoke test. With two 10-second MP3s and a 3-second
//! crossfade the expected individual times are 10s + 10s, session 17s.
use maxound_core::{Mode, Options, Track};
use maxound_native::{device::DevicePlayer, library::Catalog};
use std::{
    path::Path,
    thread,
    time::{Duration, Instant},
};
fn main() {
    let tracks: Vec<_> = std::env::args()
        .skip(1)
        .enumerate()
        .map(|(i, path)| Track {
            id: i.to_string(),
            title: Path::new(&path)
                .file_name()
                .unwrap()
                .to_string_lossy()
                .into_owned(),
            path,
            level: None,
        })
        .collect();
    assert_eq!(tracks.len(), 2, "Provide two 10-second files");
    let speed: f32 = std::env::var("MAXOUND_TEST_SPEED")
        .ok()
        .and_then(|s| s.parse().ok())
        .unwrap_or(1.);
    let expected = (10000. / speed).round() as u64;
    let player = DevicePlayer::new().unwrap();
    let mut catalog = Catalog::open(Path::new(":memory:")).unwrap();
    player
        .set_options(Options {
            mode: Mode::Crossfade,
            overlap_seconds: 3.,
            volume: 0.5,
            playback_rate: speed,
            ..Default::default()
        })
        .unwrap();
    player.load(tracks, 0, 0., true).unwrap();
    let start = Instant::now();
    loop {
        let s = player.status();
        assert!(s.error.is_empty(), "{}", s.error);
        assert!(start.elapsed() < Duration::from_secs(45));
        catalog.merge_history(&player.take_history()).unwrap();
        if s.ended {
            thread::sleep(Duration::from_millis(100));
            catalog.merge_history(&player.take_history()).unwrap();
            let history = catalog.history_page(0, 20, "").unwrap();
            println!(
                "session_ms={} lost_frames={} history={}",
                s.session_ms, s.history_lost_frames, history
            );
            assert_eq!(s.history_lost_frames, 0);
            assert!(s.session_ms.abs_diff(expected * 2 - 3000) <= 2);
            assert_eq!(history["total"], 2);
            for row in history["rows"].as_array().unwrap() {
                assert!(row["elapsedMs"].as_u64().unwrap().abs_diff(expected) <= 2)
            }
            break;
        }
        thread::sleep(Duration::from_millis(100));
    }
}
