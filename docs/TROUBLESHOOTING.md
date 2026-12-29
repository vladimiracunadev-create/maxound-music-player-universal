# Solución de problemas

> Maxound 0.7.0. Si tu caso no aparece aquí, abre un [issue](https://github.com/vladimiracunadev-create/maxound-music-player-universal/issues/new/choose) con los datos que pide la plantilla.

## Web / PWA

| Síntoma | Causa probable | Solución |
|---|---|---|
| Pantalla en blanco al abrir `index.html` | Abierto como `file://` | Usa `pnpm dev` y <http://localhost:4173>, o la versión publicada. |
| "La biblioteca no inicia" | Otra pestaña de Maxound tiene la base abierta o bloqueada | Cierra las demás pestañas y pulsa **Reintentar inicio**. |
| Biblioteca vacía tras cambiar de puerto o dominio | Cada origen tiene su propio almacenamiento | Vuelve al origen anterior; exporta desde allí si quieres mover el índice. |
| Un archivo no se importa | El navegador no tiene el códec | Prueba en otro navegador o usa la edición de escritorio con FFmpeg. |
| Una pista se queda "cargando" | Archivo grande o dañado, o el navegador no responde | **Cancelar carga** y elige otra pista. |
| No aparece *Instalar* | Falta HTTPS o el navegador no admite PWA | Usa `localhost` o HTTPS; en Firefox de escritorio la instalación no está disponible. |
| La pantalla se apaga igual | El navegador no concede Screen Wake Lock, o la pestaña no está visible | Revisa el estado en **☀**; requiere HTTPS/`localhost` y pestaña visible. |
| No veo cambios tras actualizar | El Service Worker sirve la versión anterior | Recarga la página una vez más o cierra y abre la app. |
| "Almacenamiento lleno" | Cuota del navegador | Retira canciones que no uses o usa la edición de escritorio (no copia audio). |

## Escritorio

| Síntoma | Solución |
|---|---|
| `cargo` falla con *glib-2.0* o *webkit2gtk* | Instala las dependencias de sistema de [INSTALLATION.md](INSTALLATION.md#2-escritorio-rust--tauri-2). |
| `alsa-sys` no compila | `sudo apt install libasound2-dev pkg-config`. |
| `rustc X is not supported by the following packages` | El motor necesita Rust 1.89+ y la app Tauri 1.92+. Instala o actualiza con [rustup](https://rustup.rs/) (`rustup update stable`). |
| No suena en Crostini | Activa el audio de Linux en la configuración de ChromeOS y comprueba `aplay -l`. |
| Opus/WMA no se abren | Instala FFmpeg y ffprobe, asegúrate de que estén en el `PATH` y reinicia Maxound. |
| Una canción movida ya no suena | El escritorio guarda rutas; vuelve a importarla. |
| macOS bloquea la app | Los paquetes no están firmados: ábrela con clic derecho → *Abrir*, o firma tu propio build. |

## Móvil

| Síntoma | Solución |
|---|---|
| *Escanear* no encuentra música (Android) | Concede el permiso de música/audio en Ajustes → Apps → Maxound. |
| No aparece la notificación (Android 13+) | Concede el permiso de notificaciones. |
| La cola se detiene con la pantalla bloqueada | Limitación conocida (la cola depende de JavaScript; la cola nativa está prevista para 0.7.0). Usa el modo Normal a 1×. |
| El EQ no se aplica | En modo Normal nativo el EQ web no se aplica; cambia a un modo de mezcla y vuelve a seleccionar la pista. |
| iOS: la app no ve mi carpeta de música | iOS no permite escaneo global: importa desde Archivos/iCloud. |

## Recoger información para un reporte

1. Edición y versión (sección **Acerca de**).
2. Sistema operativo y navegador con versión.
3. Pasos exactos para reproducirlo.
4. Errores de la consola del navegador (F12 → Consola) o de la terminal.
5. Formato del archivo afectado (no adjuntes música con derechos de autor).
