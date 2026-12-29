# Cómo contribuir a Maxound

¡Gracias por tu interés! Este documento explica cómo proponer cambios de forma que puedan revisarse y aceptarse rápido.

## Antes de empezar

- Lee el [Código de conducta](CODE_OF_CONDUCT.md).
- Busca en los [issues](https://github.com/vladimiracunadev-create/maxound-music-player-universal/issues) si ya existe algo parecido.
- Para cambios grandes (nueva función, cambio de formato de datos, nueva dependencia), abre primero un issue para acordar el enfoque.
- Para vulnerabilidades, **no abras un issue público**: sigue [SECURITY.md](SECURITY.md).

## Principios del proyecto

Toda contribución debe respetarlos:

1. **Local primero:** nada de servicios remotos, analítica ni telemetría.
2. **El original es sagrado:** ningún flujo puede modificar, recodificar ni borrar archivos del usuario.
3. **Sin dependencias web en tiempo de ejecución:** `www/` usa módulos ES nativos, sin *bundler* ni paquetes npm.
4. **Datos compatibles hacia delante:** las migraciones de IndexedDB y SQLite son aditivas; nunca se borran datos del usuario.
5. **Callback de audio limpio:** en Rust, nada de E/S, bloqueos ni asignaciones en el callback de CPAL.
6. **Honestidad:** la interfaz y la documentación describen el estado real; lo no verificado se marca como tal.

## Preparar el entorno

| Para trabajar en… | Necesitas |
|---|---|
| Interfaz web | Node.js 20+ (pnpm opcional) |
| Motor Rust | Rust 1.89+ (instálalo con [rustup](https://rustup.rs/); el de Debian 13 es 1.85) y, en Linux, `libasound2-dev pkg-config` |
| Escritorio Tauri | Rust 1.92+ y dependencias de [RUST_DESKTOP.md](docs/RUST_DESKTOP.md#2-requisitos-por-sistema) |
| Android / iOS | Android Studio + JDK 21 / Xcode ([MOBILE_SETUP.md](docs/MOBILE_SETUP.md)) |

```bash
git clone https://github.com/vladimiracunadev-create/maxound-music-player-universal.git
cd maxound-music-player-universal
pnpm dev
```

## Flujo de trabajo

1. Haz un *fork* y crea una rama desde `main`: `feat/descripcion-corta`, `fix/...`, `docs/...`.
2. Haz cambios pequeños y enfocados; un PR = un propósito.
3. Añade o actualiza pruebas.
4. Ejecuta la verificación local (abajo).
5. Actualiza la documentación afectada y añade una entrada en `CHANGELOG.md` bajo **Sin publicar**.
6. Abre el PR usando la plantilla.

## Verificación local

```bash
pnpm check                 # sintaxis JS/JSON
pnpm test                  # pruebas Node
pnpm rust:test             # pruebas del motor Rust (device + library)
cargo check --manifest-path src-tauri/Cargo.toml   # si tocaste src-tauri/
```

La integración continua ([verify.yml](.github/workflows/verify.yml)) ejecuta lo mismo en cada *push* y PR (salvo la compilación de `src-tauri/`, que hace `desktop-build.yml` al publicar una release o a mano), y además compila y prueba el motor con Rust 1.89, la versión mínima declarada, y revisa vulnerabilidades conocidas con `cargo audit`: una dependencia que exija un Rust más nuevo falla ahí aunque pase con la versión estable.

### Capturas, manual en PDF y página del producto

```bash
pnpm serve                                              # en otra terminal
node --experimental-websocket scripts/screenshots.mjs   # todas las pantallas + auditoría de diseño
node scripts/manual-pdf.mjs                             # docs/USER_GUIDE.md → docs/Maxound-Manual-de-usuario.pdf
node scripts/build-site.mjs                             # _site/: portada (site/), app en /app/, capturas y PDF
```

Si cambias una pantalla, regenera las capturas, revísalas a ojo y actualiza el manual. La auditoría detecta desbordes, controles fuera de la pantalla, textos cortados y ventanas que no caben. Para comparar una actualización del decodificador: `cargo run -p maxound-native --example decode_probe -- archivos…` antes y después.

Las pruebas de navegador (`tests/smoke_*.py`) requieren Playwright para Python, Chromium y FFmpeg; cada script indica sus variables de entorno al inicio.

## Estilo

- **JavaScript:** módulos ES, sin dependencias, compatible con navegadores actuales. Respeta el estilo compacto existente en cada archivo; no reformatees archivos enteros en un PR funcional.
- **Rust:** edición 2021, sin `unwrap()` en rutas alcanzables por datos del usuario, sin advertencias del compilador.
- **Textos de interfaz:** siempre en español e inglés mediante `L('es','en')` o `i18n.js`.
- **Documentación:** en español, clara y con el estado real.

## Mensajes de commit

Usamos [Conventional Commits](https://www.conventionalcommits.org/es/):

```text
feat(mixing): permitir curva logarítmica
fix(engine): revocar la URL temporal al cancelar la precarga
docs(readme): aclarar requisitos de Crostini
```

Tipos habituales: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `build`, `ci`, `chore`.

## Versionado

Seguimos [SemVer](https://semver.org/lang/es/). El proceso de publicación está en [docs/RELEASING.md](docs/RELEASING.md). No cambies números de versión en un PR salvo que sea el PR de publicación.

## Licencia

Al contribuir aceptas que tu aporte se publique bajo la [licencia MIT](LICENSE) del proyecto.
