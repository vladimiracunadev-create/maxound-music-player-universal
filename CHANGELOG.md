# Historial de cambios

Todos los cambios relevantes de Maxound se documentan aquí.

El formato sigue [Keep a Changelog 1.1.0](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).

## [Sin publicar]

## [0.1.0] — 2026-12-24

Primera versión pública.

### Añadido

**Biblioteca y reproducción**
- Importación múltiple de archivos y carpetas; almacenamiento local en IndexedDB (web), SQLite con rutas (escritorio), MediaStore (Android) y sandbox (iOS).
- Metadatos ID3v1/ID3v2.3/2.4 con carátula APIC, duración, pista, disco, género y año; edición del índice sin tocar el archivo.
- Vistas de canciones, álbumes, artistas, carpetas, favoritos y listas; búsqueda sin tildes; orden configurable.
- Cola persistente, aleatorio por canción o por álbum, repetición y restauración de la selección.
- Detección de duplicados por huella SHA-256 (parcial en web, completa en escritorio).
- Ecualizador de siete bandas con *presets* y preamplificación contra saturación.
- Controles del sistema mediante Media Session, MediaSession (Android) y Remote Command Center (iOS).
- Exportación e importación JSON del índice y las listas.

**Mezcla y tempo**
- Modos Normal, Sin pausa y Crossfade de 1–20 s con curvas lineal y suave de ganancias complementarias.
- Recorte opcional de silencios en los extremos, con umbral dBFS y duración mínima configurables.
- Velocidad de 0,5× a 2× con conservación de tono (WSOLA en Rust, nativa en navegador) y BPM manual con BPM objetivo.
- Cinco modos de escucha (Simple, Ejercicio, Ejercicio veloz, Relajación, Mezcla continua) y hasta 100 modos personalizados.

**Ejercicio, historial y ajustes**
- Contador de ejercicio acumulado e independiente de la canción, con pausa, reinicio sin cortar la música y persistencia.
- Historial de escucha por visita con tiempo realmente escuchado, búsqueda, paginación, exportación JSON y borrado con confirmación.
- Configuración centralizada; interfaz y manual integrados en español e inglés; paleta clara, oscura o del sistema.

**Visual y pantalla**
- 16 temas visuales y 11 visualizaciones que reaccionan a la señal real (FFT en Rust, AnalyserNode en web), con intensidad, 12/20/30 fps y animación reducida.
- Vista de visualización con contador grande y pantalla completa.
- Pantalla activa con tres políticas, usando Screen Wake Lock, `FLAG_KEEP_SCREEN_ON`, `isIdleTimerDisabled`, `SetThreadExecutionState`, `caffeinate` e inhibición GTK.

**Motor y plataformas**
- Motor Rust de escritorio: Symphonia en *streaming*, dos decks, mezcla exacta por *frames*, ring SPSC y salida CPAL sin E/S ni bloqueos en el callback.
- Formatos MP1/MP2/MP3, FLAC, WAV, AIFF, AAC, ALAC y Vorbis integrados; Opus, WMA, WavPack, APE, AC3 y más con FFmpeg local opcional.
- Aplicación de escritorio Tauri 2 con IPC restringido y CSP.
- PWA instalable y *offline*, con curvas de fundido compiladas de Rust a WebAssembly.
- Plugins Capacitor 7 para Android (Java) e iOS (Swift).
- Herramientas `maxound-play` y `maxound-render` y ejemplo `inspect`.

**Calidad y proyecto**
- Tiempos límite, cancelación y protección contra resultados tardíos en almacenamiento, carga, precarga, mezcla, visualización y pantalla activa.
- Pruebas Node y Cargo; *smoke tests* de navegador con Playwright.
- Integración continua, publicación automática de la PWA en GitHub Pages, instaladores de escritorio para Windows, macOS (universal) y Linux, y APK de prueba para Android, adjuntos automáticamente a cada release.
- Comprobación automática de que la versión coincide en todos los manifiestos (`pnpm check`).
- Documentación completa: manual, instalación, arquitectura, motor, mezcla, tempo, historial, temas, móvil, validación, auditoría, preguntas frecuentes, solución de problemas, seguridad, privacidad, contribución y hoja de ruta.

### Seguridad
- Content-Security-Policy en la PWA y en Tauri; metadatos de audio tratados siempre como texto.
- FFmpeg invocado sin *shell*, con protocolos limitados a archivos locales y *pipes*.
- Servidor de desarrollo limitado a `127.0.0.1`, solo `GET`/`HEAD` y sin rutas fuera de `www/`.

### Limitaciones conocidas
- Los instaladores de escritorio y el APK de Android no están firmados y aún no se han validado en hardware real; iOS se distribuye solo como código fuente.
- En móvil, la cola vive en JavaScript: el avance con la WebView suspendida no está garantizado.
- Ver [docs/PLATFORM_SUPPORT.md](docs/PLATFORM_SUPPORT.md) y [docs/VALIDATION.md](docs/VALIDATION.md).

[Sin publicar]: https://github.com/vladimiracunadev-create/maxound-music-player-universal/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/vladimiracunadev-create/maxound-music-player-universal/releases/tag/v0.1.0
