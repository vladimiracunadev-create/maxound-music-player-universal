# Versionado y publicación

## Política de versiones

Maxound sigue [Versionado Semántico 2.0.0](https://semver.org/lang/es/): `MAYOR.MENOR.PARCHE`.

- **PARCHE** (0.1.**x**): correcciones sin cambios de comportamiento ni de datos.
- **MENOR** (0.**x**.0): funciones nuevas. Mientras la versión mayor sea 0, también puede incluir cambios incompatibles, siempre documentados.
- **MAYOR** (**1**.0.0): formatos de datos e interfaces estables.

Los esquemas de datos (IndexedDB `maxound-library-v1` versión 2, SQLite) tienen numeración propia e independiente de la versión del producto. Sus migraciones son siempre aditivas.

## Política de releases

Toda release publicada en GitHub **debe** incluir:

1. **Resumen y novedades** tomados del `CHANGELOG.md`.
2. **Tabla de descargas** con cada archivo y su plataforma.
3. **Instrucciones de instalación para cada edición** (web, Chromebook, Android, iPhone/iPad, Windows, macOS y Linux), con los avisos de seguridad esperables por no estar firmada.
4. **Verificación** realizada para esa versión y **limitaciones conocidas**.
5. El **manual de usuario en PDF** (`docs/Maxound-Manual-de-usuario.pdf`) adjunto, regenerado con `node scripts/manual-pdf.mjs` y con las capturas al día.

La plantilla está en [`.github/RELEASE_TEMPLATE.md`](../.github/RELEASE_TEMPLATE.md) y el bloque de instalación vigente, abajo. Al publicar la release, los workflows `desktop-build.yml` y `android-build.yml` compilan y **adjuntan automáticamente** los instaladores; también pueden lanzarse a mano con la etiqueta como parámetro.

## Instalación por plataforma (bloque para las notas)

### 🌐 Aplicación web (todas las plataformas, recomendada para empezar)

1. Abre <https://vladimiracunadev-create.github.io/maxound-music-player-universal/app/> en Chrome, Edge, Safari o Firefox.
2. Para instalarla: en Chrome/Edge pulsa el icono **Instalar** de la barra de direcciones (en el móvil: menú ⋮ → **Instalar aplicación** / **Añadir a pantalla de inicio**; en iPhone: Safari → **Compartir** → **Añadir a pantalla de inicio**).
3. Pulsa **＋ Importar música** y elige tus archivos. Funciona sin conexión; la música queda solo en tu navegador.

### 💻 Chromebook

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

### 🤖 Android (APK de prueba)

1. En el teléfono, abre esta release y descarga `Maxound_<versión>_android-debug.apk`.
2. Ábrelo desde la notificación de descarga o desde **Archivos → Descargas**.
3. Si Android lo pide, permite **Instalar apps desconocidas** para tu navegador o gestor de archivos.
4. Si Play Protect avisa de una app no reconocida, elige **Más detalles → Instalar de todos modos** (es una compilación de depuración, no firmada para Google Play).
5. Al pulsar **Escanear**, concede los permisos de **Música y audio** y **Notificaciones**.

Es una compilación de prueba: el ecualizador, el crossfade, la velocidad distinta de 1× y las visualizaciones usan el motor web dentro de la app, y la reproducción en segundo plano aún se está validando. Si algo falla, la aplicación web es la alternativa estable.

### 📱 iPhone y iPad

No hay app firmada para iOS en esta versión. Usa la aplicación web: Safari → **Compartir** → **Añadir a pantalla de inicio**.

### 🪟 Windows 10/11

1. Descarga el `.msi` (o el instalador `-setup.exe`).
2. Ábrelo. Como no está firmado, SmartScreen puede avisar: **Más información → Ejecutar de todas formas**.
3. Abre **Maxound Music Player** desde el menú Inicio. WebView2 viene con Windows 11; en Windows 10 el instalador lo descarga si falta.

### 🍎 macOS 11 o superior (Apple Silicon e Intel)

1. Descarga el `.dmg` universal, ábrelo y arrastra **Maxound Music Player** a **Aplicaciones**.
2. La primera vez, como no está firmado por Apple: clic derecho sobre la app → **Abrir** → **Abrir**. Si no aparece la opción: **Ajustes del Sistema → Privacidad y seguridad → Abrir igualmente**.

### 🐧 Linux

- **Debian/Ubuntu:** `sudo apt install ./Maxound_*_amd64.deb`
- **Fedora/openSUSE:** `sudo dnf install ./Maxound-*.x86_64.rpm`
- **Cualquier distribución:** `chmod +x Maxound_*_amd64.AppImage && ./Maxound_*_amd64.AppImage`

Opcional para más formatos: instala `ffmpeg` con el gestor de paquetes de tu distribución.


## Dónde vive la versión

La versión del producto debe coincidir en **todos** estos archivos:

| Archivo | Campo |
|---|---|
| `VERSION` | contenido completo |
| `package.json` | `version` |
| `Cargo.toml` de `rust/core`, `rust/native`, `rust/wasm` | `version` |
| `src-tauri/Cargo.toml` | `version` |
| `src-tauri/tauri.conf.json` | `version` |
| `www/sections.js` | `APP_VERSION` y `RELEASE_DATE` |
| `www/sw.js` | nombre de la caché `CACHE` |
| `CITATION.cff` | `version` y `date-released` |

`pnpm check` falla si alguna versión no coincide con `VERSION`; las fechas `RELEASE_DATE` y `date-released` se revisan a mano.

## Pasos para publicar

1. Asegúrate de que `main` está en verde (`verify.yml`).
2. Actualiza la versión en todos los archivos de la tabla.
3. Mueve las entradas de **Sin publicar** del `CHANGELOG.md` a una sección nueva `## [x.y.z] — AAAA-MM-DD` y actualiza los enlaces de comparación al final.
4. Actualiza `docs/VALIDATION.md` con los resultados reales de esta versión.
5. Regenera los *lockfiles* de Rust si cambiaron las versiones de los crates: `cargo check --workspace` y `cargo check --manifest-path src-tauri/Cargo.toml`.
6. Ejecuta `pnpm check && pnpm test && pnpm rust:test`.
7. Commit `chore(release): vx.y.z`, etiqueta anotada y *push*:

   ```bash
   git tag -a vx.y.z -m "Maxound x.y.z"
   git push origin main --tags
   ```

8. Crea la *release* en GitHub con las notas del CHANGELOG:

   ```bash
   gh release create vx.y.z --title "Maxound x.y.z" --notes-file notas.md   # notas.md según .github/RELEASE_TEMPLATE.md
   gh release upload vx.y.z docs/Maxound-Manual-de-usuario.pdf          # manual en PDF
   ```

9. Al publicarse la *release*, `desktop-build.yml` y `android-build.yml` adjuntan los instaladores. Comprueba que estén todos: `gh release view vx.y.z`.
10. La edición web se publica sola en GitHub Pages con cada *push* a `main` (`pages.yml`).
