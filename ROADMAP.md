# Hoja de ruta

> Estado al publicar **0.7.0** (29-12-2026). Las prioridades pueden cambiar según los resultados de las pruebas en dispositivos reales y los aportes de la comunidad. Propuestas: [issue → Propuesta de función](https://github.com/vladimiracunadev-create/maxound-music-player-universal/issues/new?template=feature_request.yml).

## Hecho en 0.7.0

- [x] **Ecualizador de 7, 10 o 18 bandas**: la curva se conserva al cambiar de bandas y el volumen general baja exactamente lo que sube la curva, para que nunca sature.
- [x] **Crossfeed para audífonos** (suave, medio o fuerte; tipo Bauer/bs2b) en la web y en el escritorio.
- [x] **Temporizador de apagado**: 15 a 120 minutos o los que elijas, o al terminar la canción, con bajada suave; en Android lo maneja el servicio de reproducción (funciona con la pantalla apagada).
- [x] **Escritorio**: teclas multimedia y controles del sistema (SMTC de Windows, MPRIS de Linux y «Ahora suena» de macOS), icono en la bandeja y mini reproductor siempre visible.
- [x] Escuchar varias carpetas del mismo nivel juntas.
- [x] Visualización con la carpeta, la posición en la cola y las canciones escuchadas.
- [x] Guardar la configuración ya no reinicia la skin elegida; los selectores de Configuración ya no se salen en el celular.

## Hecho en 0.6.0

- [x] **Skins** (Hi-Fi 80, Tocadiscos, Casete y Radio de válvulas), cada una con su paleta y una cara animada con la canción real; se cambian con un toque en cualquier momento y se adaptan a las tres vistas. Por defecto, «Ninguna».
- [x] Bienvenida de 11 pantallas.

## Hecho en 0.5.0

- [x] **Volumen uniforme** activo por defecto (EBU R128 / ITU-R BS.1770): por canción, por álbum o desactivado, con nivel de referencia configurable, protección de picos y lectura de ReplayGain en MP3 (edición web). Adelantado desde 0.6.0.
- [x] Duración total de cada carpeta, en cualquier nivel (días, horas, minutos y segundos).

## Hecho en 0.4.1

- [x] Corregida CVE-2026-119375 en el SQLite incluido (rusqlite 0.44).
- [x] Auditoría de vulnerabilidades (`cargo audit`) en cada *push*.

## Hecho en 0.4.0

- [x] Las vistas Sencilla, Completa y Avanzada cambian la complejidad de toda la app.
- [x] Cada visualización con modos propios (principal y llamativos) y colores en degradado.
- [x] Transición entre canciones con un toque.
- [x] Títulos completos en toda la app y nombre del archivo cuando aporta información.

## Hecho en 0.3.1

- [x] La visualización explica por qué no se mueve en el celular y se activa con un toque.
- [x] Cerrar Maxound desde Recientes detiene la música y quita la notificación.
- [x] rusqlite 0.40.

## Hecho en 0.3.0

- [x] **Migración a Symphonia 0.6**, comparada con una grabación de referencia (muestras y búsqueda idénticas).
- [x] Carpetas por niveles, orden de escucha visible, tres vistas, visualización de un toque y bienvenida.
- [x] Página del producto con descargas y manual en PDF.

## Hecho en 0.2.0

- [x] Instaladores de escritorio sin firmar y APK de prueba de Android adjuntos automáticamente a cada release.
- [x] Compilación real de Android en integración continua (corrigió un `import` faltante).
- [x] Interfaz móvil adaptable, botón Atrás, márgenes del sistema e icono comercial.
- [x] Capturas y auditoría automática de todas las pantallas.

## 0.7.x — estabilización

- [ ] Validar la ventana Tauri en Windows 11, macOS y Linux (arranque, selector, IPC, carátulas, restauración y salida).
- [ ] Validar el APK en varios teléfonos: pantalla bloqueada, interrupciones, auriculares y batería.
- [ ] Ejecutar la auditoría de pantallas (`scripts/screenshots.mjs`) y los *smoke tests* en integración continua.
- [ ] Corregir lo que aparezca en las primeras pruebas de usuarios.
- [ ] Validar las teclas multimedia, la bandeja y el mini reproductor en cada escritorio (GNOME, KDE, Windows 11 y macOS).
- [ ] Nuevas skins según los comentarios (por ejemplo walkman, consola de DJ o reproductor de CD).

## 0.8.0 — móvil autónomo

- [ ] Volumen uniforme en iOS.
- [ ] **Cola nativa autónoma**: persistencia, repetición, aleatorio, controles y transición sin depender de la WebView.
- [ ] Compilar iOS y corregir incompatibilidades reales del plugin y del build.
- [ ] Limpieza controlada de copias en el sandbox de iOS al retirar canciones.

## 0.9.0 — calidad de audio

- [ ] Remuestreador de mayor calidad (sinc / polifásico) en el motor Rust.
- [ ] Sonoridad con *true peak* (sobremuestreo ×4) y lectura de ReplayGain en FLAC, Ogg y MP4.
- [ ] Crossfade nativo de dos decks en Android e iOS.
- [ ] Carátulas embebidas también a través del *fallback* FFmpeg.
- [ ] Ecualizador paramétrico (frecuencia, ganancia y ancho por banda) y preajustes propios.
- [ ] Salida bit a bit (WASAPI exclusivo en Windows) para audiófilos.

## 0.10.0 — biblioteca

- [ ] Metadatos completos para FLAC/Vorbis/MP4 en la edición web; ID3v2.2.
- [ ] Hash completo opcional en web e importación/exportación cruzada entre ediciones.
- [ ] Orden manual de listas, selección de carpetas/volúmenes y caché de carátulas.
- [ ] Importación de historial desde JSON.
- [ ] Arrastrar para ordenar la cola y las listas, y «reproducir a continuación».
- [ ] Listas inteligentes desde el historial (más escuchadas, recién agregadas, nunca escuchadas).
- [ ] Repetir un tramo A–B y recordar la posición (audiolibros y práctica).
- [ ] Vigilar carpetas en el escritorio (toma sola la música nueva) y hojas CUE.

## Más adelante — letras, karaoke y conexión opcional

- [ ] **Letras sincronizadas**: archivos `.lrc` junto a la canción y letras dentro de las etiquetas, con una pantalla de letra grande.
- [ ] **Karaoke básico** en todas las plataformas: quitar la voz cancelando el centro del estéreo.
- [ ] **Karaoke profesional en el escritorio**: separar voz, batería, bajo e instrumentos con un modelo tipo Demucs (procesado una vez por canción), deslizador de voz y cambio de tono.
- [ ] Búsqueda de letras en internet (LRCLIB) y registro de escuchas en Last.fm o ListenBrainz, solo si el usuario los activa.
- [ ] Escribir etiquetas en el archivo, solo como opción explícita (hoy los originales nunca se modifican).
- [ ] Enviar a la tele o a parlantes (Chromecast, DLNA, AirPlay).

## Hacia 1.0.0

- [ ] Todas las ediciones validadas en hardware real.
- [ ] Instaladores firmados para escritorio y builds en tiendas móviles.
- [ ] Mediciones públicas de arranque, RAM y batería.
- [ ] Formatos de datos estables con garantía de compatibilidad.

## Fuera de alcance

- *Streaming*, catálogos en línea o cuentas de usuario.
- Telemetría o analítica de cualquier tipo.
- Edición o recodificación de los archivos originales.
