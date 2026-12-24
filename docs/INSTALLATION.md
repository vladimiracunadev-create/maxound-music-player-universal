# Instalación

> Maxound 0.1.0. Elige la edición que necesitas; todas comparten la misma interfaz.

| Si quieres… | Usa | Tiempo |
|---|---|---|
| Probar ya, sin instalar nada | [Web en GitHub Pages](#1-web--pwa) | 1 min |
| Usarlo offline en cualquier equipo con navegador | [PWA instalada](#1-web--pwa) | 2 min |
| El mejor audio en Windows, macOS o Linux | [Escritorio Rust](#2-escritorio-rust--tauri-2) | 15–30 min (compilación) |
| Escaneo de la música del teléfono | [Android](#3-android) | 30+ min |
| iPhone o iPad | [iOS](#4-ios) | 30+ min (requiere Mac) |

## 1. Web / PWA

### Opción A — versión publicada

Abre <https://vladimiracunadev-create.github.io/maxound-music-player-universal/> en Chrome, Edge, Firefox o Safari. Para instalarla, usa *Instalar Maxound* en la barra de direcciones o *Añadir a pantalla de inicio* en el móvil. Después funciona sin conexión.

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

Requisitos: Rust estable **1.92+** (instálalo con [rustup](https://rustup.rs/); el Rust de Debian 13 es 1.85 y solo alcanza para el motor), Node.js 20+, pnpm y las dependencias del sistema:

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
