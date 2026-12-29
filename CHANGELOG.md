# Historial de cambios

Todos los cambios relevantes de Maxound se documentan aquí.

El formato sigue [Keep a Changelog 1.1.0](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).

## [Sin publicar]

## [0.7.0] — 2026-12-29

### Añadido
- **Ecualizador de 7, 10 o 18 bandas**: la curva se conserva al cambiar de bandas y el volumen general baja exactamente lo que sube la curva (pico real), para que nunca sature. Nuevo preajuste «Audífonos».
- **Crossfeed para audífonos** (suave, medio o fuerte; tipo Bauer/bs2b) en la web y en el escritorio. Desactivado por defecto.
- **Temporizador de apagado** (⏾): 15 a 120 minutos, otra cantidad o al terminar la canción, con bajada suave; en Android lo maneja el servicio de reproducción.
- **Escritorio**: teclas multimedia y controles del sistema (SMTC, MPRIS y «Ahora suena»), icono en la bandeja y mini reproductor siempre visible.
- **Escuchar varias carpetas juntas**: en Carpetas, en cualquier nivel, se marcan ☐ las que quieras (o todas) y una barra muestra cuántas carpetas, canciones y duración total, con **▶ Escuchar juntas** (en el orden de la lista) y **⇄ Aleatorio**.
- **Visualización muestra la carpeta y las canciones escuchadas**: carpeta de la canción, qué carpetas suenan, «Canción 5 de 120» y cuántas llevas escuchadas (cuenta tras 30 s o la mitad de la canción). En la vista Avanzada también en los datos en vivo.
- La auditoría de pantallas revisa también selectores, campos y tarjetas de cada sección.
- Enlace a la hoja de ruta en la fila principal del README.

### Corregido
- Guardar la configuración ya no reinicia la skin elegida.
- En el celular, los selectores de Vista, Idioma y Tema de Configuración se salían por la derecha de la pantalla: el texto largo de «Completa · todas las funciones» ensanchaba toda la tarjeta.

### Cambiado
- La hoja de ruta se corre: móvil autónomo pasa a 0.8.0; se suman letras, karaoke y las demás funciones comparadas con otros reproductores.

## [0.6.0] — 2026-12-29

### Añadido
- **Skins**: el reproductor se viste como un aparato, cada uno con **su propia paleta de colores** para toda la app y una cara animada que sigue la canción real:
  - **Hi-Fi 80**: aluminio, pantalla LCD verde y dos vúmetros de aguja (bajos y agudos).
  - **Tocadiscos**: madera; el vinilo gira a 33⅓ rpm solo mientras suena y el brazo avanza del borde al centro con la canción.
  - **Casete**: los carretes giran y la cinta pasa de un carrete al otro según el avance.
  - **Radio de válvulas**: dial que avanza con la canción, luz cálida y ojo mágico que se abre con la fuerza de la música (la señal real).
  - Las agujas y el ojo mágico usan **la misma señal real que Visualización**; si no hay señal (por ejemplo, reproducción nativa de Android) quedan en reposo y la luz «SEÑAL» se apaga, nunca se simula movimiento.
  - **Se cambia con un toque en cualquier momento**, con música o sin ella y sin cortar la canción: botón **◧** en la barra del reproductor (en el teléfono, junto a Sencilla · Completa · Avanzada) y **Configuración → Temas visuales y animaciones → Skins**.
  - **Se adapta a las tres vistas**: en el computador, Sencilla muestra el aparato en grande sobre la lista, Completa lo lleva en la barra del reproductor y Avanzada en ambos sitios; en el teléfono se ve sobre la lista en las tres vistas para que nada se salga de la pantalla. El aparato grande se muestra en las secciones de la biblioteca.
  - **Por defecto no hay skin** («Ninguna»): Maxound se ve igual que en 0.5.0. Funciona en la edición web, el escritorio y Android, con apariencia clara u oscura.
- **Bienvenida ampliada de 5 a 11 pantallas**: suma skins, volumen uniforme, transiciones, velocidad y ejercicio, ecualizador e historial, y privacidad y respaldo. Se muestra una vez a quien ya usaba Maxound, para presentar las novedades.

### Cambiado
- La hoja de ruta se corre una versión: móvil autónomo pasa a 0.7.0, calidad de audio a 0.8.0 y biblioteca a 0.9.0.
- `check.mjs` comprueba también que las imágenes de la documentación, la insignia del README, la portada del sitio y el manual muestren la versión actual.

## [0.5.0] — 2026-12-29

### Añadido
- **Volumen uniforme, activo por defecto**: todas las canciones suenan igual de fuertes sin que se note. Cada una se mide una sola vez según **EBU R128 / ITU-R BS.1770** (la norma que usan Spotify, Apple Music, YouTube y la televisión) y recibe **una ganancia fija**, sin compresor: la dinámica queda intacta. En **Configuración → Escucha y reproducción**:
  - **Por canción** (recomendado), **Por álbum** (respeta las diferencias dentro de un disco) o **Desactivado**.
  - **Nivel de referencia**: −18, −16, −14 (estándar) o −12 LUFS.
  - Las canciones fuertes bajan; las suaves suben como máximo 6 dB y nunca por encima de −1 dBFS de pico, así que no hay distorsión.
  - La medición corre en segundo plano, una canción a la vez (en web y Android, primero las próximas de la cola). Mientras una canción no está medida suena como siempre. El ajuste se aplica desde la canción siguiente.
  - Escritorio: medición y ganancia en el motor Rust, guardadas en SQLite. Web y Android: medición en el navegador, guardada con la canción; en Android, la subida usa `LoudnessEnhancer` del sistema.
  - En la edición web, lee las etiquetas **ReplayGain** de los MP3 (foobar2000, Mp3tag, beets…) y así no necesita medirlos.
- **Duración total de cada carpeta**, en cualquier nivel y al abrirla, en días, horas, minutos y segundos (por ejemplo «2 d 18 h 40 min 00 s»).

### Cambiado
- Los modos de escucha (Ejercicio, Mezcla continua…) no cambian el volumen uniforme: es una preferencia aparte.
- Hoja de ruta: la normalización, prevista para 0.6.0, se adelanta a esta versión; el móvil autónomo pasa a 0.6.0.

## [0.4.1] — 2026-12-28

### Seguridad
- **CVE-2026-119375** (RUSTSEC-2026-0459): el SQLite incluido en la app de escritorio (libsqlite3-sys 0.38, SQLite 3.53) podía devolver memoria sin inicializar al abrir una base de datos manipulada junto a su archivo `-wal`. Riesgo bajo en Maxound (la biblioteca la escribe solo la propia app), pero se corrige con **rusqlite 0.44 / libsqlite3-sys 0.41** (SQLite ≥ 3.54). No afecta a la app web ni al APK.
- Nueva prueba en la integración continua: **`cargo audit`** sobre el motor y la app de escritorio, que falla si aparece una vulnerabilidad conocida.

### Cambiado
- El motor Rust pasa a **Rust 1.89** como versión mínima (antes 1.85) para poder usar las versiones corregidas. sha2 sube a 0.11.3. Dependabot vuelve a proponer todas las versiones.
- Dependencias indirectas actualizadas (cc, syn, thiserror, wasm-bindgen y otras).

## [0.4.0] — 2026-12-28

### Añadido
- **Cada visualización con sus propias opciones**, con un toque y guardadas por estilo. **Modo**: el principal más dos llamativos (barras y LED en espejo o con picos brillantes; espectro en espejo o neón; osciloscopio, cintas, anillos, espiral, rejilla y partículas con neón o estela; espectro circular relleno; árbol fractal en bosque). **Colores**: degradado simple de dos tonos (Del tema, Fuego, Océano, Neón, Atardecer, Aurora, Hielo, Oro, Monocromo y Arcoíris).
- **Transición con un toque**: Normal, Sin pausa y Mezcla de 3, 5, 8 o 12 s, en Visualización y en la vista Avanzada. «Ajustar…» abre la ventana completa (1 a 20 s, curva y recorte de silencios).
- **Barra de controles de la vista Avanzada** en la biblioteca: transición, velocidad (0,9× a 1,5× y BPM), ecualizador, modos de escucha y cola.
- **Nombre del archivo** (por ejemplo `cancion.mp3`) cuando no coincide con el título, en la visualización y en las listas; en la vista Avanzada se muestra siempre.

### Cambiado
- **Las vistas cambian toda la app, no solo la visualización.** **Sencilla** es un reproductor clásico: oculta el contador de ejercicio, la velocidad, los modos, las transiciones, la visualización, el historial y los ajustes técnicos (Configuración muestra solo lo básico). **Completa** es la interfaz de siempre. **Avanzada** pone los controles en pantalla y ya no salta a Visualización al elegirla.
- La fila «Color» de Visualización se llama **Tema** (cambia los colores de toda la app); los colores propios de cada visualización están en **Colores**.

### Corregido
- **Títulos cortados**: el nombre de la canción ya no se corta con «…» en la barra del reproductor, la cola, las listas ni las tarjetas. En Visualización el título aparece también sobre la animación, para leerlo aunque bajes por la pantalla.

## [0.3.1] — 2026-12-25

### Corregido
- **Visualización «sin señal» en el celular.** Las canciones escaneadas suenan con el reproductor de Android, que no entrega las frecuencias del audio, y la pantalla solo decía «Señal no disponible en este motor». Ahora lo explica con palabras claras y ofrece **Activar visualización real** con un toque (usa el motor web; se puede desactivar en Configuración → Visual). En pausa dice «pulsa ▶ para verla».
- **Android: la app no se cerraba.** Al quitar Maxound de Recientes («Cerrar todo»), la música y la notificación seguían activas. Ahora se detiene la reproducción, se quita la notificación y termina el servicio. La notificación también tiene un botón **Cerrar**.

### Cambiado
- rusqlite 0.32 → **0.40** (la más reciente compatible con Rust 1.85, la versión mínima del motor). Dependabot ya no propondrá 0.41 o superior, que exigen Rust 1.88/1.89.

## [0.3.0] — 2026-12-25

Versión construida a partir de las pruebas reales en el celular durante el ejercicio.

### Añadido
- **Carpetas por niveles.** Pestañas Nivel 1, 2, 3…: el nivel 1 es la carpeta principal con todas las canciones y cada nivel siguiente muestra sus subcarpetas. Cada carpeta muestra su nombre completo (sin cortar), su ruta desde la raíz y cuántas canciones y subcarpetas tiene, y se reproduce en orden ▶ o en aleatorio ⇄. Al abrirla, la ruta permite subir de nivel con un toque. Antes del primer escaneo, la pantalla explica cómo empezar.
- **Orden de escucha visible**: «⇄ Aleatorio · ↻ Repetir todo» o «→ En orden · Sin repetir» bajo la canción, en la cola y en Visualización. Al tocarlo se abre una ventana para elegir orden y repetición.
- **Tres vistas** con un toque arriba de la pantalla, también en Configuración → Apariencia: **Sencilla** (reproductor clásico), **Completa** (la interfaz de siempre) y **Avanzada** (visualización grande con controles al lado y datos en vivo).
- **Visualización con un toque**: filas de estilo (11 visualizaciones, más «Según tema» y «Desactivada») y de color (16 temas) que se aplican y guardan al instante. En la vista Avanzada se suman intensidad y fluidez.
- **Bienvenida** de cinco pantallas la primera vez, que se puede volver a ver desde el Manual o Configuración.
- **Página del producto** en GitHub Pages: portada comercial con gráficos SVG, pantallas, descargas directas de la última versión con recomendación según tu sistema, y manual en PDF. La aplicación web pasa a `/app/`.
- **Manual de usuario en PDF** (`docs/Maxound-Manual-de-usuario.pdf`, también en cada release), generado con `scripts/manual-pdf.mjs`.
- `examples/decode_probe.rs`: mide lo que entrega el decodificador para comparar actualizaciones.

### Cambiado
- **Decodificador Symphonia 0.6.1** (antes 0.5.5). Se comparó con una grabación de referencia en WAV, FLAC, OGG, MP3, AIFF y mono: muestras, duración y búsqueda idénticas. Ahora se leen también las etiquetas ID3 de MP3 y AIFF.
- La caché de la PWA se llama `maxound-app-*`. Un *service worker* de retiro limpia la de las versiones anteriores, que vivían en la raíz del sitio.

### Corregido
- La pantalla del celular ya no puede ensancharse hacia los lados con títulos o rutas largas sin espacios.
- Los nombres de carpeta ya no se cortan con puntos suspensivos.
- Symphonia 0.6 dejó de leer las etiquetas `LIST/INFO` de los WAV; Maxound las lee por su cuenta.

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

[Sin publicar]: https://github.com/vladimiracunadev-create/maxound-music-player-universal/compare/v0.5.0...HEAD
[0.6.0]: https://github.com/vladimiracunadev-create/maxound-music-player-universal/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/vladimiracunadev-create/maxound-music-player-universal/compare/v0.4.1...v0.5.0
[0.4.1]: https://github.com/vladimiracunadev-create/maxound-music-player-universal/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/vladimiracunadev-create/maxound-music-player-universal/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/vladimiracunadev-create/maxound-music-player-universal/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/vladimiracunadev-create/maxound-music-player-universal/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/vladimiracunadev-create/maxound-music-player-universal/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/vladimiracunadev-create/maxound-music-player-universal/releases/tag/v0.1.0
