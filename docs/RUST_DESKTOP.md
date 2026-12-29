# Edición de escritorio (Rust + Tauri 2)

> Documento técnico de Maxound 0.5.0. Instalación resumida en [INSTALLATION.md](INSTALLATION.md#2-escritorio-rust--tauri-2).

<p align="center"><img src="img/audio-pipeline.svg" alt="Cadena de audio del motor Rust: archivo, decodificador, decks, mezclador, EQ, ring SPSC y callback CPAL" width="900"></p>

## 1. Diseño

```text
HTML/CSS/JavaScript (www/)
    │ IPC restringido (Tauri 2)
    ├── Catálogo SQLite → archivos elegidos por el usuario (no se copian)
    └── DevicePlayer → hilo propietario del dispositivo
            ├── Symphonia: lectura y decodificación en streaming
            │     └── FFmpeg/ffprobe locales opcionales como alternativa
            ├── maxound-core: 2 decks, cola, RMS, mezcla, tempo, EQ
            ├── FFT para visualización (solo si la vista está abierta)
            └── ring SPSC (4096 frames) → callback CPAL → salida
                                    └── contador e historial por frame
```

| Crate | Ruta | Responsabilidad |
|---|---|---|
| `maxound-core` | `rust/core` | DSP portable sin dependencias: cola, decks, curvas, silencio, WSOLA, EQ, sonoridad (EBU R128). |
| `maxound-native` | `rust/native` | Decodificación, salida CPAL (`device`), catálogo SQLite (`library`), FFmpeg, FFT, historial. Incluye las CLI `maxound-play` y `maxound-render`. |
| `maxound-wasm` | `rust/wasm` | Curvas de fundido compiladas a `www/dsp.wasm` para la edición web. |
| `maxound-desktop` | `src-tauri` | Aplicación Tauri 2: comandos IPC, selector de archivos, pantalla activa. |

### Garantías del callback de audio

El callback de CPAL **no** hace E/S de archivos, **no** bloquea mutex y **no** asigna memoria. El productor usa buffers de 256 *frames* por deck. La precarga y el análisis ocurren en el hilo de trabajo: un disco lento o un archivo dañado pueden provocar cortes, por lo que no se promete latencia cero en todos los casos. El remuestreo actual es lineal; uno de mayor calidad está en la [hoja de ruta](../ROADMAP.md).

### Formatos

Integrados (Symphonia): MP1/MP2/MP3, FLAC, WAV/PCM, AIFF, Ogg Vorbis, AAC/M4A, ALAC. Con FFmpeg local opcional: Opus, WMA, WavPack, APE, TTA, AC3, CAF, WebM y otros (ver [VISUAL_THEMES_SCREEN_AUDIO.md](VISUAL_THEMES_SCREEN_AUDIO.md#4-formatos-de-audio)). Sin DRM ni *streaming*. Para formatos sin duración conocida el solapamiento no puede anticiparse y se usa avance al finalizar.

## 2. Requisitos por sistema

| Sistema | Requisitos |
|---|---|
| **Debian / Ubuntu / ChromeOS (Crostini)** | `build-essential pkg-config libssl-dev libgtk-3-dev libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev libasound2-dev file curl` |
| **macOS** (Apple Silicon o Intel) | Xcode Command Line Tools (`xcode-select --install`) |
| **Windows 10/11** | Visual Studio Build Tools con *Desktop development with C++*, WebView2 y Rust MSVC |

En todos: Node.js 20+ con pnpm y Rust estable. El motor (`rust/`) compila con **Rust 1.89+**; la aplicación Tauri necesita **Rust 1.92 o superior** por las versiones actuales de Tauri, WebKitGTK y wry. Si tu distribución trae un Rust más antiguo, instala la versión estable con [rustup](https://rustup.rs/).

```bash
sudo apt update
sudo apt install build-essential pkg-config libssl-dev libgtk-3-dev \
  libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev libasound2-dev file curl
```

En Chromebook hay que activar el entorno Linux (Crostini), compartir con Linux las carpetas de música y disponer de audio ALSA/PulseAudio en el contenedor. La PWA sigue siendo la alternativa sin Crostini.

Referencia oficial: <https://v2.tauri.app/start/prerequisites/>.

## 3. Compilar

```bash
pnpm desktop:install   # instala @tauri-apps/cli 2 como dependencia de desarrollo
pnpm desktop:dev       # ventana de desarrollo con recarga
pnpm desktop:build     # binario e instaladores
```

Alternativa sin añadir el CLI al proyecto:

```bash
cargo install tauri-cli --version "^2" --locked
cargo tauri dev
cargo tauri build
```

Los artefactos quedan en `src-tauri/target/release/` y `src-tauri/target/release/bundle/` (Linux: `.deb`/`.rpm`/AppImage; macOS: `.app`/`.dmg`; Windows: MSI/NSIS). Los instaladores no están firmados: la firma de código es responsabilidad de quien distribuya. El *workflow* manual [`desktop-build.yml`](../.github/workflows/desktop-build.yml) compila los tres sistemas en GitHub Actions.

## 4. Biblioteca y migración

1. Importa archivos o carpetas con el selector nativo. No se agregan directorios automáticamente.
2. SQLite guarda rutas, metadatos, favoritos, listas, configuración y la sonoridad medida de cada pista en el directorio de datos de la aplicación; no guarda PCM ni copias. No muevas ni borres los originales: si mueves una canción idéntica, vuelve a importarla para reparar la ruta.
3. La huella es SHA-256 del archivo completo; la edición web usa otra huella, por lo que los identificadores no coinciden entre ediciones. Exporta desde la edición de origen antes de cambiar.
4. El contador acumulado se guarda cada 5 s y al salir. En una transición se cuenta una sola muestra temporal; no aumenta en pausa ni con *frames* de *underrun*. Un cierre forzado puede perder los segundos desde el último punto de control.
5. Se guardan la selección y la posición; al abrir, no suena nada sin una acción del usuario.

## 5. Herramientas de línea de comandos

```bash
# Reproducir dos archivos con crossfade de 6 s (p + Enter pausa, r + Enter reinicia contador, q + Enter sale)
cargo run --release -p maxound-native --features device --bin maxound-play -- 6 "a.mp3" "b.mp3"

# Renderizar una mezcla a WAV (rechaza sobrescribir un archivo existente)
cargo run --release -p maxound-native --bin maxound-render -- "mezcla.wav" 3 "a.mp3" "b.mp3"

# Inspeccionar silencios en los extremos
cargo run --release -p maxound-native --example inspect -- "mezcla-larga.mp3"
```

## 6. Pruebas

```bash
cargo test --workspace                                                   # núcleo portable
cargo test --workspace --features maxound-native/device,maxound-native/library
cargo check --manifest-path src-tauri/Cargo.toml                         # interfaz Tauri
pnpm wasm:build                                                          # regenerar www/dsp.wasm
```

La característica `device` requiere `libasound2-dev` en Linux. La comprobación de Tauri requiere además GTK y WebKitGTK. Resultados reales en [VALIDATION.md](VALIDATION.md).

## 7. Límites conocidos

- Falta validar en hardware real el arranque, selector, IPC, carátulas, restauración y salida de audio en Windows, macOS y Linux.
- El motor Rust es solo para escritorio; Android e iOS usan Capacitor y plugins nativos.
- WebAssembly implementa solo las curvas de fundido: en el navegador, WebAudio sigue decodificando y ecualizando.
- No se ha medido la RAM de la WebView ni la batería; el consumo depende de la WebView del sistema, la biblioteca y las carátulas.
