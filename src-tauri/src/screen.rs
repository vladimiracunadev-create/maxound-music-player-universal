//! Foreground screen-idle inhibition; does not modify persistent power settings.
//! All operations execute on the GUI thread, notably SetThreadExecutionState.
use std::sync::Mutex;
use tauri::{AppHandle, Manager};
#[derive(Default)]
pub struct Screen {
    #[cfg(target_os = "linux")]
    cookie: u32,
    #[cfg(target_os = "macos")]
    child: Option<std::process::Child>,
    #[cfg(target_os = "windows")]
    enabled: bool,
}
impl Screen {
    pub fn set(&mut self, app: &AppHandle, enabled: bool) -> Result<bool, String> {
        #[cfg(target_os = "linux")]
        {
            use gtk::prelude::*;
            let window = app
                .get_webview_window("main")
                .ok_or("Ventana no disponible")?
                .gtk_window()
                .map_err(|e| e.to_string())?;
            let gtk_app = window
                .application()
                .ok_or("La aplicación GTK no admite inhibición")?;
            if enabled {
                if self.cookie == 0 {
                    self.cookie = gtk_app.inhibit(
                        Some(&window),
                        gtk::ApplicationInhibitFlags::IDLE,
                        Some("Maxound: sesión de escucha"),
                    );
                }
                return Ok(self.cookie != 0);
            }
            if self.cookie != 0 {
                gtk_app.uninhibit(self.cookie);
                self.cookie = 0;
            }
            Ok(false)
        }
        #[cfg(target_os = "windows")]
        {
            let _ = app;
            #[link(name = "kernel32")]
            extern "system" {
                fn SetThreadExecutionState(es_flags: u32) -> u32;
            }
            const ES_CONTINUOUS: u32 = 0x80000000;
            const ES_DISPLAY_REQUIRED: u32 = 0x00000002;
            let result = unsafe {
                SetThreadExecutionState(
                    ES_CONTINUOUS | if enabled { ES_DISPLAY_REQUIRED } else { 0 },
                )
            };
            if result == 0 {
                return Err("Windows no concedió la solicitud de pantalla activa".into());
            }
            self.enabled = enabled;
            Ok(enabled)
        }
        #[cfg(target_os = "macos")]
        {
            let _ = app;
            if enabled {
                if let Some(child) = self.child.as_mut() {
                    if child.try_wait().map_err(|e| e.to_string())?.is_none() {
                        return Ok(true);
                    }
                }
                let child = std::process::Command::new("/usr/bin/caffeinate")
                    .args(["-d", "-w", &std::process::id().to_string()])
                    .stdin(std::process::Stdio::null())
                    .stdout(std::process::Stdio::null())
                    .stderr(std::process::Stdio::null())
                    .spawn()
                    .map_err(|e| e.to_string())?;
                self.child = Some(child);
                Ok(true)
            } else {
                self.release_mac();
                Ok(false)
            }
        }
        #[cfg(not(any(target_os = "linux", target_os = "windows", target_os = "macos")))]
        {
            let _ = (app, enabled);
            Ok(false)
        }
    }
    #[cfg(target_os = "macos")]
    fn release_mac(&mut self) {
        if let Some(mut p) = self.child.take() {
            let _ = p.kill();
            let _ = p.wait();
        }
    }
}
#[cfg(target_os = "macos")]
impl Drop for Screen {
    fn drop(&mut self) {
        self.release_mac()
    }
}
#[tauri::command]
pub async fn rust_keep_screen(app: AppHandle, enabled: bool) -> Result<bool, String> {
    let (tx, rx) = std::sync::mpsc::sync_channel(1);
    let handle = app.clone();
    app.run_on_main_thread(move || {
        let result = handle
            .state::<Mutex<Screen>>()
            .lock()
            .map_err(|_| "Estado de pantalla no disponible".to_string())
            .and_then(|mut s| s.set(&handle, enabled));
        let _ = tx.send(result);
    })
    .map_err(|e| e.to_string())?;
    // Avoid blocking the UI thread waiting for the dispatched GTK/Win32 operation.
    tauri::async_runtime::spawn_blocking(move || {
        rx.recv_timeout(std::time::Duration::from_secs(5))
            .map_err(|e| e.to_string())?
    })
    .await
    .map_err(|e| e.to_string())?
}
pub fn release(app: &AppHandle) {
    if let Some(state) = app.try_state::<Mutex<Screen>>() {
        if let Ok(mut s) = state.lock() {
            let _ = s.set(app, false);
        }
    }
}
