# Arquitectura

> Maxound 0.7.0. Vista general de cómo se organiza el código y por qué.

<p align="center"><img src="img/architecture.svg" alt="Una interfaz común en www/ y cuatro ediciones: Web/PWA, escritorio Tauri con Rust, Android e iOS" width="900"></p>

## 1. Principios

1. **Local primero.** Ningún dato sale del equipo: no hay cuentas, servidores, analítica ni telemetría.
2. **Una sola interfaz.** El mismo HTML/CSS/JavaScript (`www/`) se ejecuta en navegador, escritorio y móvil. Cada edición inyecta su motor y su almacenamiento.
3. **Sin dependencias web.** Módulos ES nativos, sin *bundler* ni paquetes npm en tiempo de ejecución: arranca en equipos modestos y no depende de la red.
4. **El original es sagrado.** Ningún flujo modifica, recodifica ni borra los archivos de música del usuario.
5. **Honestidad técnica.** La interfaz informa del estado real (por ejemplo, "pantalla activa no disponible") en lugar de simular capacidades.

## 2. Mapa del repositorio

```text
www/                 Interfaz común (PWA): HTML, CSS y módulos ES
  app.js             Controlador: vistas, cola, eventos, diálogos
  engine.js          Motor WebAudio de dos decks, EQ, velocidad, analizador
  db.js              IndexedDB con tiempos límite y reintentos
  library.js         Agrupación, orden, búsqueda sin tildes, shuffle por álbum
  metadata.js        ID3v1/v2, carátulas, huella rápida
  mixing.js          Ajustes de transición y detección de silencios
  loudness.js        Volumen uniforme (EBU R128, ReplayGain)
  audio-formats.js   Extensiones de audio admitidas
  session.js         Contador de ejercicio acumulado
  history.js         Historial de escucha por visita
  profiles.js        Velocidad, BPM y modos de escucha
  themes.js · visualizer.js · visual-view.js   Temas y visualizaciones
  devices.js         Skins: caras SVG animadas con el avance y la señal
  screen-awake.js    Política de pantalla activa
  i18n.js · sections.js · preferences.js       Idiomas, secciones y ajustes
  rust-bridge.js     Puente IPC hacia Tauri
  native.js          Puente hacia los plugins Capacitor
  wasm-dsp.js · dsp.wasm                       Curvas Rust compiladas a WASM
  sw.js · manifest.json                        PWA offline e instalable
rust/core            maxound-core: DSP portable (cola, decks, curvas, silencio, WSOLA, EQ, sonoridad)
rust/native          maxound-native: Symphonia, CPAL, SQLite, FFmpeg, FFT, historial, CLI
rust/wasm            maxound-wasm: curvas para el navegador
src-tauri/           Aplicación de escritorio Tauri 2 (IPC, selector, pantalla activa)
native/android       Plugin Capacitor en Java (MediaStore, MediaPlayer, servicios)
native/ios           Plugin Capacitor en Swift (DocumentPicker, AVAudioPlayer)
scripts/             Servidor local, verificación, integración nativa, copia de WASM
tests/               Pruebas Node (*.test.mjs) y smoke de navegador (smoke_*.py)
docs/                Documentación técnica y de usuario
```

## 3. Flujo de la edición web

```mermaid
flowchart LR
  UI[Interfaz www/] --> C[Controlador app.js]
  C --> Q[Cola y biblioteca]
  C --> DB[(IndexedDB)]
  DB --> T[Pistas · blobs · carátulas · listas · ajustes · historial]
  C --> E[Engine WebAudio]
  E --> D1[Deck A] & D2[Deck B]
  D1 & D2 --> BUS[Bus: EQ · preamp · volumen]
  BUS --> OUT((Salida))
  BUS -.-> AN[AnalyserNode → visualización]
  E --> W[Curvas WASM]
  C --> S[SessionClock · ListeningHistory]
```

## 4. Flujo de las ediciones nativas

```mermaid
flowchart LR
  UI[Interfaz www/] -->|IPC Tauri| R[DevicePlayer Rust]
  R --> SQ[(SQLite)]
  R --> CPAL((CPAL))
  UI -->|Capacitor| P[Plugin nativo]
  P --> A[Android: MediaStore · MediaPlayer · MediaSession · ScanService]
  P --> I[iOS: DocumentPicker · AVAudioPlayer · RemoteCommandCenter]
```

`www/rust-bridge.js` detecta Tauri (`window.__TAURI__`) y `www/native.js` detecta Capacitor; si no hay ninguno, se usa el motor WebAudio. La sección *Acerca de* muestra la edición y el motor activos.

## 5. Decisiones de diseño

| Decisión | Motivo | Contrapartida |
|---|---|---|
| JavaScript nativo modular sin dependencias | Arranque rápido, sin red, mantenible | Sin tipado estático; se compensa con `node --check` y pruebas |
| Blobs de audio y carátulas separados de los metadatos | Carga bajo demanda; como máximo 4 carátulas en paralelo y 100 URL activas | Más almacenes en IndexedDB |
| Huella web rápida: tamaño + primeros y últimos 64 KiB (SHA-256) | Detectar duplicados sin leer archivos enteros | Puede colisionar si solo cambia la parte central; no es una verificación criptográfica completa |
| Huella de escritorio: SHA-256 del archivo completo | El escritorio lee del disco local | Importar es más lento en archivos grandes |
| Escaneo delta en Android | Reutilizar entradas cuyo tamaño y fecha no cambiaron | Los borrados se detectan al completar una consulta válida |
| Service Worker cachea solo el *shell* | El audio vive en IndexedDB, no en la caché HTTP | La biblioteca depende del origen (protocolo, host, puerto) |
| Rust para el audio de escritorio | Tiempo real sin temporizadores JavaScript; mezcla exacta por *frames* | Requiere compilar por sistema |
| WSOLA propio en Rust | Tempo con tono conservado y memoria acotada | Puede introducir artefactos en los extremos |

## 6. Contador de ejercicio

`www/session.js` guarda milisegundos acumulados y un punto de inicio monotónico: no suma posiciones de pista ni depende de un temporizador por segundo. El motor emite *playing*, *pause*, *ended*, *waiting* y *seeking*; el controlador detiene y reanuda el reloj sin reiniciarlo al cambiar de pista, y los reportes repetidos son idempotentes. *Reiniciar* es la única acción ordinaria que lo pone a cero. Hay puntos de control en `localStorage` cada 5 s durante la reproducción y al ocultar o cerrar la página; si el almacenamiento está bloqueado, sigue funcionando en memoria.

En escritorio, el contador cuenta *frames* entregados por CPAL: no suma los dos decks durante un crossfade, ni el tiempo en pausa, ni el relleno de *underrun*.

## 7. Robustez

- Todas las operaciones asíncronas que pueden quedarse colgadas (IndexedDB, carga de audio, precarga, permisos de pantalla, señal visual) tienen **tiempo límite** (`www/async-control.js`).
- Las cargas usan **generaciones** y `AbortController`: un resultado tardío nunca reemplaza una pista más reciente.
- En Rust, los comandos al hilo de audio usan `try_send` y el *fallback* de FFmpeg tiene lector en hilo propio, canal acotado y terminación del proceso hijo.

Detalle en [STABILITY_AUDIT.md](STABILITY_AUDIT.md).

## 8. Documentos relacionados

- [RUST_DESKTOP.md](RUST_DESKTOP.md) — motor Rust y Tauri.
- [MIXING.md](MIXING.md) — transiciones y silencios.
- [TEMPO_AND_MODES.md](TEMPO_AND_MODES.md) — velocidad, BPM y modos.
- [HISTORY_AND_SETTINGS.md](HISTORY_AND_SETTINGS.md) — almacenamiento, historial y preferencias.
- [VISUAL_THEMES_SCREEN_AUDIO.md](VISUAL_THEMES_SCREEN_AUDIO.md) — temas, visualización, pantalla y formatos.
- [MOBILE_SETUP.md](MOBILE_SETUP.md) — Android e iOS.
