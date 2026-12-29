# Política de seguridad

## Versiones con soporte

| Versión | Soporte |
|---|---|
| 0.5.x | ✅ Correcciones de seguridad |
| < 0.5 | ❌ Actualiza a la última versión |

## Cómo reportar una vulnerabilidad

**No abras un issue público.** Usa el reporte privado de GitHub:

1. Ve a la pestaña [**Security → Report a vulnerability**](https://github.com/vladimiracunadev-create/maxound-music-player-universal/security/advisories/new).
2. Describe el problema, la edición afectada (web, escritorio, Android, iOS), la versión y los pasos para reproducirlo.
3. Si tienes una prueba de concepto, adjúntala sin incluir música con derechos de autor.

Compromiso de respuesta:

| Etapa | Plazo objetivo |
|---|---|
| Acuse de recibo | 72 horas |
| Evaluación inicial | 7 días |
| Corrección o mitigación publicada | 30 días para severidad alta o crítica |

Te mantendremos informado y te daremos crédito en el aviso, si lo deseas.

## Alcance

Nos interesa especialmente:

- Ejecución de código o XSS a partir de metadatos de audio (etiquetas ID3, nombres de archivo, carátulas).
- Comandos IPC de Tauri que permitan leer o escribir fuera de lo que el usuario eligió.
- Inyección de argumentos en la invocación de FFmpeg/ffprobe.
- Escapes del directorio servido por `scripts/serve.mjs`.
- Pérdida o corrupción de datos de la biblioteca o modificación de archivos originales.
- Permisos excesivos en los plugins Android/iOS.

Fuera de alcance: vulnerabilidades en navegadores, WebViews o sistemas operativos sin un vector específico de Maxound, y ataques que requieren acceso físico al equipo desbloqueado.

## Modelo de seguridad

- **Sin red:** Maxound no hace peticiones a servidores propios ni de terceros. La CSP restringe `connect-src` al propio origen y al IPC de Tauri.
- **Datos locales:** la biblioteca, el historial y las preferencias viven en IndexedDB o SQLite del propio equipo.
- **Metadatos no confiables:** títulos, artistas y carátulas se tratan como datos no confiables y se insertan en el DOM como texto, no como HTML.
- **FFmpeg sin shell:** se invoca sin intérprete de comandos, con protocolos limitados a archivos locales y *pipes*, y sin argumentos derivados de etiquetas.
- **Servidor de desarrollo:** `scripts/serve.mjs` escucha solo en `127.0.0.1`, rechaza rutas fuera de `www/` y envía `X-Content-Type-Options: nosniff`.
- **Originales intactos:** ningún flujo escribe en los archivos de música del usuario; el render WAV se niega a sobrescribir.

## Dependencias y vulnerabilidades conocidas

- Cada *push* y PR ejecuta **`cargo audit`** ([verify.yml](.github/workflows/verify.yml)) sobre el motor (`Cargo.lock`) y la app de escritorio (`src-tauri/Cargo.lock`) contra la base [RustSec](https://rustsec.org/), que recoge los CVE de crates de Rust. Una vulnerabilidad conocida hace fallar la verificación.
- La **detección de secretos** de GitHub está activa, con **bloqueo al subir** claves o tokens.
- Las **alertas de seguridad de Dependabot** y sus **correcciones automáticas** están activas: GitHub avisa de un CVE nuevo en las dependencias y abre un PR con la versión corregida.
- Dependabot propone actualizaciones de Rust y de GitHub Actions cada mes. La edición web no usa dependencias de terceros.
- Historial: **0.4.1** corrigió CVE-2026-119375 (RUSTSEC-2026-0459) en el SQLite incluido en la app de escritorio.

Ver también [PRIVACY.md](PRIVACY.md).
