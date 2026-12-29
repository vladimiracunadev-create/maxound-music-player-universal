# Instalación

> Maxound 0.7.0. Elige la edición que necesitas; todas comparten la misma interfaz.

| Si quieres… | Usa | Tiempo |
|---|---|---|
| Probar ya, sin instalar nada | [Web en GitHub Pages](#1-web--pwa) | 1 min |
| Descargar con un clic el instalador para tu equipo | [Página del producto](https://vladimiracunadev-create.github.io/maxound-music-player-universal/#descargar) | 1–5 min |
| Instalar desde una release (escritorio o APK) | [Instaladores](#0-instaladores-de-cada-versión) | 2–5 min |
| Usarlo offline en cualquier equipo con navegador | [PWA instalada](#1-web--pwa) | 2 min |
| El mejor audio en Windows, macOS o Linux | [Escritorio Rust](#2-escritorio-rust--tauri-2) | 15–30 min (compilación) |
| Escaneo de la música del teléfono | [Android](#3-android) | 30+ min |
| iPhone o iPad | [iOS](#4-ios) | 30+ min (requiere Mac) |

## 0. Instaladores de cada versión

Cada [release](https://github.com/vladimiracunadev-create/maxound-music-player-universal/releases/latest) incluye instaladores listos para Windows, macOS y Linux, y un APK de prueba para Android, compilados en GitHub Actions, y el manual de usuario en PDF. La [página del producto](https://vladimiracunadev-create.github.io/maxound-music-player-universal/#descargar) ofrece los mismos archivos con un botón por sistema y recomienda el tuyo. Instrucciones por plataforma:

#### 🌐 Aplicación web (todas las plataformas, recomendada para empezar)

1. Abre <https://vladimiracunadev-create.github.io/maxound-music-player-universal/app/> en Chrome, Edge, Safari o Firefox.
2. Para instalarla: en Chrome/Edge pulsa el icono **Instalar** de la barra de direcciones (en el móvil: menú ⋮ → **Instalar aplicación** / **Añadir a pantalla de inicio**; en iPhone: Safari → **Compartir** → **Añadir a pantalla de inicio**).
3. Pulsa **＋ Importar música** y elige tus archivos. Funciona sin conexión; la música queda solo en tu navegador.

#### 💻 Chromebook

**Opción A — aplicación web (cualquier Chromebook, sin activar Linux):** sigue los pasos de arriba en Chrome. Queda en el menú de aplicaciones como cualquier otra.

**Opción B — edición de escritorio con motor Rust (Chromebook Intel/AMD con Linux):**

1. Activa Linux: **Configuración → Sistema → Desarrolladores → Entorno de desarrollo de Linux → Activar**.
2. Descarga `Maxound_<versión>_amd64.deb` desde esta release.
3. En la app **Archivos**, mueve el `.deb` de *Descargas* a **Archivos de Linux**.
4. Abre la **Terminal** (pestaña *penguin*) y ejecuta:
   ```bash
   sudo apt update && sudo apt install ./Maxound_*_amd64.deb
   ```
5. Abre **Maxound Music Player** desde el menú de aplicaciones (carpeta *Apps de Linux*).
6. Para que vea tu música: en **Archivos**, clic derecho sobre tu carpeta de música → **Compartir con Linux**. Aparecerá en `/mnt/chromeos/`.
7. Opcional, para más formatos (Opus, WMA…): `sudo apt install ffmpeg`.

Los Chromebook con procesador ARM deben usar la opción A. Desde ChromeOS 145 el doble clic ya no instala `.deb`: usa la Terminal como en el paso 4.

#### 🤖 Android (APK de prueba)

1. En el teléfono, abre esta release y descarga `Maxound_<versión>_android-debug.apk`.
2. Ábrelo desde la notificación de descarga o desde **Archivos → Descargas**.
3. Si Android lo pide, permite **Instalar apps desconocidas** para tu navegador o gestor de archivos.
4. Si Play Protect avisa de una app no reconocida, elige **Más detalles → Instalar de todos modos** (es una compilación de depuración, no firmada para Google Play).
5. Al pulsar **Escanear**, concede los permisos de **Música y audio** y **Notificaciones**.

Es una compilación de prueba: el ecualizador, el crossfade, la velocidad distinta de 1× y las visualizaciones usan el motor web dentro de la app, y la reproducción en segundo plano aún se está validando. Si algo falla, la aplicación web es la alternativa estable.

#### 📱 iPhone y iPad

No hay app firmada para iOS en esta versión. Usa la aplicación web: Safari → **Compartir** → **Añadir a pantalla de inicio**.

#### 🪟 Windows 10/11

1. Descarga el `.msi` (o el instalador `-setup.exe`).
2. Ábrelo. Como no está firmado, SmartScreen puede avisar: **Más información → Ejecutar de todas formas**.
3. Abre **Maxound Music Player** desde el menú Inicio. WebView2 viene con Windows 11; en Windows 10 el instalador lo descarga si falta.

#### 🍎 macOS 11 o superior (Apple Silicon e Intel)

1. Descarga el `.dmg` universal, ábrelo y arrastra **Maxound Music Player** a **Aplicaciones**.
2. La primera vez, como no está firmado por Apple: clic derecho sobre la app → **Abrir** → **Abrir**. Si no aparece la opción: **Ajustes del Sistema → Privacidad y seguridad → Abrir igualmente**.

#### 🐧 Linux

- **Debian/Ubuntu:** `sudo apt install ./Maxound_*_amd64.deb`
- **Fedora/openSUSE:** `sudo dnf install ./Maxound-*.x86_64.rpm`
- **Cualquier distribución:** `chmod +x Maxound_*_amd64.AppImage && ./Maxound_*_amd64.AppImage`

Opcional para más formatos: instala `ffmpeg` con el gestor de paquetes de tu distribución.

## 1. Web / PWA

### Opción A — versión publicada

Abre <https://vladimiracunadev-create.github.io/maxound-music-player-universal/app/> en Chrome, Edge, Firefox o Safari. Para instalarla, usa *Instalar Maxound* en la barra de direcciones o *Añadir a pantalla de inicio* en el móvil. Después funciona sin conexión.

Tu música se guarda **solo en tu navegador**, en ese origen. Nada se sube a GitHub ni a ningún servidor.

### Opción B — en tu equipo

Requisitos: **Node.js 20+**. pnpm es opcional; no hay dependencias que descargar para la edición web.

```bash
git clone https://github.com/vladimiracunadev-create/maxound-music-player-universal.git
cd maxound-music-player-universal
pnpm dev          # o: node scripts/serve.mjs
```

Abre <http://localhost:4173>. Para otro puerto: `PORT=8080 pnpm dev`. El servidor escucha solo en `127.0.0.1`.

**ChromeOS:** si ejecutas el servidor dentro de Linux (Crostini), abre `http://localhost:4173` en el Chrome del Chromebook (ChromeOS reenvía `localhost`), o usa directamente la versión publicada.

> La biblioteca depende del origen (protocolo, host y puerto). Si cambias de puerto o de dominio verás una biblioteca vacía: tus datos siguen en el origen anterior.

## 2. Escritorio (Rust + Tauri 2)

Requisitos: Rust estable **1.92+** (instálalo con [rustup](https://rustup.rs/); el Rust de Debian 13 es 1.85 y no alcanza: el motor necesita 1.89), Node.js 20+, pnpm y las dependencias del sistema:

**Debian / Ubuntu / ChromeOS (Crostini)**

```bash
sudo apt update
sudo apt install build-essential pkg-config libssl-dev libgtk-3-dev \
  libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev libasound2-dev file curl
```

**macOS:** `xcode-select --install`.
**Windows:** Visual Studio Build Tools (*Desktop development with C++*), WebView2 y Rust MSVC.

Compilar:

```bash
pnpm desktop:install
pnpm desktop:dev      # desarrollo
pnpm desktop:build    # instaladores en src-tauri/target/release/bundle/
```

Probar el motor sin la interfaz:

```bash
pnpm rust:test
cargo run --release -p maxound-native --features device --bin maxound-play -- 6 "a.mp3" "b.mp3"
```

**Opcional:** instala FFmpeg (`sudo apt install ffmpeg`) para formatos adicionales.

Guía completa: [RUST_DESKTOP.md](RUST_DESKTOP.md).

## 3. Android

Requisitos: Android Studio, Android SDK, JDK 21.

```bash
pnpm mobile:install
pnpm android:init
pnpm exec cap open android
```

Compila desde Android Studio o con `cd android && ./gradlew assembleDebug`. Guía completa: [MOBILE_SETUP.md](MOBILE_SETUP.md#1-android).

## 4. iOS

Requisitos: Mac con Xcode.

```bash
pnpm mobile:install
pnpm ios:init
pnpm exec cap open ios
```

En Xcode añade los archivos Swift al *target* App y verifica el controlador y `UIBackgroundModes`. Guía completa: [MOBILE_SETUP.md](MOBILE_SETUP.md#2-ios).

## 5. Verificar la instalación

```bash
pnpm check   # sintaxis de todos los módulos JavaScript y JSON
pnpm test    # pruebas Node
```

## 6. Actualizar

```bash
git pull
```

En la PWA, el Service Worker descarga la nueva versión en segundo plano; recarga la página para aplicarla. Tus datos se conservan: las actualizaciones nunca borran la biblioteca ni el historial.

## 7. Desinstalar

- **PWA:** desinstálala desde el navegador y borra los datos del sitio si quieres eliminar la biblioteca local.
- **Escritorio:** desinstala la app; el catálogo SQLite queda en el directorio de datos de la aplicación (`cl.maxound.player`) hasta que lo borres. Tus archivos de música no se tocan.
- **Móvil:** desinstala la app como cualquier otra.
