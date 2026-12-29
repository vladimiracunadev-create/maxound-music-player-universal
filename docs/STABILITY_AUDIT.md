# Auditoría de estabilidad · 0.1.0 y 0.2.0

> Revisión de robustez realizada antes de publicar Maxound 0.1.0 (diciembre de 2026). Objetivo: que ningún flujo termine en un callejón sin salida o en una espera sin recuperación, sin perder funciones ni datos. Distingue lo corregido y probado de lo revisado solo estáticamente.

## 1. Recuperación y cancelación

| Prioridad | Problema | Corrección | Evidencia |
|---|---|---|---|
| Alta | Una lista vacía ocultaba renombrar y eliminar | Acciones visibles siempre y acceso directo a añadir canciones | Reproducido en Chromium; corregido |
| Alta | Pulsar reproducir sin pista actual podía ignorar la cola explícita | Se usa primero la cola si existe | Reproducido en Chromium; corregido |
| Alta | Una precarga o promesa de reproducción sin respuesta podía bloquear la mezcla | Tiempo límite, generación de carga y limpieza de decks | Pruebas de mezcla con audio simulado |
| Alta | Cancelar durante la carga podía activar una pista obsoleta | `AbortController` en la app y generaciones en el motor | Prueba de carga detenida y resultado tardío |
| Alta | Una apertura fallida de IndexedDB quedaba en caché | Se invalida la conexión fallida, se reintenta y se acotan las operaciones | Prueba de apertura bloqueada, reintento y `versionchange` |
| Alta | Canal de comandos Rust saturado podía bloquear al emisor | `try_send`, aviso de saturación y limpieza del dispositivo | Prueba Rust |
| Alta | La lectura de FFmpeg podía esperar indefinidamente | Hilo lector, canal acotado, tiempo límite y terminación del hijo | Pruebas Rust |
| Alta | La importación de escritorio retenía el mutex del catálogo durante hashes y análisis | Conexión SQLite independiente en tarea bloqueante | Revisión de código |
| Media | Carátulas o BPM retrasaban el transporte | No se esperan antes de reproducir; resultados tardíos no sobrescriben otra pista | Revisión de código |
| Media | Importación web larga sin salida | *Cancelar importación*, conservando lo ya guardado | Revisión de código |
| Media | Diálogos largos podían ocultar el cierre o los errores | Cabecera fija, área desplazable, Escape | Revisión de código |
| Media | Permiso de pantalla o señal visual sin respuesta | Tiempos límite y estado "no disponible" honesto | Prueba de permiso que no responde |
| Media | Varias operaciones de añadir canciones podían pisarse | Operación serializada y persistida antes de actualizar | Revisión de código |

## 2. Revisión de código previa a la publicación — interfaz web

| Archivo | Defecto | Escenario | Corrección |
|---|---|---|---|
| `www/app.js` | Fuga de URL de carátulas | Al cambiar de pista sin carátula en caché, la vista principal y la mini creaban dos `blob:` y una nunca se revocaba | Una sola carga en curso por pista (`artLoads`) y revisión de caché antes de crear la URL |
| `www/app.js` | El observador de carátulas retenía filas eliminadas | Cada búsqueda dejaba hasta 100 filas desconectadas observadas o en cola | Se desconecta el observador y se vacía la cola antes de re-renderizar |
| `www/app.js`, `www/i18n.js` | Textos en español con la interfaz en inglés | "Visualización", "Mezclando" y el estado de transición no se traducían | Entradas de diccionario y uso de `tr()` |
| `www/app.js` | Controles sin nombre accesible | Lectores de pantalla anunciaban campos sin etiqueta | `aria-label` en nombre de lista, búsqueda, modo de mezcla y *presets* de EQ |
| `www/app.js` | Promesa sin `catch` al restaurar posición | Rechazo no gestionado si la búsqueda inicial fallaba | `.catch` |
| `www/sw.js` | Módulos desactualizados *offline* | Solo se refrescaban las navegaciones; un arranque sin red podía mezclar `index.html` nuevo con módulos viejos | Se refresca en caché cada archivo del *shell* servido con éxito |
| `scripts/serve.mjs` | Servidor permisivo | Aceptaba cualquier método, HEAD devolvía cuerpo, URL mal formadas daban 404, faltaban tipos MIME | Solo GET/HEAD (405 en el resto), 400 para URL inválidas, `Content-Length`, más MIME, mensaje claro si el puerto está ocupado |

Mejoras añadidas: CSP en `index.html` (con `'wasm-unsafe-eval'` para el módulo DSP), mensaje `<noscript>` bilingüe, `apple-touch-icon`, y `scripts/check.mjs` ampliado para verificar la precarga *offline*, las referencias locales y la versión única. Nueva prueba `tests/web-shell.test.mjs`.

## 3. Revisión de código previa a la publicación — motor Rust

| Archivo | Defecto | Escenario | Corrección |
|---|---|---|---|
| `rust/native/src/decoder.rs` | Un archivo malformado provocaba un *panic* dentro de Symphonia | Un WAV con `sample_rate = 0` en su cabecera mataba el hilo del motor (todas las órdenes siguientes fallaban) o abortaba toda la importación | Las llamadas a Symphonia se aíslan con `catch_unwind` y el fallo se convierte en error, lo que además permite probar con FFmpeg. El perfil *release* usa ahora `unwind` para que la protección cubra también las CLI |
| `rust/native/src/decoder.rs` | División por cero con frecuencia de origen 0 | Duración calculada con división entera por cero o remuestreador que nunca avanza | Se rechaza `sample_rate = 0` y se ignora una base de tiempo nula |
| `rust/native/src/library.rs` | Reimportar un archivo movido fallaba por `UNIQUE(path)` | Mover `a.wav` encima de `b.wav` dejaba la pista rota para siempre | Se elimina la fila obsoleta y se repara la ruta en una sola transacción |
| `rust/native/src/library.rs` | Importación por cambio de contenido sin transacción | Si fallaba el `INSERT`, se perdía la fila borrada | `DELETE` + `INSERT` dentro de una transacción |
| `rust/native/src/library.rs` | Rutas no UTF-8 guardadas con pérdida | Se almacenaba una ruta con `U+FFFD` que nunca volvía a abrirse | Se rechazan con un error por archivo |
| `rust/native/src/history.rs` | Poda O(n) por *frame* | Tras 32 768 visitas en una sesión (repetir una pista corta durante horas), cada *frame* recorría la lista y provocaba cortes | Poda por lotes con el mismo límite de memoria |
| `rust/core/src/dsp.rs` | Ganancias NaN | Un fundido de longitud cero llegado por WebAssembly devolvía NaN, que WebAudio rechaza | NaN se trata como fundido completado |
| `rust/native/src/bin/*.rs` | CLI frágiles | Argumentos no UTF-8 provocaban *panic*; un render fallido dejaba un WAV truncado; el límite RIFF de 4 GiB se comprobaba al final | `args_os`, borrado del archivo parcial y comprobación durante el bucle |

Resultado: **29/29 pruebas Cargo** (6 nuevas para estos casos) y compilación **sin advertencias** en todas las combinaciones de *features*. El callback de CPAL se revisó y sigue libre de asignaciones y bloqueos; la invocación de FFmpeg no admite inyección de argumentos (rutas canónicas absolutas, listas blancas de protocolos y formatos, procesos hijo siempre terminados).

Pendientes conocidos del motor: la apertura de la siguiente pista ocurre en el hilo que alimenta el ring, por lo que una pista lenta (o un sondeo FFmpeg) puede producir un corte en la transición; un error de decodificación en la pista siguiente detiene la cola; la búsqueda del historial compara mayúsculas no ASCII de forma parcial.

## 4. Revisión previa a la publicación — escritorio, móvil e integración continua

| Área | Refuerzo aplicado |
|---|---|
| `src-tauri/tauri.conf.json` | CSP ampliada: `'wasm-unsafe-eval'` para el módulo DSP, `base-uri 'self'`, `form-action 'none'`, `frame-ancestors 'none'`, `frame-src 'none'` |
| `src-tauri/capabilities/default.json` | Sin permisos de JavaScript para el núcleo ni los *plugins*: la WebView solo invoca los comandos `rust_*` propios; la selección de archivos ocurre en Rust |
| Android (`MaxoundNativePlugin.java`, `PlaybackService.java`) | Permiso `POST_NOTIFICATIONS` solicitado en Android 13+ junto al de música; `PendingIntent` con `FLAG_IMMUTABLE`; liberación de `MediaPlayer` y del receptor de auriculares al destruir el servicio |
| iOS (`MaxoundNativePlugin.swift`) | Interrupciones de `AVAudioSession` con reanudación controlada; acceso con `startAccessingSecurityScopedResource` a los archivos elegidos; llamadas de interfaz y reproductor en el hilo principal; pantalla activa liberada al pasar a segundo plano |
| `scripts/install-native.mjs` | Idempotente por entrada: no duplica permisos, servicios ni `UIBackgroundModes`; mensajes claros si falta el proyecto o si `MainActivity` ya define `onCreate` |
| Workflows | `permissions: contents: read`, grupos de concurrencia, tiempos límite, caché de Cargo y compilación de escritorio con `--locked` |

La aplicación Tauri requiere Rust 1.92+ por sus dependencias actuales; su compilación se verifica en GitHub Actions (ver [VALIDATION.md](VALIDATION.md)). (Estado en 0.1.0; desde 0.2.0 el APK de Android se compila en CI. Falta probarlo en teléfonos y compilar iOS.)

## 4 bis. Revisión de 0.2.0 — interfaz móvil y recorrido de todas las pantallas

| Problema | Causa | Corrección |
|---|---|---|
| En el celular el tiempo quedaba fuera de la pantalla y había elementos superpuestos | Barra del reproductor de altura fija (214 px) que no crecía con la letra grande del sistema | Altura medida con `ResizeObserver` en `--bar`; el contenido reserva exactamente ese espacio |
| La parte superior quedaba bajo la barra de estado | Android 15 dibuja las apps de borde a borde | Márgenes de `WindowInsets` en la WebView y `env(safe-area-inset-*)` en CSS |
| Al abrir ventanas el usuario «quedaba atrapado» | El botón Atrás cerraba la app en lugar de la ventana | Evento `backButton` nativo, guardia de historial en el navegador y cierre al tocar fuera |
| El gesto Atrás a veces devolvía a Canciones | Carrera entre el `history.back()` propio y un nuevo `pushState` | Contador de `popstate` esperados; el navegador solo cierra capas, nunca cambia de sección |
| Se perdían canciones al añadirlas rápido a una lista | Los toques se descartaban mientras se guardaba el anterior | Cola de promesas en orden, con respuesta visual inmediata |
| «1 canciones», «1 carpetas» | Sufijo plural fijo | `countLabel()` con singular y plural por idioma |
| Favoritos vacío ofrecía «Importar música» | Estado vacío genérico | Mensaje propio con «Ver canciones» |
| Botones de ventana sin aspecto de botón | Botones secundarios sin borde | Borde y fondo en ventanas y estados vacíos |

## 5. Riesgos residuales

- La cancelación inmediata es web; una operación nativa de disco puede quedar retenida por el sistema operativo.
- FFmpeg limita su espera por bloque y por inspección, pero el sistema puede retener un proceso en E/S irrecuperable.
- La pantalla activa depende del permiso y la política de cada sistema.
- La CSP no se ha probado aún dentro de builds Tauri y Capacitor reales.
- Repetir en navegadores y dispositivos reales: lista vacía, carga cancelada, diálogo largo, pantalla completa, idioma, crossfade, conservación de datos y actualización de la PWA.

## 6. Cómo reproducir

```bash
pnpm check && pnpm test && pnpm rust:test
cargo check --manifest-path src-tauri/Cargo.toml
```

Para navegador: instala Chromium y Playwright para Python, ejecuta `pnpm dev` y lanza `tests/smoke_*.py` según las instrucciones de cada archivo.
