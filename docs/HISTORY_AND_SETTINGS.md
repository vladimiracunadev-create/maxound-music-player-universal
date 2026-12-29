# Historial, preferencias e idiomas

> Documento técnico de Maxound 0.7.0. Para el uso diario consulta el [manual de usuario](USER_GUIDE.md#13-historial-de-escucha).

## 1. Qué se guarda y dónde

| Dato | Web / PWA y Capacitor | Escritorio Rust (Tauri) |
|---|---|---|
| Índice de canciones, listas, favoritos | IndexedDB `maxound-library-v1` | SQLite en el directorio de datos de la aplicación |
| Audio | Copia local dentro de IndexedDB (web) · MediaStore / sandbox (móvil) | **No se copia**: se guarda la ruta del original |
| Historial de escucha | Almacén `history` con índice `startedAt` | Tabla `history` con índice temporal |
| Preferencias | `settings/preferences` | Tabla clave-valor |
| Estado de reproducción (pista, posición, cola) | `settings/state` | Tabla clave-valor |
| Contador de ejercicio | `localStorage` con puntos de control | SQLite |

Cada edición tiene su propio almacén local. No hay sincronización entre equipos ni servicios remotos.

### Esquema IndexedDB

La base `maxound-library-v1` usa la versión de esquema **2**. La rutina de actualización es aditiva: crea solo los almacenes que falten y el índice `history.startedAt`; nunca recrea la base ni elimina registros. El historial se actualiza por identificador de visita.

### Esquema SQLite

La tabla `history` y su índice se crean de forma idempotente; en 0.5.0 se añade del mismo modo la tabla `loudness(id, lufs, peak)` del volumen uniforme; el catálogo y la tabla clave-valor conservan su esquema. Cada fila guarda: identificador de visita, identificador de pista, título, artista, álbum, inicio, última muestra y número de *frames* con su frecuencia de muestreo. Los *frames* se convierten a milisegundos al consultar. Las consultas son paginadas. Los registros se conservan aunque se retire la pista de la biblioteca.

## 2. Cómo se mide el tiempo escuchado

### Escritorio (Rust)

- `Visits` asigna un identificador a cada visita en el hilo de render; durante un crossfade el solapamiento lleva ambos identificadores y el identificador se conserva al buscar posición.
- `Stamped` transporta los identificadores por el ring de audio.
- `Batch` acumula conteos por visita en el callback de CPAL y envía una estructura pequeña al ring de eventos: **sin SQLite, sin asignaciones dinámicas y sin mutex en el callback**.
- El *worker* contabiliza solo los *frames* entregados realmente a la salida. El ring de historial es acotado y expone un contador de pérdidas si se satura.
- Cada 5 s, al pausar y al cerrar, los deltas se consolidan en SQLite dentro de una transacción con recuperación ante error.
- Al borrar el historial cambia una "generación" interna, de modo que los registros en vuelo no reaparecen.
- Un cierre forzado puede perder los *frames* pendientes desde el último punto de control.

### Web y móvil

`ListeningHistory` observa el avance del medio y el estado audible de cada deck:

- suma diferencias positivas de posición acotadas por tiempo monotónico;
- ignora saltos señalizados (búsquedas) y diferencias desproporcionadas;
- divide el avance por la velocidad de reproducción vigente en cada intervalo;
- mantiene el mismo identificador de visita durante las pausas;
- durante un crossfade mide cada deck por separado;
- solo escribe si hubo avance real.

El puente Capacitor usa los estados que entrega el plugin nativo. Si el sistema suspende por completo los eventos, la precisión no equivale a la del motor Rust.

### Ejemplos

- Escuchar 2 min, pausar 15 min y escuchar 3 min registra unos **5 min**.
- Saltar del minuto 3 al 35 **no suma** los 32 minutos saltados.
- Con 3 s de crossfade cada pista registra su parte; el contador de ejercicio suma **3 s, no 6**.

## 3. Privacidad del historial

- Se activa por defecto y se guarda solo en el equipo.
- *Registrar reproducciones* puede desactivarse en Configuración; los registros anteriores se conservan.
- *Borrar historial* pide confirmación y no toca música, listas, contador ni preferencias.
- *Exportar JSON* genera un archivo con los registros; no incluye audio. La importación de historial todavía no está disponible.

## 4. Preferencias

Se guardan por edición y se aplican al iniciar:

- **Apariencia:** vista (Sencilla, Completa o Avanzada), idioma, paleta clara/oscura/sistema, tema visual, skin (`device`: `none` por defecto, `hifi80`, `turntable`, `cassette` o `valve`), visibilidad del contador.
- **Escucha:** volumen, orden de biblioteca, aleatorio, repetición, restaurar pista y posición, transición, segundos, curva, recorte de silencios (umbral, duración mínima y máxima por borde), velocidad y conservación de tono, volumen uniforme (`mix.normalize`) y nivel de referencia (`mix.targetLufs`).
- **Pantalla:** política de pantalla activa.
- **Privacidad:** registro de historial.

*Restablecer ajustes* pide confirmación y conserva biblioteca, historial y contador. Al abrir la aplicación se restaura la selección y la posición solo si está permitido, y **nunca se inicia audio sin una acción del usuario**.

## 5. Idiomas

Español por defecto e inglés como alternativa, para etiquetas, mensajes y el manual integrado. Los nombres de canciones, artistas y listas, y los mensajes de error que vienen del sistema o de dependencias, se muestran en su idioma original. La paleta clara/oscura usa los mismos *tokens* CSS: no hay dos interfaces distintas.
