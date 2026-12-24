# Validación · 0.1.0

> Resultados reales obtenidos el 24 de diciembre de 2026 para la versión 0.1.0. Lo que no se ejecutó se indica como pendiente; ningún resultado se da por bueno sin haberlo corrido.

## 1. Entorno local

ChromeOS con Linux (Crostini), Debian 13, Node.js 20.19, Rust/Cargo 1.85.1 del sistema, ALSA (`libasound2-dev`), Chromium del panel de navegador de Claude.

## 2. Resultados

| Comprobación | Comando | Resultado |
|---|---|---|
| Sintaxis JS/JSON, precarga *offline*, referencias locales y versión única | `pnpm check` | ✅ OK (versión 0.1.0 en los 10 manifiestos) |
| Pruebas Node | `pnpm test` | ✅ **62/62** |
| Pruebas del motor Rust (`device` + `library`) | `pnpm rust:test` | ✅ **29/29** (12 núcleo · 13 nativas · 3 catálogo con WAV real · 1 formatos) |
| Advertencias del compilador Rust | `cargo build --workspace --all-targets --features …` | ✅ 0 advertencias |
| Paquete `.deb` de la release en ChromeOS (Debian 13) | Binario extraído del `.deb` | ✅ Requiere glibc 2.34 (el sistema tiene 2.41), sin bibliotecas faltantes; la aplicación arranca, inicializa su catálogo SQLite y se mantiene estable 12 s sin errores |
| APK Android | `android-build.yml` | ✅ Compila (la primera compilación detectó un `import` faltante en `ScanService.java`, ya corregido); pendiente de probar en teléfono |
| Interfaz web en navegador real | `pnpm dev` + Chromium | ✅ Importación de 6 archivos WAV, reproducción, avance automático de cola, contador de ejercicio, cambio de tema y visualización con señal real (WebAudio · FFT); consola sin errores |
| CSP de la PWA | Chromium | ✅ Bloquea *scripts* en línea e imágenes externas; el módulo WebAssembly carga |
| Service Worker | Chromium | ✅ Se activa y precarga el *shell* completo |
| Compilación y empaquetado de la app Tauri | `desktop-build.yml` (Rust estable) | ✅ **Ubuntu, macOS y Windows**: compila y genera instaladores. La primera ejecución detectó un icono no RGBA, ya corregido. Localmente no es posible (Tauri 2.13 exige Rust 1.92; el sistema tiene 1.85) |
| Módulo WebAssembly | `pnpm wasm:build` | ⏭️ Rust de Debian sin objetivo `wasm32`; `verify.yml` lo compila y `pages.yml` lo regenera antes de publicar, así la PWA publicada incluye el ajuste de NaN de `dsp.rs`. El `www/dsp.wasm` del repositorio se regenera con `pnpm wasm:build` |
| Prueba de formatos con FFmpeg | `extended_audio` | ⏭️ FFmpeg no instalado: la prueba se omite a sí misma |
| *Smoke tests* Playwright (`tests/smoke_*.py`) | Python + Chromium | ⏭️ Playwright no instalado; la verificación de navegador se hizo de forma interactiva (fila anterior) |

### Cobertura de las pruebas Node

Biblioteca (agrupación, orden disco/pista, búsqueda sin tildes, shuffle por álbum, repetición, cola, ID3, huella) · contador de sesión (pausa, saltos, reinicio, restauración, almacenamiento inválido) · mezcla (curvas, silencio, límites de análisis, dos decks simulados, precarga anulada) · historial y preferencias (migración, paginación, borrado serializado) · velocidad, BPM y perfiles · temas, pantalla activa y formatos · recuperación (IndexedDB bloqueada, carga cancelada, resultados tardíos, permisos sin respuesta) · puente Rust simulado · *shell* PWA (precarga completa, traducciones, CSP, servidor de desarrollo).

### Cobertura de las pruebas Rust

Curvas y ganancias (incluido NaN), WSOLA y varispeed con tonos sintéticos, recorte de silencio con guardia de 60 ms, mezcla por *frames*, FFT, historial por visita con poda acotada, cabeceras WAV malformadas sin *panic*, catálogo SQLite con WAV real (importación, duplicados, reapertura, edición, favoritos, listas, ruta movida, rutas no UTF-8).

## 3. Integración continua

| Workflow | Qué verifica | Cuándo |
|---|---|---|
| [`verify.yml`](../.github/workflows/verify.yml) | Pruebas Rust, compilación WASM, `pnpm check`, pruebas Node | Cada *push* y PR |
| [`pages.yml`](../.github/workflows/pages.yml) | Publica `www/` en GitHub Pages | *Push* a `main` con cambios en `www/` |
| [`desktop-build.yml`](../.github/workflows/desktop-build.yml) | `cargo tauri build --locked` en Ubuntu, macOS (universal) y Windows; adjunta instaladores a la release | Al publicar una release o a mano |
| [`android-build.yml`](../.github/workflows/android-build.yml) | Proyecto Capacitor, integración del plugin (dos pasadas) y APK de depuración; lo adjunta a la release | Al publicar una release o a mano |

El estado actual aparece en las insignias del [README](../README.md) y en la pestaña *Actions*.

## 4. Pendiente de validar en hardware real

- Ventana Tauri en Windows 11, macOS y Linux: arranque, selector, IPC, carátulas, restauración, salida de audio y pantalla activa nativa.
- Android e iOS: compilación, permisos, pantalla bloqueada, interrupciones, auriculares, notificación, batería y bibliotecas grandes.
- Prueba auditiva del crossfade y del tempo en altavoces reales; latencia.
- Consumo de memoria y batería.

## 5. Cómo repetir

```bash
pnpm check
pnpm test
pnpm rust:test
cargo check --manifest-path src-tauri/Cargo.toml   # requiere Rust 1.92+ y dependencias GTK/WebKitGTK
```

Para el navegador: `pnpm dev`, abrir <http://localhost:4173>, importar dos archivos y comprobar reproducción, crossfade, contador e historial; o instalar Playwright para Python y Chromium y ejecutar `tests/smoke_*.py` (cada archivo indica sus variables de entorno).
