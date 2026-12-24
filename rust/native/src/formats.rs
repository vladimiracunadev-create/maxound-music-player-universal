//! Additional local audio candidates. The list is shared with the desktop file picker.
pub const EXTENSIONS: &[&str] = &[
    "mp3", "mp2", "mp1", "mpa", "wav", "wave", "bwf", "rf64", "flac", "aac", "adts", "m4a", "m4b",
    "mp4", "ogg", "oga", "opus", "spx", "aif", "aiff", "aifc", "alac", "caf", "mka", "mkv", "webm",
    "wma", "asf", "ape", "wv", "tta", "ac3", "eac3", "dts", "dsf", "dff", "amr", "awb", "au",
    "snd", "mpc", "ra", "voc", "3gp", "3g2",
];
pub fn allowed(path: &std::path::Path) -> bool {
    path.extension()
        .and_then(|x| x.to_str())
        .is_some_and(|x| EXTENSIONS.contains(&x.to_ascii_lowercase().as_str()))
}
