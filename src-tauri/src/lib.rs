//! Desktop IPC adapter. The WebView never receives arbitrary filesystem paths.
mod screen;
mod system;
use maxound_core::{silence::Silence, AudioResult, Curve, EqGains, Mode, Normalize, Options, Repeat};
use maxound_native::visual::Signal;
use maxound_native::{
    device::{DevicePlayer, Status},
    library::{Artwork, Catalog, ImportResult, Row},
};

use serde::Deserialize;
use serde_json::{json, Value};
use std::{
    fs,
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
    thread,
    time::Duration,
};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::DialogExt;

struct AppState {
    catalog: Mutex<Catalog>,
    device: Mutex<Option<DevicePlayer>>,
    options: Mutex<Options>,
    saved_session: Mutex<u64>,
    history_enabled: AtomicBool,
    visual_enabled: AtomicBool,
}
// A panic while a guard is held must not disable every later IPC call: the guarded
// values (SQLite connection, player handle, plain settings) stay usable, so recover.
fn lock<T>(m: &Mutex<T>) -> AudioResult<std::sync::MutexGuard<'_, T>> {
    Ok(m.lock().unwrap_or_else(std::sync::PoisonError::into_inner))
}
impl AppState {
    fn status(&self) -> AudioResult<Status> {
        let p = lock(&self.device)?;
        Ok(match p.as_ref() {
            Some(p) => p.status(),
            None => Status {
                sample_rate: 0,
                playing: false,
                audible: false,
                loaded: false,
                ended: false,
                queue_index: None,
                position_seconds: 0.,
                duration_seconds: 0.,
                outgoing_index: None,
                session_ms: *lock(&self.saved_session)?,
                underruns: 0,
                history_lost_frames: 0,
                error: String::new(),
            },
        })
    }
    fn with_device<T>(&self, f: impl FnOnce(&DevicePlayer) -> AudioResult<T>) -> AudioResult<T> {
        let p = lock(&self.device)?;
        f(p.as_ref().ok_or("Selecciona una pista primero")?)
    }
    fn checkpoint_history(&self) -> AudioResult<()> {
        // Serialize checkpoints and clear with the same lock order.
        let device = lock(&self.device)?;
        if let Some(p) = device.as_ref() {
            let records = p.take_history();
            if let Err(e) = lock(&self.catalog)?.merge_history(&records) {
                p.restore_history(records);
                return Err(e);
            }
        }
        Ok(())
    }
    fn checkpoint(&self) -> AudioResult<()> {
        self.checkpoint_history()?;
        let ms = self.status()?.session_ms;
        *lock(&self.saved_session)? = ms;
        lock(&self.catalog)?.put(
            "settings",
            "rust-session",
            &json!({"id":"rust-session","elapsedMs":ms}),
        )
    }
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Inputs {
    mode: String,
    seconds: f32,
    curve: String,
    trim_silence: bool,
    threshold_db: f32,
    min_silence: f32,
    max_trim: f32,
    repeat: String,
    volume: f32,
    /// 7, 10 o 18 ganancias en dB; otra longitud es una curva plana.
    eq: Vec<f32>,
    /// Nivel de crossfeed para audífonos, 0 = desactivado.
    #[serde(default)]
    crossfeed: f32,
    #[serde(default = "default_rate")]
    playback_rate: f32,
    #[serde(default = "default_preserve")]
    preserve_pitch: bool,
    #[serde(default = "default_normalize")]
    normalize: String,
    #[serde(default = "default_target")]
    target_lufs: f32,
}
fn default_normalize() -> String {
    "track".into()
}
fn default_target() -> f32 {
    -14.
}
fn default_rate() -> f32 {
    1.
}
fn default_preserve() -> bool {
    true
}
impl From<Inputs> for Options {
    fn from(x: Inputs) -> Self {
        Self {
            mode: match x.mode.as_str() {
                "crossfade" => Mode::Crossfade,
                "gapless" => Mode::Gapless,
                _ => Mode::Normal,
            },
            overlap_seconds: x.seconds,
            curve: if x.curve == "smooth" {
                Curve::Smooth
            } else {
                Curve::Linear
            },
            silence: Silence {
                enabled: x.trim_silence,
                threshold_db: x.threshold_db,
                minimum_seconds: x.min_silence,
                max_seconds: x.max_trim,
            },
            repeat: match x.repeat.as_str() {
                "all" => Repeat::All,
                "one" => Repeat::One,
                _ => Repeat::Off,
            },
            volume: x.volume,
            eq: EqGains::new(&x.eq),
            crossfeed: x.crossfeed,
            playback_rate: x.playback_rate,
            preserve_pitch: x.preserve_pitch,
            normalize: match x.normalize.as_str() {
                "off" => Normalize::Off,
                "album" => Normalize::Album,
                _ => Normalize::Track,
            },
            target_lufs: x.target_lufs,
        }
    }
}
#[tauri::command(async)]
fn rust_loudness_progress(s: State<AppState>) -> AudioResult<Value> {
    let (measured, total) = lock(&s.catalog)?.loudness_progress()?;
    Ok(json!({"measured": measured, "total": total}))
}
/// Measures one track at a time on its own SQLite connection, so playback and
/// the UI never wait for it. A failure stores "unmeasurable" and the track
/// simply plays at its original level.
fn loudness_worker(db_path: std::path::PathBuf) {
    let Ok(db) = Catalog::open(&db_path) else { return };
    // Files that are missing right now (unplugged drive) are skipped until later.
    let mut skipped = std::collections::HashSet::new();
    loop {
        let pending = db.loudness_pending(256).unwrap_or_default();
        let Some((id, path)) = pending.iter().find(|(id, _)| !skipped.contains(id)).cloned() else {
            thread::sleep(Duration::from_secs(if pending.is_empty() { 20 } else { 120 }));
            skipped.clear();
            continue;
        };
        let value = std::panic::catch_unwind(|| {
            let mut source = maxound_native::decoder::open_audio(std::path::Path::new(&path), 44_100)?;
            maxound_core::loudness::measure(&mut *source, 44_100)
        })
        .unwrap_or_else(|_| Err("panic".into()));
        match value {
            Ok(v) => {
                if let Err(e) = db.set_loudness(&id, v) {
                    eprintln!("Maxound loudness: {e}");
                    thread::sleep(Duration::from_secs(20));
                }
            }
            // Missing file (unplugged drive): retry on a later start instead of forgetting.
            Err(_) if !std::path::Path::new(&path).exists() => {
                skipped.insert(id);
            }
            Err(_) => {
                let _ = db.set_loudness(&id, None);
            }
        }
        thread::sleep(Duration::from_millis(150));
    }
}
#[tauri::command(async)]
fn rust_index(s: State<AppState>) -> AudioResult<Vec<Row>> {
    lock(&s.catalog)?.list()
}
#[tauri::command]
async fn rust_import(app: AppHandle, folder: bool) -> AudioResult<ImportResult> {
    #[cfg(desktop)]
    {
        let dialog = app.dialog().file();
        let picked = if folder {
            dialog
                .blocking_pick_folder()
                .into_iter()
                .collect::<Vec<_>>()
        } else {
            dialog
                .add_filter("Audio", maxound_native::formats::EXTENSIONS)
                .blocking_pick_files()
                .unwrap_or_default()
        };
        if picked.is_empty() {
            let state = app.state::<AppState>();
            let result = lock(&state.catalog)?.import(&[]);
            return result;
        }
        let paths = picked
            .into_iter()
            .map(|selected| selected.into_path().map_err(|e| e.to_string()))
            .collect::<AudioResult<Vec<_>>>()?;
        let db_path = app.path().app_data_dir().map_err(|e| e.to_string())?.join("maxound.sqlite3");
        // Hashing, enumeration and decoding must not hold the UI's catalog mutex.
        tauri::async_runtime::spawn_blocking(move || Catalog::open(&db_path)?.import(&paths))
            .await
            .map_err(|e| e.to_string())?
    }
    #[cfg(not(desktop))]
    {
        let _ = (app, folder);
        Err("Importación Rust móvil aún no integrada; utiliza la edición Capacitor".into())
    }
}
#[tauri::command(async)]
fn rust_update_track(s: State<AppState>, track: Row) -> AudioResult<()> {
    lock(&s.catalog)?.update(&track)
}
#[tauri::command(async)]
fn rust_remove_track(s: State<AppState>, id: String) -> AudioResult<()> {
    lock(&s.catalog)?.remove(&id)
}
#[tauri::command]
async fn rust_artwork(app: AppHandle, id: String) -> AudioResult<Option<Artwork>> {
    let db_path = app.path().app_data_dir().map_err(|e| e.to_string())?.join("maxound.sqlite3");
    tauri::async_runtime::spawn_blocking(move || Catalog::open(&db_path)?.artwork(&id))
        .await
        .map_err(|e| e.to_string())?
}
#[tauri::command(async)]
fn rust_kv_put(s: State<AppState>, store: String, id: String, value: Value) -> AudioResult<()> {
    lock(&s.catalog)?.put(&store, &id, &value)
}
#[tauri::command(async)]
fn rust_kv_get(s: State<AppState>, store: String, id: String) -> AudioResult<Option<Value>> {
    lock(&s.catalog)?.get(&store, &id)
}
#[tauri::command(async)]
fn rust_kv_all(s: State<AppState>, store: String) -> AudioResult<Vec<Value>> {
    lock(&s.catalog)?.all(&store)
}
#[tauri::command(async)]
fn rust_kv_remove(s: State<AppState>, store: String, id: String) -> AudioResult<()> {
    lock(&s.catalog)?.delete(&store, &id)
}
#[tauri::command(async)]
fn rust_options(s: State<AppState>, options: Inputs) -> AudioResult<()> {
    let o = Options::from(options);
    *lock(&s.options)? = o;
    if let Some(p) = lock(&s.device)?.as_ref() {
        p.set_options(o)?
    }
    Ok(())
}
#[tauri::command]
async fn rust_load(
    app: AppHandle,
    ids: Vec<String>,
    cursor: usize,
    position: f64,
    autoplay: bool,
) -> AudioResult<()> {
    tauri::async_runtime::spawn_blocking(move || {
    let s = app.state::<AppState>();
    let queue = {
        let db = lock(&s.catalog)?;
        ids.iter()
            .map(|id| db.resolve(id))
            .collect::<AudioResult<Vec<_>>>()?
    };
    if cursor >= queue.len() {
        return Err("Pista no disponible".into());
    }
    let options = *lock(&s.options)?;
    let mut device = lock(&s.device)?;
    if device.as_ref().is_some_and(|p| p.failed()) {
        if let Some(p) = device.take() {
            let records = p.take_history();
            if let Err(e) = lock(&s.catalog)?.merge_history(&records) {
                p.restore_history(records);
                *device = Some(p);
                return Err(e);
            }
            *lock(&s.saved_session)? = p.status().session_ms;
        }
    }
    if device.is_none() {
        drop(device);
        let p = DevicePlayer::new()?;
        device = lock(&s.device)?;
        if device.is_none() {
            p.restore_session(*lock(&s.saved_session)?);
            p.set_history_enabled(s.history_enabled.load(Ordering::Acquire));
            p.set_visual_enabled(s.visual_enabled.load(Ordering::Acquire));
            *device = Some(p);
        }
    }
    let player = device.as_ref().ok_or("Motor de audio no disponible")?;
    player.set_options(options)?;
    player.load(queue, cursor, position, autoplay)
    }).await.map_err(|e| e.to_string())?
}
#[tauri::command]
async fn rust_format_support() -> AudioResult<bool> {
    tauri::async_runtime::spawn_blocking(maxound_native::ffmpeg::available)
        .await
        .map_err(|e| e.to_string())
}
#[tauri::command(async)]
fn rust_visual_enabled(s: State<AppState>, enabled: bool) -> AudioResult<()> {
    s.visual_enabled.store(enabled, Ordering::Release);
    if let Some(p) = lock(&s.device)?.as_ref() {
        p.set_visual_enabled(enabled)
    }
    Ok(())
}
#[tauri::command(async)]
fn rust_visual(s: State<AppState>) -> AudioResult<Option<Signal>> {
    Ok(lock(&s.device)?.as_ref().and_then(|p| p.visual()))
}
#[tauri::command(async)]
fn rust_status(s: State<AppState>) -> AudioResult<Status> {
    s.status()
}
#[tauri::command(async)]
fn rust_play(s: State<AppState>) -> AudioResult<()> {
    s.with_device(|p| p.play())
}
#[tauri::command(async)]
fn rust_pause(s: State<AppState>) -> AudioResult<()> {
    s.with_device(|p| p.pause())?;
    s.checkpoint()
}
#[tauri::command(async)]
fn rust_stop(s: State<AppState>) -> AudioResult<()> {
    if let Some(p) = lock(&s.device)?.as_ref() {
        p.stop()?
    }
    s.checkpoint()
}
#[tauri::command(async)]
fn rust_seek(s: State<AppState>, seconds: f64) -> AudioResult<()> {
    s.with_device(|p| p.seek(seconds))
}
#[tauri::command(async)]
fn rust_reset_session(s: State<AppState>) -> AudioResult<()> {
    if let Some(p) = lock(&s.device)?.as_ref() {
        p.reset_session()
    }
    *lock(&s.saved_session)? = 0;
    s.checkpoint()
}
#[tauri::command(async)]
fn rust_checkpoint_session(s: State<AppState>) -> AudioResult<()> {
    s.checkpoint()
}

#[tauri::command(async)]
fn rust_history_page(
    s: State<AppState>,
    offset: u32,
    limit: u32,
    query: String,
) -> AudioResult<Value> {
    s.checkpoint_history()?;
    lock(&s.catalog)?.history_page(offset, limit, &query)
}
#[tauri::command(async)]
fn rust_history_enabled(s: State<AppState>, enabled: bool) -> AudioResult<()> {
    s.checkpoint_history()?;
    s.history_enabled.store(enabled, Ordering::Release);
    if let Some(p) = lock(&s.device)?.as_ref() {
        p.set_history_enabled(enabled)
    }
    Ok(())
}
#[tauri::command(async)]
fn rust_history_clear(s: State<AppState>) -> AudioResult<()> {
    let device = lock(&s.device)?;
    if let Some(p) = device.as_ref() {
        p.clear_history()
    }
    lock(&s.catalog)?.clear_history()
}
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            fs::create_dir_all(&dir)?;
            let catalog =
                Catalog::open(&dir.join("maxound.sqlite3")).map_err(std::io::Error::other)?;
            let elapsed = catalog
                .get("settings", "rust-session")
                .ok()
                .flatten()
                .and_then(|v| v.get("elapsedMs").and_then(Value::as_u64))
                .unwrap_or(0);
            let history_enabled = catalog
                .get("settings", "preferences")
                .ok()
                .flatten()
                .and_then(|v| v.get("recordHistory").and_then(Value::as_bool))
                .unwrap_or(true);
            let english = catalog
                .get("settings", "preferences")
                .ok()
                .flatten()
                .and_then(|v| v.get("language").and_then(Value::as_str).map(|l| l == "en"))
                .unwrap_or(false);
            app.manage(Mutex::new(screen::Screen::default()));
            app.manage(system::Events::default());
            app.manage(system::Mini::default());
            system::init_media(app.handle());
            // Si en Linux falta la biblioteca AppIndicator, el reproductor debe seguir funcionando.
            let handle = app.handle().clone();
            match std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| system::init_tray(&handle, english))) {
                Ok(Err(e)) => eprintln!("Maxound: icono en la bandeja no disponible: {e}"),
                Err(_) => eprintln!("Maxound: icono en la bandeja no disponible"),
                Ok(Ok(())) => {}
            }
            app.manage(AppState {
                catalog: Mutex::new(catalog),
                device: Mutex::new(None),
                options: Mutex::new(Options::default()),
                saved_session: Mutex::new(elapsed),
                history_enabled: AtomicBool::new(history_enabled),
                visual_enabled: AtomicBool::new(false),
            });
            let db_path = dir.join("maxound.sqlite3");
            thread::Builder::new()
                .name("maxound-loudness".into())
                .spawn(move || loudness_worker(db_path))?;
            let handle = app.handle().clone();
            thread::spawn(move || loop {
                thread::sleep(Duration::from_secs(5));
                if let Some(state) = handle.try_state::<AppState>() {
                    if let Err(err) = state.checkpoint() {
                        eprintln!("Maxound checkpoint: {err}")
                    }
                } else {
                    break;
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            rust_index,
            rust_loudness_progress,
            rust_import,
            rust_update_track,
            rust_remove_track,
            rust_artwork,
            rust_kv_put,
            rust_kv_get,
            rust_kv_all,
            rust_kv_remove,
            rust_options,
            rust_load,
            rust_status,
            rust_format_support,
            rust_visual_enabled,
            rust_visual,
            screen::rust_keep_screen,
            system::rust_media_update,
            system::rust_media_events,
            system::rust_mini,
            rust_play,
            rust_pause,
            rust_stop,
            rust_seek,
            rust_reset_session,
            rust_checkpoint_session,
            rust_history_page,
            rust_history_enabled,
            rust_history_clear
        ])
        .build(tauri::generate_context!())
        .expect("No se pudo iniciar Maxound");
    app.run(|handle, event| {
        if matches!(
            event,
            tauri::RunEvent::ExitRequested { .. } | tauri::RunEvent::Exit
        ) {
            screen::release(handle);
            if let Some(s) = handle.try_state::<AppState>() {
                let _ = s.checkpoint();
            }
        }
    });
}
