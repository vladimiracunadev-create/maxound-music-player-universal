//! Integración con el escritorio: controles multimedia del sistema (SMTC de Windows,
//! MPRIS de Linux, «Ahora suena» de macOS), icono en la bandeja y mini reproductor
//! siempre visible. Los controles no tocan el audio directamente: cada orden se encola
//! para la WebView, que maneja la cola, el aleatorio y la interfaz, igual que un clic.
use souvlaki::{
    MediaControlEvent, MediaControls, MediaMetadata, MediaPlayback, MediaPosition, PlatformConfig,
    SeekDirection,
};
use std::{
    cell::RefCell,
    sync::{Mutex, PoisonError},
    time::Duration,
};
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, LogicalSize, Manager, PhysicalPosition, PhysicalSize,
};

/// Órdenes pendientes para la WebView ("toggle", "next", "seek:10", "position:42.5"…).
#[derive(Default)]
pub struct Events(Mutex<Vec<String>>);
/// Tamaño y posición de la ventana guardados mientras se muestra el mini reproductor.
#[derive(Default)]
pub struct Mini(Mutex<Option<(PhysicalSize<u32>, PhysicalPosition<i32>, bool)>>);

#[derive(Default, PartialEq)]
struct Shown {
    title: String,
    artist: String,
    album: String,
    duration: u64,
}
thread_local! {
    // MediaControls no es Send en todas las plataformas: vive en el hilo principal.
    static CONTROLS: RefCell<Option<MediaControls>> = const { RefCell::new(None) };
    static SHOWN: RefCell<Shown> = RefCell::new(Shown::default());
}

pub fn push(app: &AppHandle, event: impl Into<String>) {
    if let Some(q) = app.try_state::<Events>() {
        let mut q = q.0.lock().unwrap_or_else(PoisonError::into_inner);
        if q.len() < 32 {
            q.push(event.into())
        }
    }
}
pub fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}
fn event_name(event: MediaControlEvent) -> Option<String> {
    let seek = |forward: bool, s: f64| format!("seek:{}", if forward { s } else { -s });
    Some(match event {
        MediaControlEvent::Play => "play".into(),
        MediaControlEvent::Pause => "pause".into(),
        MediaControlEvent::Toggle => "toggle".into(),
        MediaControlEvent::Next => "next".into(),
        MediaControlEvent::Previous => "previous".into(),
        MediaControlEvent::Stop => "pause".into(),
        MediaControlEvent::Seek(d) => seek(matches!(d, SeekDirection::Forward), 10.),
        MediaControlEvent::SeekBy(d, by) => {
            seek(matches!(d, SeekDirection::Forward), by.as_secs_f64())
        }
        MediaControlEvent::SetPosition(MediaPosition(at)) => format!("position:{}", at.as_secs_f64()),
        MediaControlEvent::Raise => "raise".into(),
        _ => return None,
    })
}

/// Debe ejecutarse en el hilo principal (el setup de Tauri).
pub fn init_media(app: &AppHandle) {
    #[cfg(target_os = "windows")]
    let hwnd = match app.get_webview_window("main").and_then(|w| w.hwnd().ok()) {
        Some(h) => Some(h.0 as *mut std::ffi::c_void),
        None => return,
    };
    #[cfg(not(target_os = "windows"))]
    let hwnd = None;
    let config = PlatformConfig {
        display_name: "Maxound",
        dbus_name: "maxound",
        hwnd,
    };
    let mut controls = match MediaControls::new(config) {
        Ok(c) => c,
        Err(e) => {
            eprintln!("Maxound: controles del sistema no disponibles: {e:?}");
            return;
        }
    };
    let handle = app.clone();
    let attached = controls.attach(move |event| match event_name(event) {
        Some(name) if name == "raise" => show_main(&handle),
        Some(name) => push(&handle, name),
        None => {}
    });
    if let Err(e) = attached {
        eprintln!("Maxound: controles del sistema no disponibles: {e:?}");
        return;
    }
    let _ = controls.set_playback(MediaPlayback::Stopped);
    CONTROLS.with(|c| *c.borrow_mut() = Some(controls));
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NowPlaying {
    loaded: bool,
    playing: bool,
    title: String,
    artist: String,
    album: String,
    duration: f64,
    position: f64,
}
fn seconds(s: f64) -> Duration {
    Duration::from_secs_f64(if s.is_finite() { s.clamp(0., 1e7) } else { 0. })
}
/// Mantiene el panel «Ahora suena» del sistema al día con el reproductor.
#[tauri::command]
pub fn rust_media_update(app: AppHandle, now: NowPlaying) {
    let _ = app.run_on_main_thread(move || {
        CONTROLS.with(|c| {
            let mut c = c.borrow_mut();
            let Some(controls) = c.as_mut() else { return };
            if !now.loaded {
                SHOWN.with(|s| *s.borrow_mut() = Shown::default());
                let _ = controls.set_playback(MediaPlayback::Stopped);
                return;
            }
            let shown = Shown {
                title: now.title,
                artist: now.artist,
                album: now.album,
                duration: seconds(now.duration).as_millis() as u64,
            };
            SHOWN.with(|s| {
                let mut s = s.borrow_mut();
                if *s != shown {
                    let _ = controls.set_metadata(MediaMetadata {
                        title: Some(&shown.title),
                        artist: (!shown.artist.is_empty()).then_some(shown.artist.as_str()),
                        album: (!shown.album.is_empty()).then_some(shown.album.as_str()),
                        duration: (shown.duration > 0).then(|| Duration::from_millis(shown.duration)),
                        cover_url: None,
                    });
                    *s = shown;
                }
            });
            let progress = Some(MediaPosition(seconds(now.position)));
            let _ = controls.set_playback(if now.playing {
                MediaPlayback::Playing { progress }
            } else {
                MediaPlayback::Paused { progress }
            });
        })
    });
}
#[tauri::command]
pub fn rust_media_events(q: tauri::State<Events>) -> Vec<String> {
    std::mem::take(&mut *q.0.lock().unwrap_or_else(PoisonError::into_inner))
}

/// Icono en la bandeja con los controles básicos. Un escritorio sin bandeja (por ejemplo
/// Linux sin AppIndicator) simplemente no muestra icono; la app sigue funcionando.
pub fn init_tray(app: &AppHandle, english: bool) -> tauri::Result<()> {
    let t = |es: &str, en: &str| if english { en.to_string() } else { es.to_string() };
    let item = |id: &str, text: String| MenuItem::with_id(app, id, text, true, None::<&str>);
    let show = item("show", t("Mostrar Maxound", "Show Maxound"))?;
    let toggle = item("toggle", t("Reproducir / pausa", "Play / pause"))?;
    let previous = item("previous", t("Anterior", "Previous"))?;
    let next = item("next", t("Siguiente", "Next"))?;
    let mini = item("mini", t("Mini reproductor", "Mini player"))?;
    let quit = item("quit", t("Salir", "Quit"))?;
    let (s1, s2) = (PredefinedMenuItem::separator(app)?, PredefinedMenuItem::separator(app)?);
    let menu = Menu::with_items(app, &[&show, &s1, &toggle, &previous, &next, &mini, &s2, &quit])?;
    let mut tray = TrayIconBuilder::with_id("maxound")
        .tooltip("Maxound")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show" => show_main(app),
            "quit" => app.exit(0),
            id => {
                if id == "mini" {
                    show_main(app)
                }
                push(app, id)
            }
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main(tray.app_handle())
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone())
    }
    tray.build(app)?;
    Ok(())
}

/// Reduce la ventana a la barra del reproductor (y la devuelve). `pinned` la deja sobre las demás ventanas.
#[tauri::command]
pub fn rust_mini(app: AppHandle, enabled: bool, pinned: bool) -> Result<(), String> {
    let w = app.get_webview_window("main").ok_or("Ventana no disponible")?;
    let e = |e: tauri::Error| e.to_string();
    let state = app.state::<Mini>();
    let mut saved = state.0.lock().unwrap_or_else(PoisonError::into_inner);
    if enabled {
        if saved.is_none() {
            *saved = Some((w.inner_size().map_err(e)?, w.outer_position().map_err(e)?, w.is_maximized().unwrap_or(false)));
        }
        let _ = w.unmaximize();
        w.set_min_size(Some(LogicalSize::new(320., 124.))).map_err(e)?;
        w.set_size(LogicalSize::new(460., 132.)).map_err(e)?;
    } else if let Some((size, position, maximized)) = saved.take() {
        w.set_min_size(Some(LogicalSize::new(360., 480.))).map_err(e)?;
        w.set_size(size).map_err(e)?;
        w.set_position(position).map_err(e)?;
        if maximized {
            let _ = w.maximize();
        }
    }
    w.set_always_on_top(enabled && pinned).map_err(e)?;
    Ok(())
}
