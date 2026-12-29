# Estado por plataforma

> Maxound 0.7.0. Qué está implementado, qué está verificado y qué falta probar en hardware real.

<p align="center"><img src="img/platforms.svg" alt="Matriz de funciones por edición con su estado de verificación" width="900"></p>

## 1. Ediciones

| Edición | Estado en 0.7.0 | Cómo se obtiene |
|---|---|---|
| **Web / PWA** | Funcional y adaptada al celular. Pruebas automáticas y auditoría de todas las pantallas superadas. | [GitHub Pages](https://vladimiracunadev-create.github.io/maxound-music-player-universal/app/) o `pnpm dev` |
| **Escritorio Rust (Tauri 2)** | Motor con pruebas superadas; la app compila y se empaqueta en Windows, macOS y Linux. Uso real pendiente de validar en cada sistema. | Instaladores en cada [release](https://github.com/vladimiracunadev-create/maxound-music-player-universal/releases/latest) o compilar ([RUST_DESKTOP.md](RUST_DESKTOP.md)) |
| **Android (Capacitor 7)** | APK de depuración compilado en CI para pruebas; pendiente de validar en dispositivos. | APK de prueba en cada [release](https://github.com/vladimiracunadev-create/maxound-music-player-universal/releases/latest) o compilar ([MOBILE_SETUP.md](MOBILE_SETUP.md)) |
| **iOS (Capacitor 7)** | Código fuente del plugin completo. Sin build publicado. | Compilar con Xcode ([MOBILE_SETUP.md](MOBILE_SETUP.md)) |

## 2. Funciones por edición

| Función | Web / PWA | Escritorio | Android | iOS |
|---|---|---|---|---|
| Importar archivos | Selector del navegador (copia en IndexedDB) | Selector nativo (rutas, sin copia) | MediaStore + selector | Archivos / iCloud (copia en sandbox) |
| Importar carpetas | Según navegador | Sí | Escaneo global | No (limitación de iOS) |
| Metadatos | ID3v1/v2 y carátula APIC; otros formatos parciales | Symphonia + ffprobe | MediaStore + extracción bajo demanda | AVFoundation |
| Biblioteca: canciones, álbumes, artistas, carpetas, favoritos, listas | Sí | Sí | Sí | Sí |
| Volumen uniforme (EBU R128) | Sí: medición en el navegador; subir requiere WebAudio | Sí: medición y ganancia en Rust | Sí: medición en la WebView; `MediaPlayer` + `LoudnessEnhancer` | No (pendiente) |
| Ecualizador 7, 10 o 18 bandas y crossfeed | WebAudio | Rust | Vía WebAudio | Vía WebAudio |
| Crossfade / sin pausa | WebAudio | Rust, exacto por *frames* | Vía WebAudio | Vía WebAudio |
| Velocidad con tono | Navegador | WSOLA Rust | Vía WebAudio | Vía WebAudio |
| Contador de ejercicio e historial | Estimación por eventos | Por *frames* de salida | Estimación por eventos | Estimación por eventos |
| Visualizaciones con señal real | AnalyserNode | FFT Rust | Opcional vía WebAudio | Opcional vía WebAudio |
| Skins (Hi-Fi 80, Tocadiscos, Casete, Radio de válvulas) | Sí; agujas con AnalyserNode | Sí; agujas con FFT Rust | Sí (misma interfaz); agujas en reposo salvo con visualización real vía WebAudio | Sí (misma interfaz, sin build) |
| Pantalla activa | Screen Wake Lock | Windows / macOS / Linux nativos | `FLAG_KEEP_SCREEN_ON` | `isIdleTimerDisabled` |
| Controles del sistema y teclas multimedia | Media Session | SMTC (Windows), MPRIS (Linux), Ahora suena (macOS) | MediaSession + notificación | Remote Command Center |
| Temporizador de apagado | Sí | Sí | Sí; la parada por minutos la hace el servicio (pantalla apagada) | Sí, con la app activa |
| Bandeja y mini reproductor siempre visible | No | Sí | No | No |
| Escuchar varias carpetas juntas | Sí | Sí | Sí | Sí |
| Sin conexión | Service Worker | Siempre | Siempre | Siempre |
| Botón Atrás | Cierra la ventana abierta | Escape | Ventana → sección → segundo plano | Gesto del navegador |
| Icono | SVG, PNG y *maskable* | ICO / ICNS / PNG | Adaptativo, redondo y monocromo | Icono táctil de Apple |
| Formatos ampliados (FFmpeg) | No | Opcional | No | No |

"Vía WebAudio": la app móvil usa el motor web dentro de la WebView para esa función; el modo Normal a 1× sigue usando el reproductor nativo.

## 3. Verificación

| Área | Verificado en 0.7.0 | Pendiente |
|---|---|---|
| Lógica web (biblioteca, mezcla, sesión, historial, perfiles, temas, skins, recuperación, sonoridad, carpetas, ecualizador, crossfeed, temporizador) | Pruebas Node; recorrido de capturas con auditoría en celular, tableta y escritorio; temporizador, 18 bandas, crossfeed y selección de carpetas probados en Chrome | Prueba auditiva en navegadores reales |
| Motor Rust (mezcla, tempo, silencio, FFT, catálogo, historial, sonoridad EBU R128, ecualizador 7/10/18, crossfeed) | Pruebas Cargo con WAV real | Altavoces reales, latencia |
| Ventana Tauri | Compila y se empaqueta en los 3 sistemas, con teclas multimedia, bandeja y mini reproductor | Arranque y uso en Windows, macOS y Linux; teclas multimedia, bandeja y mini reproductor en cada escritorio |
| Android / iOS | Android: APK de depuración compilado en CI. iOS: revisión estática del código | Uso en dispositivos, pantalla bloqueada, interrupciones, batería; build de iOS |

Resultados exactos y comandos en [VALIDATION.md](VALIDATION.md).

## 4. Requisitos mínimos orientativos

| Plataforma | Requisito |
|---|---|
| Navegador | Chrome/Edge 100+, Firefox 115+, Safari 16.4+ (módulos ES, IndexedDB, WebAudio). Instalación PWA y pantalla activa según navegador. |
| Windows | 10 u 11 con WebView2 |
| macOS | 11 Big Sur o superior |
| Linux | WebKitGTK 4.1, ALSA o PulseAudio/PipeWire |
| ChromeOS | PWA desde Chrome, o edición Linux en Crostini |
| Android | Android 6.0+ (API 23, mínimo de Capacitor 7); objetivo de pruebas: Android 14 |
| iOS | iOS 14+ |

Son requisitos orientativos derivados de las APIs usadas, no certificaciones.

## 5. Prioridades siguientes

Ver [ROADMAP.md](../ROADMAP.md).
