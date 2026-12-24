#![cfg(feature = "library")]
use maxound_core::{AudioSource, Frame};
use maxound_native::{decoder::StreamDecoder, library::Catalog};
use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};
fn temp() -> PathBuf {
    let path = std::env::temp_dir().join(format!(
        "maxound-test-{}-{}",
        std::process::id(),
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    fs::create_dir_all(&path).unwrap();
    path
}
fn wave(path: &Path) {
    tone(path, 440.)
}
fn tone(path: &Path, hz: f32) {
    let mut out = fs::File::create(path).unwrap();
    let rate = 44100u32;
    let size = rate * 2;
    out.write_all(b"RIFF").unwrap();
    out.write_all(&(36 + size).to_le_bytes()).unwrap();
    out.write_all(b"WAVEfmt ").unwrap();
    out.write_all(&16u32.to_le_bytes()).unwrap();
    out.write_all(&1u16.to_le_bytes()).unwrap();
    out.write_all(&1u16.to_le_bytes()).unwrap();
    out.write_all(&rate.to_le_bytes()).unwrap();
    out.write_all(&(rate * 2).to_le_bytes()).unwrap();
    out.write_all(&2u16.to_le_bytes()).unwrap();
    out.write_all(&16u16.to_le_bytes()).unwrap();
    out.write_all(b"data").unwrap();
    out.write_all(&size.to_le_bytes()).unwrap();
    for i in 0..rate {
        let x = ((i as f32 * hz * std::f32::consts::TAU / rate as f32).sin() * 8000.) as i16;
        out.write_all(&x.to_le_bytes()).unwrap();
    }
}
#[test]
fn real_catalog_persistence_deduplication_and_original_safety() {
    let dir = temp();
    let file = dir.join("first.wav");
    wave(&file);
    let copy = dir.join("copy.wav");
    fs::copy(&file, &copy).unwrap();
    let dbfile = dir.join("test.sqlite3");
    let db = Catalog::open(&dbfile).unwrap();
    let r = db.import(&[file.clone(), copy]).unwrap();
    assert_eq!((r.imported, r.duplicates, r.errors.len()), (1, 1, 0));
    let mut row = r.tracks[0].clone();
    assert!((row.duration - 1.).abs() < 0.01);
    row.favorite = true;
    row.title = "Editado".into();
    db.update(&row).unwrap();
    db.put(
        "playlists",
        "list",
        &serde_json::json!({"id":"list","tracks":[row.id]}),
    )
    .unwrap();
    drop(db);
    let db = Catalog::open(&dbfile).unwrap();
    assert_eq!(db.list().unwrap()[0].title, "Editado");
    assert!(db.list().unwrap()[0].favorite);
    assert_eq!(db.all("playlists").unwrap().len(), 1);
    let mut decoder = StreamDecoder::open(&file, 48000).unwrap();
    let mut out = [Frame::ZERO; 128];
    decoder.seek(24000).unwrap();
    assert_eq!(decoder.read(&mut out).unwrap(), 128);
    assert!(out.iter().any(|x| x.l.abs() > 0.05));
    db.remove(&row.id).unwrap();
    assert!(file.is_file());
    assert!(db.list().unwrap().is_empty());
    drop(db);
    fs::remove_dir_all(dir).unwrap();
}
#[test]
fn moved_file_replacing_other_tracked_file_repairs_path() {
    // A (440 Hz) at first.wav, B (660 Hz) at second.wav; then first.wav is
    // moved over second.wav. Re-importing must repoint A instead of failing on
    // the UNIQUE(path) constraint held by B's stale row.
    let dir = temp();
    let first = dir.join("first.wav");
    let second = dir.join("second.wav");
    tone(&first, 440.);
    tone(&second, 660.);
    let db = Catalog::open(&dir.join("test.sqlite3")).unwrap();
    let r = db.import(&[first.clone(), second.clone()]).unwrap();
    assert_eq!((r.imported, r.errors.len()), (2, 0));
    let a = db
        .list()
        .unwrap()
        .into_iter()
        .find(|t| t.title == "first")
        .unwrap();
    fs::rename(&first, &second).unwrap();
    let r = db.import(&[second.clone()]).unwrap();
    assert_eq!((r.imported, r.duplicates, r.errors.clone()), (0, 1, vec![]));
    assert_eq!(r.tracks.len(), 1);
    let resolved = db.resolve(&a.id).unwrap();
    assert_eq!(
        Path::new(&resolved.path),
        fs::canonicalize(&second).unwrap()
    );
    drop(db);
    fs::remove_dir_all(dir).unwrap();
}
#[cfg(unix)]
#[test]
fn non_utf8_path_is_rejected_not_stored_lossily() {
    use std::os::unix::ffi::OsStrExt;
    let dir = temp();
    let file = dir.join(std::ffi::OsStr::from_bytes(b"bad\xff.wav"));
    wave(&file);
    let db = Catalog::open(&dir.join("test.sqlite3")).unwrap();
    let r = db.import(&[file]).unwrap();
    assert_eq!((r.imported, r.errors.len()), (0, 1));
    assert!(db.list().unwrap().is_empty());
    drop(db);
    fs::remove_dir_all(dir).unwrap();
}
