# Validación · 0.7.0

> Resultados reales obtenidos entre el 24 y el 29 de diciembre de 2026 para las versiones 0.1.0 a 0.7.0. Lo que no se ejecutó se indica como pendiente; ningún resultado se da por bueno sin haberlo corrido.

## 0. Novedades verificadas en 0.7.0

| Comprobación | Cómo | Resultado |
|---|---|---|
| Ecualizador 7/10/18: bandas iguales en web y Rust | La prueba lee `dsp.rs` y compara con `eq.js` | ✅ Node |
| Ecualizador: nunca satura | Pico real de la curva (Node) y seno a escala completa con todas las bandas en +12 dB (Rust) ≤ escala completa | ✅ Node y Cargo |
| Ecualizador: cambiar de bandas conserva la curva | Interpolación logarítmica 7 → 18 y 10 → 7 | ✅ Node |
| Ecualizador de 18 bandas en Chrome | Cambiar a 18 bandas y Rock, recargar: se conserva; reproduce sin errores | ✅ |
| Crossfeed | Rust: desactivado es exacto, mono conserva su nivel, un bajo a la izquierda llega a la derecha. Chrome: suena con crossfeed Medio sin errores | ✅ Cargo y Chrome |
| Temporizador por minutos | Bajada los últimos 30 s y parada al llegar a cero; límite 720 min | ✅ Node |
| Temporizador al terminar la canción | Chrome: se detuvo en 0:11 de 0:12 sin pasar a la siguiente; parada antes del crossfade (Node) | ✅ |
| Teclas multimedia, bandeja y mini reproductor | Compila en Windows, macOS y Linux (CI). Diseño del mini reproductor a 460 × 132 en oscuro, claro y Hi-Fi 80 | ✅ compilación y diseño · ⏳ uso real en cada escritorio |
| Temporizador en Android con pantalla apagada | Código en el servicio de reproducción | ⏳ prueba en teléfono |
| Varias carpetas juntas | Orden de la lista, sin repetir canciones (Node); selección, barra y reproducción en el recorrido de capturas | ✅ |
| Visualización con carpeta y escuchadas | Recorrido de capturas en celular y escritorio | ✅ |
| Configuración en el celular | Antes, Vista, Idioma y Tema terminaban en 382 px con pantalla de 375 px; ahora nada pasa del borde (Chrome 375 px) y la auditoría lo revisa en cada captura | ✅ |

## 0.1. Novedades verificadas en 0.6.0

| Comprobación | Cómo | Resultado |
|---|---|---|
| Skins: preferencia y valores por defecto | «Ninguna» por defecto; un valor desconocido vuelve a «Ninguna» | ✅ Node |
| Skins: dibujo | Las cuatro skins en tamaño barra y grande, sin valores vacíos | ✅ Node |
| Skins: movimiento | Brazo, cinta y progreso según el avance; agujas en reposo sin señal | ✅ Node |
| Cambio sin cortar la música | Chrome: cambiar de skin mientras suena; el tiempo siguió avanzando (0:06 → 0:08) | ✅ |
| Señal real en las agujas | Chrome: con Hi-Fi 80 la luz SEÑAL se enciende y la aguja se mueve con la FFT; con «Ninguna» se vuelve al acento original | ✅ |
| Tres vistas y celular | Chrome a 1152 px y a 375 px, apariencia clara y oscura: nada se sale de la pantalla; en el celular ◧ va junto a las vistas | ✅ |
| Bienvenida | 11 pantallas, Anterior / Siguiente / Saltar | ✅ |
| Pruebas Node | `node --test` | ✅ 85/85 |

## 0.2. Novedades verificadas en 0.5.0

| Comprobación | Cómo | Resultado |
|---|---|---|
| Medición EBU R128 (Rust) | Seno de 1 kHz a −23 dBFS a 16, 44,1 y 48 kHz; −6 dB de diferencia; silencio y fragmentos cortos | ✅ −23,0 LUFS ± 0,1 |
| Medición EBU R128 (web) | Las mismas pruebas a 8, 16, 44,1 y 48 kHz; mono = estéreo | ✅ |
| Ganancia y modos | Atenuación, tope de +6 dB, protección de pico a −1 dBFS, modo álbum por media de energía, desactivado | ✅ Rust y Node |
| Catálogo de escritorio | Tabla `loudness`: pendientes, guardado, «no medible», nivel de álbum al resolver | ✅ (CI) |
| App web real | Dos WAV importados: fuerte −8,6 LUFS y suave −29,7 LUFS medidos en segundo plano (igual que en Node); al reproducir, la fuerte baja a 0,43 de volumen y la suave pasa por WebAudio para subir 6 dB | ✅ |
| ReplayGain | `TXXX` ID3v2.3 con ganancia y pico | ✅ |
| Duración de carpetas | Suma por nivel en días, horas, minutos y segundos | ✅ |
| Pruebas Node | `node --test` | ✅ 80/80 |
| Motor Rust | `cargo test` en CI (estable y 1.89) | ✅ 36 pruebas |

## 0.3. Seguridad verificada en 0.4.1

| Comprobación | Cómo | Resultado |
|---|---|---|
| Vulnerabilidades conocidas antes | Consulta a OSV.dev (incluye RustSec) de los 131 paquetes del motor y los 430 de la app de escritorio | ⚠️ 1 aviso: CVE-2026-119375 en libsqlite3-sys 0.38.2 |
| Vulnerabilidades conocidas después | Misma consulta con rusqlite 0.44 / libsqlite3-sys 0.41 | ✅ 0 avisos en ambos |
| Motor con la nueva versión mínima | Job `msrv` de CI con Rust 1.89 y job `core` con Rust estable | ✅ (ver ejecución de la release) |
| Auditoría automática | Job `audit` de CI con `cargo audit` | ✅ |

## 0.4. Novedades verificadas en 0.4.0

| Comprobación | Cómo | Resultado |
|---|---|---|
| Modos y colores por visualización | `tests/visual-styles.test.mjs`: cada estilo ofrece el modo principal y al menos dos más; las opciones se guardan por estilo y se descartan los valores inválidos | ✅ |
| Pruebas Node | `node --test` | ✅ 72/72 |
| Todas las pantallas | `scripts/screenshots.mjs`: 97 capturas, nuevas de modos (espejo, estela), filas de opciones, título largo, vista Sencilla con su Configuración y vista Avanzada con su barra | ✅ Auditoría sin problemas. La revisión a ojo detectó y se corrigieron: botones de la barra Avanzada sin forma, nombre de archivo repetido cuando ya contiene el título, leyenda de Visualización que no cambiaba con el estilo y avisos de estado en las capturas |
| Títulos | Canción con título de 60 caracteres sin espacios en la barra, la cola, las listas y Visualización | ✅ Se ve completo en varias líneas, sin «…» |

## 0.5. Correcciones verificadas en 0.3.1

| Comprobación | Cómo | Resultado |
|---|---|---|
| Aviso de visualización sin datos de audio | Vista de Visualización con el motor de Android simulado y en pausa, capturada en Chrome a 390×844 | ✅ Explica la causa y muestra **Activar visualización real**; en pausa pide pulsar ▶ |
| rusqlite 0.32 → 0.40 | `cargo test --workspace --features maxound-native/device,maxound-native/library` con Rust 1.85.1 | ✅ 30/30, sin advertencias (con `fallible_uint`, que conserva los enteros sin signo) |
| Pruebas Node y verificación | `node --test`, `node scripts/check.mjs` | ✅ 69/69 · versión 0.3.1 en todos los manifiestos |
| Cierre desde Recientes en Android | Compilación del APK en CI | ✅ Compila. La prueba en el teléfono queda pendiente |

## 0.6. Novedades verificadas en 0.3.0

| Comprobación | Cómo | Resultado |
|---|---|---|
| Symphonia 0.5.5 → 0.6.1 | `examples/decode_probe.rs` sobre WAV, FLAC, OGG Vorbis, MP3 (estéreo y mono), AIFF 24 bits y FLAC mono a 22 kHz, comparado con la grabación hecha con 0.5.5 | ✅ Mismo número de muestras, misma duración y el mismo nivel en cada bloque de 0,1 s (diferencia 0,000). La búsqueda a 1,5 s es idéntica, salvo OGG (diferencia de 0,0004 en el nivel). MP3 y AIFF ahora leen título y artista |
| Etiquetas WAV con 0.6 | Prueba `wav_info_tags_are_read` | ✅ (0.6 dejó de leer `LIST/INFO`; Maxound lo lee por su cuenta) |
| Motor Rust | `cargo test --workspace --features maxound-native/device,maxound-native/library` | ✅ 30/30, sin advertencias |
| Pruebas Node | `node --test` | ✅ 69/69 (7 nuevas de carpetas por niveles) |
| Todas las pantallas, incluidas las nuevas | `scripts/screenshots.mjs`: bienvenida, carpetas por niveles con nombres largos sin espacios y rutas profundas, orden de escucha, tres vistas y visualización de un toque | ✅ Auditoría sin problemas. Detectó y se corrigieron: selectores de estilo y color fuera de la pantalla, pestañas de nivel cortadas, controles de la vista Avanzada fuera de la vista y el selector de vistas ausente en Visualización y Configuración |
| Página del producto | Armada con `scripts/build-site.mjs`, revisada en celular y escritorio | ✅ Descargas resueltas desde la última release |

## 0.7. Novedades verificadas en 0.2.0

| Comprobación | Cómo | Resultado |
|---|---|---|
| Recorrido de **todas las pantallas y ventanas** | `scripts/screenshots.mjs` en Chrome sin interfaz: celular 390×844, horizontal 844×390, tableta 820×1180 y escritorio 1440×900 | ✅ 62 capturas. La auditoría automática (desbordes, controles fuera de pantalla, textos cortados, ventanas que no caben, errores de consola) termina sin problemas |
| Errores hallados al recorrerlas | Revisión visual de las 62 capturas | ✅ Corregidos: plurales («1 canciones»), toques perdidos en «Añadir canciones», Favoritos vacío que ofrecía importar, botones de ventana sin aspecto de botón |
| Barra del reproductor adaptable | Medición en el navegador: la altura real coincide con el espacio reservado (`--bar`) | ✅ Sin superposición; el tiempo y la barra de posición quedan dentro de la pantalla |
| Atrás del navegador y la PWA | Abrir y cerrar cola y ventanas en secuencia rápida | ✅ Cierra la ventana sin salir de la app; se corrigió una carrera que devolvía a Canciones |
| Dependencias nuevas (cpal 0.18, rtrb 0.4, sha2 0.11, base64 0.23) | `cargo test --workspace --features maxound-native/device,maxound-native/library` | ✅ 29/29, sin advertencias |
| Pruebas Node | `node --test` | ✅ 62/62 |
| Icono | Renderizado a 16, 32, 64 y 512 px; ICO con 7 tamaños; ICNS con 7 entradas PNG; PNG de Tauri en RGBA | ✅ |
| Icono adaptativo, botón Atrás y márgenes de Android | `android-build.yml` | Ver la ejecución de la release v0.2.0; el uso en teléfono queda pendiente de la prueba del usuario |

## 1. Entorno local

ChromeOS con Linux (Crostini), Debian 13, Node.js 20.19, Rust/Cargo 1.85.1 del sistema, ALSA (`libasound2-dev`), Chromium del panel de navegador de Claude.

## 2. Resultados

| Comprobación | Comando | Resultado |
|---|---|---|
| Sintaxis JS/JSON, precarga *offline*, referencias locales y versión única | `pnpm check` | ✅ OK (versión única en los 10 manifiestos) |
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

Sonoridad EBU R128, ganancia y ReplayGain · carpetas por niveles y duración total · biblioteca (agrupación, orden disco/pista, búsqueda sin tildes, shuffle por álbum, repetición, cola, ID3, huella) · contador de sesión (pausa, saltos, reinicio, restauración, almacenamiento inválido) · mezcla (curvas, silencio, límites de análisis, dos decks simulados, precarga anulada) · historial y preferencias (migración, paginación, borrado serializado) · velocidad, BPM y perfiles · temas, pantalla activa y formatos · recuperación (IndexedDB bloqueada, carga cancelada, resultados tardíos, permisos sin respuesta) · puente Rust simulado · *shell* PWA (precarga completa, traducciones, CSP, servidor de desarrollo).

### Cobertura de las pruebas Rust

Medición EBU R128 y ganancia con tope y protección de picos · curvas y ganancias (incluido NaN), WSOLA y varispeed con tonos sintéticos, recorte de silencio con guardia de 60 ms, mezcla por *frames*, FFT, historial por visita con poda acotada, cabeceras WAV malformadas sin *panic*, catálogo SQLite con WAV real (importación, duplicados, reapertura, edición, favoritos, listas, ruta movida, rutas no UTF-8).

## 3. Integración continua

| Workflow | Qué verifica | Cuándo |
|---|---|---|
| [`verify.yml`](../.github/workflows/verify.yml) | Pruebas Rust (estable y 1.89), compilación WASM, `cargo audit`, `pnpm check`, pruebas Node | Cada *push* y PR |
| [`pages.yml`](../.github/workflows/pages.yml) | Publica la portada (`site/`) y la PWA en `/app/`, con capturas y manual PDF | *Push* a `main` con cambios en `www/`, `site/`, capturas, manual o `rust/core`/`rust/wasm` |
| [`desktop-build.yml`](../.github/workflows/desktop-build.yml) | `cargo tauri build --locked` en Ubuntu, macOS (universal) y Windows; adjunta instaladores a la release | Al publicar una release o a mano |
| [`android-build.yml`](../.github/workflows/android-build.yml) | Proyecto Capacitor, integración del plugin (dos pasadas) y APK de depuración; lo adjunta a la release | Al publicar una release o a mano |

El estado actual aparece en las insignias del [README](../README.md) y en la pestaña *Actions*.

## 4. Pendiente de validar en hardware real

- Ventana Tauri en Windows 11, macOS y Linux: arranque, selector, IPC, carátulas, restauración, salida de audio y pantalla activa nativa.
- Android: uso en dispositivos reales; iOS: compilación. En ambos: permisos, pantalla bloqueada, interrupciones, auriculares, notificación, batería y bibliotecas grandes.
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
