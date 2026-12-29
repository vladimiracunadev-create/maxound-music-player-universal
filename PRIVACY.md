# Privacidad

**Resumen:** Maxound no recoge, envía ni comparte ningún dato. Todo se queda en tu equipo.

## Qué datos maneja y dónde quedan

| Dato | Dónde se guarda | ¿Sale del equipo? |
|---|---|---|
| Archivos de música | Web: copia en IndexedDB del navegador · Escritorio: no se copian (solo la ruta) · Android: biblioteca del sistema · iOS: sandbox de la app | **No** |
| Metadatos y carátulas | IndexedDB o SQLite local | **No** |
| Listas, favoritos, cola | IndexedDB o SQLite local | **No** |
| Historial de escucha | IndexedDB o SQLite local | **No** |
| Sonoridad medida de cada canción (volumen uniforme) | IndexedDB o SQLite local | **No** |
| Preferencias y contador | IndexedDB, `localStorage` o SQLite local | **No** |

## Qué no hace Maxound

- No requiere cuenta ni registro.
- No incluye analítica, telemetría, publicidad ni rastreadores.
- No hace peticiones de red a servidores propios ni de terceros (la CSP lo impide).
- No usa el micrófono: las visualizaciones analizan la señal que reproduce la propia app.
- No modifica tus archivos originales.

## Versión publicada en GitHub Pages

GitHub sirve los archivos estáticos de la aplicación y, como cualquier servidor web, puede registrar datos técnicos de la conexión (por ejemplo, la dirección IP) según la [declaración de privacidad de GitHub](https://docs.github.com/es/site-policy/privacy-policies/github-general-privacy-statement). Una vez cargada, la aplicación funciona localmente: **tu música, tu biblioteca y tu historial nunca se envían a GitHub**.

## Permisos por plataforma

| Plataforma | Permiso | Para qué |
|---|---|---|
| Android | Música y audio (`READ_MEDIA_AUDIO`) | Escanear tu biblioteca |
| Android | Notificaciones | Controles de reproducción |
| Android | Servicio en primer plano y WakeLock | Reproducir y escanear sin cortes |
| iOS | Archivos que eliges en el selector | Importar canciones |
| Web | Pantalla activa (opcional) | Mantener la pantalla encendida |

## Tus controles

- Desactivar el historial en **Configuración → Historial y privacidad**.
- Borrar el historial (con confirmación) en **Historial**.
- Exportar tus datos en JSON (índice, listas e historial).
- Eliminar todo: borra los datos del sitio en el navegador o desinstala la app.

## Contacto

Dudas sobre privacidad: abre un [issue](https://github.com/vladimiracunadev-create/maxound-music-player-universal/issues) o, si es sensible, usa el [reporte privado](https://github.com/vladimiracunadev-create/maxound-music-player-universal/security/advisories/new).
