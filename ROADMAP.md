# Hoja de ruta

> Estado al publicar **0.1.0** (24-12-2026). Las prioridades pueden cambiar según los resultados de las pruebas en dispositivos reales y los aportes de la comunidad. Propuestas: [issue → Propuesta de función](https://github.com/vladimiracunadev-create/maxound-music-player-universal/issues/new?template=feature_request.yml).

## 0.1.x — estabilización

- [ ] Validar la ventana Tauri en Windows 11, macOS y Linux (arranque, selector, IPC, carátulas, restauración, salida real).
- [ ] Ejecutar los *smoke tests* de navegador (`tests/smoke_*.py`) en integración continua con Chromium.
- [ ] Publicar paquetes de escritorio sin firmar en *GitHub Releases* desde `desktop-build.yml`.
- [ ] Corregir lo que aparezca en las primeras pruebas de usuarios.

## 0.2.0 — móvil real

- [ ] Compilar Android e iOS y corregir incompatibilidades reales del plugin y del build.
- [ ] **Cola nativa autónoma**: persistencia, repetición/aleatorio, controles y transición sin depender de la WebView.
- [ ] Pruebas con pantalla bloqueada, interrupciones, auriculares, batería y miles de pistas.
- [ ] Limpieza controlada de copias en el sandbox de iOS al retirar canciones.

## 0.3.0 — calidad de audio

- [ ] Remuestreador de mayor calidad (sinc / polifásico) en el motor Rust.
- [ ] Normalización de sonoridad (ReplayGain / EBU R128) opcional.
- [ ] Crossfade nativo de dos decks en Android e iOS.
- [ ] Carátulas embebidas también a través del *fallback* FFmpeg.

## 0.4.0 — biblioteca

- [ ] Metadatos completos para FLAC/Vorbis/MP4 en la edición web; ID3v2.2.
- [ ] Hash completo opcional en web e importación/exportación cruzada entre ediciones.
- [ ] Orden manual de listas, selección de carpetas/volúmenes y caché de carátulas.
- [ ] Importación de historial desde JSON.

## Hacia 1.0.0

- [ ] Todas las ediciones validadas en hardware real.
- [ ] Instaladores firmados para escritorio y builds en tiendas móviles.
- [ ] Mediciones públicas de arranque, RAM y batería.
- [ ] Formatos de datos estables con garantía de compatibilidad.

## Fuera de alcance

- *Streaming*, catálogos en línea o cuentas de usuario.
- Telemetría o analítica de cualquier tipo.
- Edición o recodificación de los archivos originales.
