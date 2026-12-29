# Temas visuales, visualización, pantalla activa y formatos de audio

> Documento técnico de Maxound 0.7.0. Para el uso diario consulta el [manual de usuario](USER_GUIDE.md#11-visualización-temas-y-skins).

## 1. Ajustes separados

- **Modo de escucha:** velocidad, repetición, crossfade, EQ y visibilidad del contador según el modo activo. Un modo no cambia el tema visual o la política de pantalla.
- **Tema visual:** paleta de acentos, disposición de la vista de visualización y animación predeterminada. La paleta clara/oscura/del sistema permanece separada. Seleccionar un tema no altera la reproducción, el contador acumulado ni los archivos.
- **Skin:** viste el reproductor como un aparato (ver [§2.1](#21-skins)). Tiene su propia paleta, que se superpone al tema visual mientras está activa; con «Ninguna» (por defecto) manda el tema.
- **Pantalla activa:** solicitud de mantener el display encendido, independiente de tema y perfil.

## 2. Temas incluidos

| Tema | Disposición | Visualización predeterminada |
|---|---|---|
| Clásico | Clásica | Desactivada |
| Ejercicio | Reloj grande de ejercicio | Barras |
| Ejercicio veloz | Reloj grande de ejercicio | Circular |
| Ejercicio nocturno | Reloj grande de ejercicio | Osciloscopio |
| Discoteca | Club | Circular |
| Neón | Club | Rejilla neón |
| Universo fractal | Club | Árbol fractal |
| Psicodelia | Club | Espiral fractal |
| Aurora | Clásica | Cintas de ondas |
| Océano | Clásica | Osciloscopio |
| Retro 80 | Estudio | LED |
| Vinilo | Estudio | Anillos |
| Estudio | Estudio | Espectro continuo |
| Minimalista | Minimal | Desactivada |
| Alto contraste | Minimal | Osciloscopio |
| Cosmos | Club | Campo de partículas |

La vista Visualización se abre desde el botón ◉ del reproductor o el menú. Desde Configuración se puede sobrescribir la visualización automática por cualquiera de los 11 tipos o desactivarla. La intensidad afecta solo a la representación, jamás al volumen ni al procesamiento de sonido; calidad 12/20/30 fps (objetivos máximos, dependientes de rendimiento). Desactivar animación continua reduce la frecuencia de actualización y elimina la rotación autónoma; también se respeta la preferencia de movimiento reducido del sistema. Los temas de discoteca no incorporan destellos estroboscópicos. La pantalla completa depende de la disponibilidad de Fullscreen API; la vista sigue siendo utilizable sin ella.

### Modos y colores por visualización

Desde 0.4.0 cada visualización guarda su **modo** y su **paleta** en `preferences.visualStyles[tipo]` (`www/themes.js`: `PALETTES`, `visualModes`, `visualStyle`). Los valores desconocidos se descartan al cargar.

| Modo | Qué hace | Dónde está disponible |
|---|---|---|
| Principal | El dibujo de siempre | Todas |
| Espejo | Simétrico respecto al centro | Barras, LED, espectro continuo |
| Picos brillantes | Barras con brillo y marcas de pico que caen despacio | Barras, LED |
| Neón | Resplandor (`shadowBlur`) proporcional a la energía | Espectro, circular, fractales, osciloscopio, cintas, anillos, espiral, rejilla, partículas |
| Estela | Desvanece el cuadro anterior (`destination-out`) en lugar de borrarlo | Osciloscopio, cintas, anillos, espiral, rejilla, partículas |
| Relleno | Contorno cerrado y relleno translúcido | Espectro circular |
| Bosque | Tres árboles en vez de uno | Árbol fractal |

Las paletas son degradados lineales de dos tonos (Arcoíris usa seis). «Del tema» toma `--vis-a` y `--vis-b` del tema activo. Ningún modo produce destellos: la estela y el neón solo suavizan.

### Señal visual

Rust: FFT radix-2 de 2.048 muestras con ventana Hann, 32 bandas aproximadamente logarítmicas, 96 muestras de onda y pico. La señal se calcula en el worker sobre la mezcla después del DSP y antes de la salida, nunca en el callback CPAL. La latencia visual no es sincronización exacta: la muestra puede adelantarse el tamaño del buffer de salida. Se suspende el cálculo si no está visible la vista de visualización. La interfaz consulta la señal a una frecuencia acotada. No se almacena audio analizado ni se requiere acceso al micrófono.

Web: AnalyserNode después de la ganancia de salida; FFT de 2.048, 32 bandas y onda reducida. La visualización no conecta una segunda ruta a los altavoces, solo una rama de análisis. Se desconecta fuera de la vista. Las curvas geométricas y fractales reaccionan a energía/frecuencias, no simulan música cuando no hay señal. Si no hay señal, la vista lo explica («Esperando el audio…» o, en Android, «Sin datos de audio del reproductor de Android» con **Activar visualización real**).

Capacitor Android/iOS: el modo nativo normal se conserva para no comprometer reproducción y control de segundo plano. No se captura audio mediante micrófono ni se solicita permiso de grabación para obtener frecuencias. Activa opcionalmente WebAudio visual en móvil si quieres espectro/fractales; puede impedir reproducir determinados formatos nativos o degradar segundo plano. En una pista incompatible durante el cambio de ruta normal se intenta recuperar la reproducción nativa; no se promete la misma fiabilidad con la pantalla bloqueada.

### 2.1. Skins

Implementación en `www/devices.js`. Cada skin es una cara SVG dibujada en dos tamaños (`mini`, 132×56, para la barra del reproductor; `stage`, 360×140, sobre la lista) y una paleta CSS en `style.css` bajo `:root[data-device="…"]`.

| Skin | Paleta (acento) | Partes animadas | Qué las mueve |
|---|---|---|---|
| Hi-Fi 80 (`hifi80`) | Verde LCD `#a8e05f` | Tiempo, barra de avance, dos agujas (bajos y agudos), luces SEÑAL y PLAY | Avance; agujas con la media de las bandas bajas y altas de la FFT |
| Tocadiscos (`turntable`) | Ámbar `#e3b04b` | Vinilo, brazo | Giro de 200°/s (33⅓ rpm) solo al reproducir; brazo de 4° a 22° según el avance |
| Casete (`cassette`) | Coral `#f08a5d` | Dos carretes, radio de cinta | Radio con `√(1−p)` y `√p`; velocidad angular inversa al radio, como una cinta real |
| Radio de válvulas (`valve`) | Ámbar cálido `#f0b85a` | Aguja del dial, brillo del dial, ojo mágico | Avance; apertura del ojo con el pico de la señal |

- **Señal real o reposo:** las agujas y el ojo leen la misma señal que Visualización (`AnalyserNode` en web, FFT de Rust en escritorio). Al elegir Hi-Fi 80 o Radio de válvulas se pide esa señal igual que la vista de visualización (`Engine.setVisual`); en Android con reproducción nativa no hay señal y quedan en reposo con la luz SEÑAL apagada, salvo que *WebAudio visual en móvil* esté activo (entonces la canción siguiente suena con el motor web y entrega la señal). No se simula movimiento.
- **Coste:** 24 fps mientras suena con animación y 2 fps en pausa o con movimiento reducido; se detiene con la pestaña oculta o si la cara no está en pantalla. Con movimiento reducido o *Animación continua* desactivada no hay giro, pero el tiempo y el avance se actualizan.
- **Vistas:** en pantallas anchas, Sencilla muestra `stage`, Completa `mini` en la barra y Avanzada ambas; por debajo de 700 px se usa solo `stage` sobre la lista y el botón ◧ pasa junto al selector de vista. `stage` se oculta en las vistas especiales (Configuración, Historial, Manual, Acerca de y Visualización).
- **Preferencia:** `device` (`none` por defecto); un valor desconocido vuelve a `none`. Cambiar de skin solo reescribe atributos y estilos: no toca el motor de audio, la cola ni la posición.

## 3. Mantener la pantalla activa

| Política | Comportamiento |
|---|---|
| Sistema | No se solicita mantener encendida; el sistema conserva su comportamiento habitual. |
| Mientras reproduzco | Solicita mientras Maxound está visible y hay reproducción activa; se libera al pausar, terminar o dejar la vista de la aplicación. |
| Mientras Maxound está visible | Solicita también cuando la música está en pausa, hasta cerrar, minimizar/ocultar o desactivar. |

La solicitud no es una modificación global del brillo, configuración de bloqueo ni tiempo de espera. No desbloquea el equipo, ni reactiva físicamente la pantalla apagada, ni impide que presiones el botón de bloqueo. Políticas de energía/batería/administración pueden prevalecer. Una pantalla despierta más tiempo puede consumir más batería: usa la opción que prefieras y desactívala al terminar.

El botón ☀ abre el diálogo rápido; el estado también aparece en Configuración. «Activa» significa que la API aceptó la solicitud, no una medición de la luminosidad del panel. En espera, pendiente, liberada y no disponible distinguen las situaciones restantes. Se reintenta al recuperar visibilidad y al seleccionar explícitamente reintentar. No se mantiene un bucle agresivo de reintentos si la política del sistema deniega.

| Plataforma | Implementación |
|---|---|
| Web/PWA | navigator.wakeLock.request('screen'); HTTPS/localhost y documento visible. |
| Android Capacitor | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON en Activity, sin permiso de micrófono o cambio global. |
| iOS Capacitor | UIApplication.isIdleTimerDisabled en hilo principal; se desactiva al perder actividad. |
| Windows Tauri | SetThreadExecutionState(ES_CONTINUOUS + ES_DISPLAY_REQUIRED) en hilo GUI; liberación explícita. |
| macOS Tauri | caffeinate -d -w PID vinculado al proceso y terminado al liberar. |
| Linux Tauri | GTK Application.inhibit con IDLE, depende del escritorio/gestor de sesión. |

Estas rutas nativas son código fuente todavía no validado en dispositivos físicos; en Chromium headless la API indicó que no estaba disponible. La aplicación informa el estado real de solicitud en lugar de afirmar que el display está encendido. Los tests automatizan concesión, pausa, retorno, liberación externa, denegación y carreras asíncronas mediante adaptadores simulados.

## 4. Formatos de audio

La extensión solo identifica un candidato a importación; no asegura compatibilidad con el contenedor, códec, perfil, canales, DRM o archivo concreto.

### Motor Rust incorporado (sin FFmpeg)

- MPEG Audio Layer I/II/III (MP1/MP2/MP3, MPA).
- PCM WAV/AIFF, FLAC, AAC y ALAC en contenedores admitidos, Ogg Vorbis.
- Extensiones de contenedores candidatas como WAVE/BWF/RF64, M4B/M4A/MP4, ADTS y AIFC se intentan según formato real. No todos los subtipos de estos contenedores tienen decodificador integrado.

### Ampliación opcional con FFmpeg + ffprobe

Si Symphonia no consigue abrir un formato/códec, Maxound intenta las herramientas locales instaladas. Debian/Ubuntu/ChromeOS (Crostini):

```bash
sudo apt update
sudo apt install ffmpeg
ffmpeg -version
ffprobe -version
```

En otras plataformas utiliza paquetes confiables, verifica que ambos comandos estén en PATH y reinicia Maxound; el resultado de detección se muestra en Configuración. No se incluye un binario de FFmpeg, ni descarga automática, ni servicio remoto. Se usa el ejecutable que el sistema local encuentre.

| Familias candidatas adicionales | Ejemplos |
|---|---|
| Opus/Speex | .opus, .ogg, .webm, .spx |
| Windows Media | .wma, .asf |
| Lossless adicionales | .ape (Monkey's Audio), .wv (WavPack), .tta |
| Contenedores | .caf, .mka, .mkv, .webm, .3gp, .3g2 |
| Dolby y otros | .ac3, .eac3, .dts |
| DSD/otros | .dsf, .dff, .au, .snd, .amr, .awb, .mpc, .ra, .voc |

La lista es de intentos permitidos, no certificación de todos los decodificadores. El FFmpeg concreto puede carecer de códecs. No se admiten listas, manifestaciones de streaming ni formatos DRM. Se restringen protocolos a archivos locales y pipes, y los demultiplexores a contenedores de audio/multimedia seleccionados. Se invoca sin shell y sin argumentos controlados por la etiqueta musical. ffprobe tiene análisis acotado de 12 s y salida de 64 KiB; la decodificación transmite PCM estéreo de 32 bits flotantes por un pipe con buffer de 32 KiB, sin crear archivos temporales de música. Los originales nunca se alteran. FFmpeg se cierra al terminar, cambiar de pista o buscar. Los metadatos básicos se leen desde ffprobe; arte embebido mediante el fallback no se incorpora todavía. El seek es por tiempo del demultiplexor; la duración reportada puede diferir ligeramente por padding/codec delay.

### Pruebas con fixtures sintéticos

Durante el desarrollo se codificaron tonos de 2 segundos y se renderizaron a WAV mediante Maxound: MP2, AIFF, ALAC en M4A, Vorbis en OGG, Opus, WebM/Opus, WMA, WavPack, TTA, AC3, CAF/PCM y AU/PCM. Todos produjeron audio, de aproximadamente 2 s. No se ha medido calidad de audio física ni se afirma haber probado APE, DSD, DTS, Speex, AMR u otros formatos candidatos. El repositorio incluye una prueba de integración de seis formatos (`rust/native/tests/extended_audio.rs`, se omite si FFmpeg no está instalado), decodificación, búsqueda y comprobación de bytes originales.

### Web y móvil

El selector admite extensiones candidatas adicionales y audio/*; el navegador comprueba el códec real al cargar metadatos y rechaza errores explícitos. Un timeout no prueba compatibilidad; puede requerir intento de reproducción. Los navegadores y MediaPlayer/AVAudioPlayer dependen de OS, versión y decodificadores; no usan FFmpeg de escritorio. La app no convierte los originales ni garantiza reproducción de todas las extensiones.
