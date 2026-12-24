# Política de seguridad

## Versiones con soporte

| Versión | Soporte |
|---|---|
| 0.1.x | ✅ Correcciones de seguridad |
| < 0.1 | ❌ No publicada |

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

Ver también [PRIVACY.md](PRIVACY.md).
