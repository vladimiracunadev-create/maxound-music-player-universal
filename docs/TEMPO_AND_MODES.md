# Velocidad, BPM y modos de escucha

> Documento técnico de Maxound 0.7.0. Para el uso diario consulta el [manual de usuario](USER_GUIDE.md#9-velocidad-bpm-y-modos).

## 1. Tres conceptos distintos

- **Velocidad:** relación entre segundos del archivo y segundos reales de escucha. A 1,25× se consumen 1,25 s de canción por cada segundo de salida. Rango 0,5×–2× en pasos de 0,01×.
- **BPM:** pulsos por minuto. Si el tempo original es 120 BPM, a 1,25× el resultado teórico es 150 BPM. Maxound **no detecta** el BPM: el usuario introduce el valor original de cada pista.
- **Tono (pitch):** altura de los sonidos. Con *conservar tono* activado se cambia la duración sin transponer las notas a propósito; sin él, tono y tempo cambian juntos (efecto cinta).

La velocidad es global y se aplica a ambas pistas durante un crossfade. El BPM se guarda por pista. El *BPM objetivo* calcula la velocidad para la pista actual; como se redondea a pasos de 0,01×, puede quedar una pequeña diferencia. No hay *beatmatching*, detección de golpes ni mezcla sincronizada por compases.

## 2. Modos incluidos

| Modo | Velocidad | Transición | Recorte de bordes | Repetición | Contador visible |
|---|---:|---|---|---|---|
| Simple | 1,00× | Normal | No | No | No |
| Ejercicio | 1,00× | Suave, 6 s | Sí | Cola | Sí |
| Ejercicio veloz | 1,25× | Suave, 4 s | Sí | Cola | Sí |
| Relajación | 0,85× | Suave, 8 s | No | No | No |
| Mezcla continua | 1,00× | Suave, 10 s | Sí | Cola | Sí |

Los cinco activan la conservación de tono y desactivan el aleatorio; mantienen el volumen y el ecualizador actuales. Son propuestas editables, no prescripciones de entrenamiento.

### Modos personalizados

Se pueden guardar hasta **100 modos** con nombre, velocidad, tono, repetición, aleatorio, mezcla y recorte de bordes, contador, volumen, EQ y orden de biblioteca. Si cambias un ajuste del modo activo, la interfaz indica que está personalizado. Un modo **no** cambia idioma, tema visual, paleta, pantalla activa, privacidad ni volumen uniforme, y **no** reinicia el contador.

## 3. Implementación

### Escritorio (Rust)

Decodificación por bloques con Symphonia, remuestreo al formato de salida y procesamiento de tempo por deck:

- **WSOLA** (*Waveform Similarity Overlap-Add*) cuando se conserva el tono: ventanas solapadas, correlación estéreo y búsqueda local de forma de onda. Buffer limitado; nunca carga el archivo completo en memoria.
- **Varispeed** (interpolación) cuando el tono no se conserva.
- A 1× el flujo pasa sin estiramiento.
- La duración mostrada y las búsquedas usan la posición original del archivo.
- El contador y el historial cuentan las muestras de salida, así que reflejan tiempo real de escucha.

### Web

`HTMLMediaElement.playbackRate` y la propiedad de conservación de tono del navegador, aplicadas a ambos decks antes de reproducir. El historial divide el avance de posición por la velocidad vigente en cada intervalo.

### Móvil (Capacitor)

Se conserva la ruta nativa a 1× y se usa la ruta WebAudio para cualquier otra velocidad. Al cambiar de ruta se intenta recuperar la posición y el estado de reproducción.

## 4. Persistencia

Ajustes, modos y BPM manual se guardan localmente (SQLite en escritorio, IndexedDB en web). Los archivos de música nunca se modifican.

## 5. Límites conocidos

- No es calidad profesional de DJ o de producción: el estiramiento puede introducir artefactos, sobre todo en los extremos del rango o con material complejo.
- En web la calidad depende de la implementación de cada navegador.
- No se han medido batería ni memoria en dispositivos físicos.
