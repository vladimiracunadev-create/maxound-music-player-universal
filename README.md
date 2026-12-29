<div align="center">

<img src="docs/img/banner.svg" alt="Maxound Music Player Universal: tu música local, sin cuentas, sin streaming, sin telemetría" width="100%">

**Reproductor de música local, privado y multiplataforma — con crossfade real, velocidad con conservación de tono, contador de ejercicio y visualizaciones que reaccionan a la señal.**

[![Verificar](https://github.com/vladimiracunadev-create/maxound-music-player-universal/actions/workflows/verify.yml/badge.svg)](https://github.com/vladimiracunadev-create/maxound-music-player-universal/actions/workflows/verify.yml)
[![Pages](https://github.com/vladimiracunadev-create/maxound-music-player-universal/actions/workflows/pages.yml/badge.svg)](https://vladimiracunadev-create.github.io/maxound-music-player-universal/)
[![Versión](https://img.shields.io/badge/versión-0.7.0-68e5bf)](CHANGELOG.md)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-blue.svg)](LICENSE)
[![Rust](https://img.shields.io/badge/Rust-stable-000000?logo=rust&logoColor=white)](docs/RUST_DESKTOP.md)
[![Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)](https://v2.tauri.app/)
[![PWA](https://img.shields.io/badge/PWA-offline-5A0FC8?logo=pwa&logoColor=white)](https://vladimiracunadev-create.github.io/maxound-music-player-universal/app/)
[![Sin telemetría](https://img.shields.io/badge/telemetría-ninguna-2bb592)](PRIVACY.md)

[**▶ Página del producto y descargas**](https://vladimiracunadev-create.github.io/maxound-music-player-universal/) · [Abrir la app web](https://vladimiracunadev-create.github.io/maxound-music-player-universal/app/) · [Manual en PDF](https://vladimiracunadev-create.github.io/maxound-music-player-universal/Maxound-Manual-de-usuario.pdf) · [Instalación](docs/INSTALLATION.md) · [Manual](docs/USER_GUIDE.md) · [Arquitectura](docs/ARCHITECTURE.md) · [Estado por plataforma](docs/PLATFORM_SUPPORT.md) · [**Hoja de ruta**](ROADMAP.md) · [Documentación](docs/INDEX.md)

<img src="assets/brand/maxound-icon.svg" alt="Icono de Maxound" width="96">

<img src="docs/img/screenshots/escritorio-visualizacion-club.jpg" alt="Maxound en escritorio: visualización con el tema Discoteca, contador de ejercicio grande y cola" width="640"> <img src="docs/img/screenshots/movil-canciones.jpg" alt="Maxound en el celular: biblioteca y reproductor" width="176">

</div>

---

## Qué es

Maxound reproduce **tus propios archivos de música**. No necesita cuenta, servidor, conexión a terceros ni catálogo de *streaming*: todo ocurre en tu equipo.

| | |
|---|---|
| **Para quién** | Quien tiene su música en archivos y quiere un reproductor moderno, privado y que funcione sin conexión; especialmente para mezclas largas y sesiones de ejercicio. |
| **Dónde funciona** | Navegador (PWA instalable), Windows, macOS y Linux (Tauri + Rust), Android (APK de prueba) y fuentes para iOS (Capacitor). |
| **Qué no hace** | No sube nada, no rastrea, no pide micrófono y **nunca modifica tus archivos originales**. |
| **Idiomas** | Español e inglés, con manual integrado. |

<p align="center"><img src="docs/img/features.svg" alt="Funciones: skins, biblioteca local, carpetas por niveles, volumen uniforme, mezcla real, velocidad y BPM, contador de ejercicio, 11 visualizaciones, tres vistas, ecualizador, historial real y privacidad" width="100%"></p>

## Funciones

**Novedades 0.7** — **Ecualizador de 7, 10 o 18 bandas** que nunca satura (baja el volumen general justo lo que sube la curva) y **crossfeed para audífonos** (suave, medio o fuerte), **temporizador de apagado** (15 a 120 minutos, los que elijas o al terminar la canción, con bajada suave; en Android funciona con la pantalla apagada) y, en el **escritorio**, **teclas multimedia y controles del sistema** (panel de Windows, MPRIS de Linux y «Ahora suena» de macOS), **icono en la bandeja** y **mini reproductor siempre visible**. Además, **varias carpetas del mismo nivel se escuchan juntas**, y Visualización muestra **la carpeta y cuántas canciones llevas escuchadas**. → [Manual: audífonos y temporizador](docs/USER_GUIDE.md#10-ecualizador-y-audífonos) · [Qué viene después](ROADMAP.md)

**Novedades 0.6** — **Skins**: el reproductor se viste como un **equipo Hi-Fi de los 80, un tocadiscos, un casete o una radio de válvulas**, cada uno con su paleta de colores y una cara que se mueve con la canción real (vinilo que gira, carretes, dial, vúmetros y ojo mágico con la señal). Se cambian con un toque en cualquier momento, sin cortar la música, y se adaptan a las vistas Sencilla, Completa y Avanzada. Por defecto, ninguna. Además, una **bienvenida de 11 pantallas**. → [Manual: Skins](docs/USER_GUIDE.md#skins)

**Novedades 0.5** — **Volumen uniforme activo por defecto**: todas las canciones suenan igual de fuertes sin que se note. Cada una se mide una vez según EBU R128 y recibe un único ajuste fijo, sin compresor (por canción, por álbum o desactivado; referencia −18 a −12 LUFS; protección de picos; en la web lee ReplayGain de los MP3). Además, **duración total de cada carpeta** en cualquier nivel, en días, horas, minutos y segundos. → [USER_GUIDE.md](docs/USER_GUIDE.md#volumen-uniforme) · [MIXING.md](docs/MIXING.md#5-volumen-uniforme)

**Novedades 0.4** — Las vistas **Sencilla, Completa y Avanzada cambian toda la app** (de un reproductor clásico a todos los controles en pantalla), **cada visualización tiene su modo y sus colores** en degradado, **transición con un toque** y **títulos completos** con el nombre del archivo.

**Novedades 0.3** — **Carpetas por niveles** (nivel 1 con todas las canciones, luego subcarpetas con ruta completa y número de canciones, en orden o aleatorio), **orden de escucha siempre visible**, **tres vistas** de un toque (Sencilla, Completa y Avanzada), **visualización con estilo y color de un toque**, bienvenida la primera vez, decodificador Symphonia 0.6 y [página del producto](https://vladimiracunadev-create.github.io/maxound-music-player-universal/) con descargas y [manual en PDF](https://vladimiracunadev-create.github.io/maxound-music-player-universal/Maxound-Manual-de-usuario.pdf).

**Biblioteca** — Importa archivos y carpetas; navega por canciones, álbumes, artistas, carpetas por niveles, favoritos y listas; búsqueda sin tildes; metadatos ID3 y carátulas; detección de duplicados; edición del índice sin tocar el archivo; exportación JSON.

**Reproducción** — Cola persistente, aleatorio por canción o por álbum, repetición, ecualizador de 7, 10 o 18 bandas con *presets* y crossfeed para audífonos, temporizador de apagado, teclas multimedia y controles del sistema (también en el escritorio), mini reproductor e icono en la bandeja (escritorio) y restauración de la última posición.

**Mezcla real** — Modos *Normal*, *Sin pausa* y *Crossfade* de 1 a 20 s en el que **las dos pistas suenan a la vez** con ganancias complementarias. Recorte opcional de silencios en los extremos. → [MIXING.md](docs/MIXING.md)

**Velocidad y BPM** — De 0,5× a 2× con conservación de tono (WSOLA en Rust), BPM manual por pista y cálculo de velocidad para un BPM objetivo. Cinco modos de escucha y hasta 100 personalizados. → [TEMPO_AND_MODES.md](docs/TEMPO_AND_MODES.md)

**Ejercicio** — Contador acumulado independiente de la canción: sigue al cambiar de pista, se pausa con la música, no suma saltos y cuenta el solapamiento del crossfade una sola vez.

**Historial** — Tiempo **realmente escuchado** por visita, con búsqueda, paginación, exportación y borrado con confirmación. → [HISTORY_AND_SETTINGS.md](docs/HISTORY_AND_SETTINGS.md)

**Visual** — 4 skins con forma de aparato, 16 temas y 11 visualizaciones (espectro, osciloscopio, fractales, rejilla neón, partículas…) calculadas sobre la señal real, sin micrófono y sin destellos. Pantalla activa con tres políticas. → [VISUAL_THEMES_SCREEN_AUDIO.md](docs/VISUAL_THEMES_SCREEN_AUDIO.md)

**Formatos** — Todo lo que decodifique el navegador en la web; en escritorio MP1/MP2/MP3, FLAC, WAV, AIFF, AAC, ALAC y Vorbis integrados, y Opus, WMA, WavPack, APE, AC3 y más con FFmpeg local opcional.

## Capturas

<table>
<tr>
<td align="center"><img src="docs/img/screenshots/movil-canciones.jpg" alt="Biblioteca en el celular" width="180"><br><sub>Biblioteca</sub></td>
<td align="center"><img src="docs/img/screenshots/movil-cola.jpg" alt="Cola" width="180"><br><sub>Cola</sub></td>
<td align="center"><img src="docs/img/screenshots/movil-ventana-velocidad.jpg" alt="Velocidad y BPM" width="180"><br><sub>Velocidad y BPM</sub></td>
<td align="center"><img src="docs/img/screenshots/movil-visualizacion.jpg" alt="Visualización" width="180"><br><sub>Visualización</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/img/screenshots/movil-lista-detalle.jpg" alt="Lista de reproducción" width="180"><br><sub>Listas</sub></td>
<td align="center"><img src="docs/img/screenshots/movil-ventana-ecualizador.jpg" alt="Ecualizador" width="180"><br><sub>Ecualizador</sub></td>
<td align="center"><img src="docs/img/screenshots/movil-historial.jpg" alt="Historial" width="180"><br><sub>Historial</sub></td>
<td align="center"><img src="docs/img/screenshots/movil-tema-claro.jpg" alt="Apariencia clara" width="180"><br><sub>Apariencia clara</sub></td>
</tr>
</table>

<p align="center">
<img src="docs/img/screenshots/escritorio-albumes.jpg" alt="Álbumes en escritorio" width="49%"> <img src="docs/img/screenshots/escritorio-visualizacion-neon.jpg" alt="Tema Neón en escritorio" width="49%">
</p>

<sub>Edición web 0.7.0 en Chrome (celular 390×844 y escritorio 1440×900) con pistas de demostración generadas. Hay capturas de <strong>todas</strong> las pantallas y ventanas en el <a href="docs/USER_GUIDE.md">manual de usuario</a>.</sub>

## Empezar en un minuto

**Sin instalar nada:** abre <https://vladimiracunadev-create.github.io/maxound-music-player-universal/app/>, pulsa **＋ Importar música** y elige tus archivos. Para usarla sin conexión, instálala desde el navegador.

**En tu equipo** (Node.js 20+, sin dependencias que descargar):

```bash
git clone https://github.com/vladimiracunadev-create/maxound-music-player-universal.git
cd maxound-music-player-universal
pnpm dev        # o: node scripts/serve.mjs  →  http://localhost:4173
```

**Escritorio con motor Rust** (requiere Rust y dependencias del sistema, ver [INSTALLATION.md](docs/INSTALLATION.md#2-escritorio-rust--tauri-2)):

```bash
pnpm desktop:install
pnpm desktop:dev      # desarrollo
pnpm desktop:build    # instaladores en src-tauri/target/release/bundle/
```

**Android / iOS:** ver [MOBILE_SETUP.md](docs/MOBILE_SETUP.md).

## Arquitectura

<p align="center"><img src="docs/img/architecture.svg" alt="Arquitectura: interfaz común www/ y cuatro ediciones con su motor y almacenamiento" width="100%"></p>

Una sola interfaz HTML/CSS/JavaScript **sin dependencias ni *bundler*** se ejecuta en todas las ediciones; cada una aporta su motor:

- **Web/PWA:** WebAudio con dos decks, curvas de fundido escritas en Rust y compiladas a WebAssembly, IndexedDB y Service Worker.
- **Escritorio:** motor Rust propio — Symphonia en *streaming*, mezcla exacta por *frames*, WSOLA, EQ y salida CPAL sin E/S, bloqueos ni asignaciones en el callback; catálogo SQLite que guarda rutas, no copias.
- **Móvil:** plugins Capacitor propios en Java (MediaStore, MediaPlayer, servicio en primer plano) y Swift (DocumentPicker, AVAudioPlayer).

<p align="center"><img src="docs/img/audio-pipeline.svg" alt="Cadena de audio del motor Rust" width="100%"></p>

Detalle en [ARCHITECTURE.md](docs/ARCHITECTURE.md) y [RUST_DESKTOP.md](docs/RUST_DESKTOP.md).

## Estado por plataforma

<p align="center"><img src="docs/img/platforms.svg" alt="Matriz de estado por plataforma" width="100%"></p>

En 0.7.0 la edición web está lista para usar y optimizada para el celular, con una [página del producto](https://vladimiracunadev-create.github.io/maxound-music-player-universal/) que ofrece las descargas; cada release trae instaladores de escritorio (Windows, macOS, Linux) y un APK de prueba para Android. El motor Rust está cubierto por pruebas; el uso real de escritorio y Android todavía necesita validación en más equipos. Somos explícitos sobre qué está verificado y qué no: [PLATFORM_SUPPORT.md](docs/PLATFORM_SUPPORT.md) · [VALIDATION.md](docs/VALIDATION.md).

## Calidad

```bash
pnpm check       # sintaxis JS/JSON, precarga offline, referencias y versión única
pnpm test        # pruebas Node: biblioteca, mezcla, sesión, historial, perfiles, temas, recuperación, shell PWA
pnpm rust:test   # pruebas Cargo del motor: DSP, tempo, silencio, FFT, catálogo SQLite, historial, formatos
```

Cada *push* ejecuta [verify.yml](.github/workflows/verify.yml) (Node + Rust estable y Rust 1.89 + WebAssembly + `cargo audit` de vulnerabilidades) y cada cambio en `www/` o `site/` publica la portada y la PWA (en `/app/`) con [pages.yml](.github/workflows/pages.yml). Resultados de 0.5.0 en [VALIDATION.md](docs/VALIDATION.md) y correcciones de robustez en [STABILITY_AUDIT.md](docs/STABILITY_AUDIT.md).

**Seguridad del repositorio:** alertas de seguridad de Dependabot y correcciones automáticas activas (GitHub avisa de cada CVE nuevo y abre un PR con la versión corregida), actualizaciones mensuales de Rust y GitHub Actions, auditoría `cargo audit` contra RustSec en cada *push*, y detección de secretos con bloqueo al subirlos. Detalle y cómo reportar una vulnerabilidad en [SECURITY.md](SECURITY.md).

## Privacidad

Maxound **no envía** archivos, nombres, metadatos ni historial a ningún servidor, no tiene analítica y no usa el micrófono. Retirar una canción nunca borra el original. Conserva copias de tu música: el navegador puede borrar datos del sitio si se limpia o falta espacio. → [PRIVACY.md](PRIVACY.md)

## Estructura del repositorio

```text
site/         Página del producto (portada, descargas, capturas)
www/          Interfaz común y PWA, publicada en /app/ (módulos ES sin dependencias)
rust/core     maxound-core · DSP portable: cola, decks, curvas, silencio, WSOLA, EQ, sonoridad
rust/native   maxound-native · Symphonia, CPAL, SQLite, FFmpeg, FFT, historial, CLI
rust/wasm     maxound-wasm · curvas de fundido para el navegador
src-tauri/    Aplicación de escritorio Tauri 2
native/       Plugins Capacitor para Android (Java) e iOS (Swift)
scripts/      Servidor local, verificación, integración nativa
tests/        Pruebas Node y smoke tests de navegador
docs/         Documentación e imágenes SVG
```

## Documentación

| Usar | Entender | Contribuir |
|---|---|---|
| [Instalación](docs/INSTALLATION.md) | [Arquitectura](docs/ARCHITECTURE.md) | [Cómo contribuir](CONTRIBUTING.md) |
| [Manual de usuario](docs/USER_GUIDE.md) | [Motor Rust y Tauri](docs/RUST_DESKTOP.md) | [Versionado y publicación](docs/RELEASING.md) |
| [Preguntas frecuentes](docs/FAQ.md) | [Mezcla y silencios](docs/MIXING.md) | [Hoja de ruta](ROADMAP.md) |
| [Solución de problemas](docs/TROUBLESHOOTING.md) | [Velocidad y modos](docs/TEMPO_AND_MODES.md) | [Historial de cambios](CHANGELOG.md) |
| [Estado por plataforma](docs/PLATFORM_SUPPORT.md) | [Historial y ajustes](docs/HISTORY_AND_SETTINGS.md) | [Código de conducta](CODE_OF_CONDUCT.md) |
| [Privacidad](PRIVACY.md) | [Temas, pantalla y formatos](docs/VISUAL_THEMES_SCREEN_AUDIO.md) | [Seguridad](SECURITY.md) |
| [Soporte](SUPPORT.md) | [Móvil](docs/MOBILE_SETUP.md) | [Validación](docs/VALIDATION.md) |

## Contribuir

Las contribuciones son bienvenidas. Lee [CONTRIBUTING.md](CONTRIBUTING.md) y respeta los principios del proyecto: local primero, el original es sagrado y honestidad sobre lo verificado. Para vulnerabilidades, usa el [reporte privado](SECURITY.md).

## Créditos y licencia

Proyecto, requisitos y dirección: **Vladimir Bernardo Acuña Valdebenito**. Desarrollo asistido por IA (ChatGPT de OpenAI y Claude de Anthropic).

Construido con [Rust](https://www.rust-lang.org/), [Symphonia](https://github.com/pdeljanov/Symphonia), [CPAL](https://github.com/RustAudio/cpal), [rusqlite](https://github.com/rusqlite/rusqlite), [Tauri](https://tauri.app/) y [Capacitor](https://capacitorjs.com/).

Publicado bajo la [licencia MIT](LICENSE).
