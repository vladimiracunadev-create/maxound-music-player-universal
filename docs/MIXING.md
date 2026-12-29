# Transiciones musicales: diseño e investigación

> Documento técnico de Maxound 0.5.0. Para el uso diario consulta el [manual de usuario](USER_GUIDE.md#8-transiciones-entre-canciones).

<p align="center"><img src="img/crossfade.svg" alt="Curvas de crossfade suave y lineal entre una pista saliente y una entrante" width="900"></p>

## 1. Modos

| Modo | Funcionamiento |
|---|---|
| **Normal** | Reproducción secuencial. En móvil conserva el motor nativo (MediaPlayer / AVAudioPlayer). |
| **Sin pausa** | Precarga la siguiente pista y la inicia al terminar la actual. En web no hay superposición intencional y puede existir un pequeño retardo de decodificación; en escritorio el motor Rust enlaza las muestras. |
| **Crossfade** | La pista entrante empieza hasta *T* segundos antes del final efectivo de la saliente (1–20 s). Durante *T* **ambas suenan de verdad**: la saliente baja y la entrante sube. |

**Omitir silencios** es una opción independiente: calcula límites de reproducción para los extremos silenciosos. No modifica el archivo, no elimina graves ni recorta silencios internos. Viene desactivada.

**Con un toque (0.4.0):** la fila *Transición* de Visualización y de la vista Avanzada aplica Normal, Sin pausa o Crossfade de 3, 5, 8 o 12 s con la misma ruta que la ventana (`setMix` en `www/app.js`). Con el motor nativo de Android el cambio rige desde la próxima canción.

## 2. Curvas

- **Lineal:** `g_in = u`, `g_out = 1 − u`.
- **Suave (smoothstep):** `g_in = u²(3 − 2u)`, `g_out = 1 − g_in`.

En ambos casos las ganancias complementarias suman 1, para evitar el aumento coherente de amplitud de dos señales superpuestas. Las curvas están escritas en Rust (`maxound-core`) y se compilan a WebAssembly (`www/dsp.wasm`, < 1 KB) para que web y escritorio usen exactamente la misma fórmula; si WebAssembly no está disponible, se usa una implementación JavaScript equivalente verificada por pruebas.

*T* se limita a la mitad de la duración efectiva de cada pista para proteger pistas breves. El fundido no es sincronización por BPM ni *beatmatching*: puede no casar ritmos o tonalidades. La igualación de sonoridad la hace el volumen uniforme (sección 5).

**Ejemplo:** dos canciones de 4:00 y 5:00 con 6 s superpuestos dan 8:54 de escucha efectiva. El contador de ejercicio cuenta una sola vez los 6 s de mezcla. Si pausas, se pausan ambos decks. *Reiniciar* solo afecta al reloj acumulado.

## 3. Detección de silencios

- RMS por ventanas de 20 ms, máximo entre canales, umbral en dBFS, intervalo quieto mínimo y margen de seguridad de 60 ms.
- **Web:** decodificación temporal a 8 kHz en un `OfflineAudioContext`, solo con duración conocida hasta 600 s y archivos de hasta 24 MiB. Se guardan únicamente los límites calculados en una caché pequeña en memoria.
- **Escritorio:** se revisan hasta 10 s en cada extremo (configurable internamente de 1 a 20 s) usando búsqueda en el demultiplexor, sin decodificar el archivo entero.
- La reproducción siempre usa el audio original a su calidad original.
- Si el análisis falla, el archivo es incompatible, la duración es desconocida o el archivo es largo, se omite la detección y el audio queda íntegro. El crossfade no depende de este análisis.

**Recomendación conservadora:** −55 dBFS, 0,3 s de silencio mínimo, máximo 10 s por extremo. El umbral es dBFS RMS, no nivel acústico real: valores más altos recortan tramos más suaves.

## 4. Implementación por motor

### Web / PWA

Hasta dos `HTMLAudioElement`. Cada deck conecta su `MediaElementAudioSourceNode` a una ganancia propia que alimenta un bus común con EQ, preamplificador y volumen maestro. Se precarga un único candidato de la cola, nunca la lista completa. Las URL temporales se revocan al descartar o terminar la pista. El fundido usa curvas de `AudioParam`. El cursor de la cola apunta a la pista entrante desde el inicio de la transición y el indicador muestra ambos títulos. Si la precarga falla o no responde a tiempo, se vuelve al avance normal.

### Escritorio (Rust)

El solapamiento y la duración se calculan por *frames* de salida: dos pistas de 10 s mezcladas durante 3 s producen exactamente 17 s de salida y 17 s de contador. Ver [RUST_DESKTOP.md](RUST_DESKTOP.md).

### Móvil

En modo Normal con archivos nativos se mantiene MediaPlayer / AVAudioPlayer. Los modos de mezcla usan dos elementos WebAudio dentro de la WebView: Android convierte la URI de MediaStore con `Capacitor.convertFileSrc` e iOS expone solo la ruta de un archivo verificado dentro del sandbox. Con pantalla bloqueada o aplicación suspendida se requieren pruebas en dispositivo real; ver [MOBILE_SETUP.md](MOBILE_SETUP.md).

## 5. Volumen uniforme

Normalización de sonoridad **activa por defecto** (`mix.normalize`: `track` | `album` | `off`; `mix.targetLufs`: −18, −16, −14 o −12). No es un compresor ni un AGC: cada pista recibe **una ganancia fija** calculada una vez, así que su dinámica interna no cambia.

**Medición** — Sonoridad integrada según ITU-R BS.1770-4 / EBU R128: filtro de ponderación K (*shelf* de +4 dB sobre ~1,7 kHz y paso alto de ~38 Hz, coeficientes calculados para cualquier frecuencia de muestreo), bloques de 400 ms con 75 % de solapamiento, compuerta absoluta de −70 LUFS y relativa de −10 LU. También se guarda el pico de muestra.

| Motor | Dónde se mide | Dónde se guarda | Cómo se aplica |
|---|---|---|---|
| Escritorio | `rust/core/src/loudness.rs`, hilo de fondo con su propia conexión SQLite, decodificando a 44,1 kHz | tabla `loudness(id, lufs, peak)` | `Deck` multiplica cada *frame* por la ganancia (`player.rs`, `level_gain`) |
| Web | `www/loudness.js`: `decodeAudioData` a 16 kHz (8 kHz en archivos muy largos, para no pasar de ~64 MB) | campo `loudness` de la pista en IndexedDB | ganancia del deck en WebAudio; sin grafo, solo atenuación con `audio.volume` |
| Android (modo Normal) | igual que la web, leyendo el archivo con `convertFileSrc` | igual que la web | `MediaPlayer.setVolume` para bajar y `LoudnessEnhancer` para subir |

**Ganancia** — `ganancia_dB = referencia − LUFS`, limitada a **+6 dB** y, si sube, a que el pico quede en **−1 dBFS** como máximo. En la web el pico medido a baja frecuencia de muestreo lleva 1 dB extra de margen. En modo **álbum** se usa la media de energía de las pistas medidas del mismo álbum y artista (`10·log10(media(10^(L/10)))`), como ReplayGain.

**ReplayGain** — En la web se leen `TXXX:REPLAYGAIN_TRACK_GAIN/PEAK` de los MP3; con referencia de −18 LUFS, `LUFS = −18 − ganancia`.

**Cuándo cambia** — La ganancia se fija al cargar cada pista. Un cambio de ajuste o una medición nueva se aplican desde la pista siguiente, nunca a mitad de una canción. En crossfade, las curvas de fundido se multiplican por la ganancia de cada deck.

**Prueba de referencia** — EBU Tech 3341: un seno de 1 kHz a −23 dBFS mide −23,0 LUFS (pruebas en `loudness.rs` y `tests/loudness.test.mjs`, a 8, 16, 44,1 y 48 kHz).

## 6. Presupuesto de memoria

- No se decodifica la lista completa: dos elementos y un candidato.
- El análisis de silencio tiene límites de duración y tamaño.
- En Rust, como máximo dos decodificadores activos y buffers de 256 *frames* por deck.

## 7. Referencias consultadas

- AIMP para PC, funciones: <https://aimp.ru/?do=features&os=windows> — distingue efectos de mezcla, fundidos, pausa entre pistas, normalización y supresión de silencio.
- AIMP v4.60, notas del desarrollador: <https://aimp.ru/blogs/?language=en&p=805> — parametriza umbral de señal silenciosa y duración mínima.
- AIMP Android v4.50, notas: <https://aimp.ru/blogs/?p=1612> — distingue *gapless* de eliminación de silencio.
- Capacitor, utilidades JavaScript: <https://capacitorjs.com/docs/basics/utilities> — puente de URL de recursos locales.

Estas referencias sirven para comparar funciones, no implican que Maxound replique una implementación interna de terceros. No se copió código, arte ni interfaz.

## 8. Cómo probarlo

- `pnpm test` evalúa curvas, límites de análisis y una simulación controlada de dos decks.
- `pnpm rust:test` verifica la mezcla por *frames* en el núcleo Rust.
- Navegador real: `pnpm dev`, Playwright para Python, Chromium y FFmpeg; luego `python tests/smoke_mixing.py`.
- Prueba manual: dos MP3 propios, crossfade de 6 s, comprobar que ambas pistas suenan sin corte y probar pausa, cambio de pista y reinicio del contador.
