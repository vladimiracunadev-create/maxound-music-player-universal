# Historial de cambios

Todos los cambios relevantes de Maxound se documentan aquí.

El formato sigue [Keep a Changelog 1.1.0](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).

## [Sin publicar]

## [0.2.0] — 2026-12-24

Versión centrada en el uso real en el celular, la identidad visual y la calidad de cada pantalla.

### Añadido
- **Icono comercial** de Maxound: una «M» formada por barras de ecualizador. Disponible para la web/PWA (incluida la variante *maskable*), Apple, Windows (`.ico`), macOS (`.icns`) y Linux. En Android hay icono adaptativo, redondo y monocromo (iconos temáticos de Android 13+), además de una pantalla de inicio con la marca. Las fuentes están en `assets/brand/`.
- **Botón Atrás de Android**: cierra primero la ventana o la cola abierta, luego vuelve a la sección anterior y, en la pantalla principal, deja la app en segundo plano sin detener la música. En el navegador y la PWA, el gesto Atrás cierra la ventana abierta en vez de salir.
- Las ventanas se cierran también **tocando fuera** de ellas.
- **Capturas de todas las pantallas y ventanas** (31 en celular, incluida la vista horizontal; 30 en escritorio y una en tableta) en el [manual de usuario](docs/USER_GUIDE.md), generadas con `scripts/screenshots.mjs`. El script audita además cada pantalla: desbordes, controles fuera de pantalla, textos cortados y ventanas que no caben.
- Favoritos vacío explica cómo marcar canciones en lugar de ofrecer «Importar música».
- La ventana «Añadir canciones» muestra el artista de cada pista y un contador de añadidas.

### Cambiado
- **Diseño móvil rehecho**: la barra del reproductor mide lo que su contenido necesita, en lugar de una altura fija. Con letra grande del sistema ya no se cortan el tiempo ni la barra de posición y no quedan elementos superpuestos. Controles de al menos 44 px, cuatro filas claras y navegación superior con más margen.
- La app respeta la barra de estado, la muesca y la barra de gestos (Android 15 dibuja las apps de borde a borde) y el teclado ya no tapa los campos.
- En el celular, las ventanas aparecen como paneles inferiores con el botón cerrar siempre visible.
- Los botones secundarios de las ventanas tienen borde y fondo propios, para distinguirlos del texto.
- Teléfono en horizontal: el contador y los accesos rápidos comparten fila y la biblioteca gana espacio.
- La sección activa de la barra de navegación del celular se desplaza sola para quedar a la vista.
- Dependencias: cpal 0.18, rtrb 0.4, sha2 0.11 y base64 0.23; acciones de GitHub checkout 7, setup-node 7, setup-java 6 y upload-artifact 7.

### Corregido
- Plurales: «1 canción», «1 carpeta», «1 álbum», «1 artista» y «1 lista» (antes «1 canciones»).
- «Añadir canciones» descartaba los toques rápidos mientras guardaba el anterior; ahora se encolan y todos se guardan en orden.
- La cola en el celular ocupa todo el ancho, por debajo de la barra de estado.
- Los corazones de favorito informan su estado a los lectores de pantalla (`aria-pressed`).

### Pendiente
- Migración a Symphonia 0.6 (nueva API de decodificación), planificada en la [hoja de ruta](ROADMAP.md). Dependabot no propondrá esa actualización hasta entonces.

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

[Sin publicar]: https://github.com/vladimiracunadev-create/maxound-music-player-universal/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/vladimiracunadev-create/maxound-music-player-universal/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/vladimiracunadev-create/maxound-music-player-universal/releases/tag/v0.1.0
