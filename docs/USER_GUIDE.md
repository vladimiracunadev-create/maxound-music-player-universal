# Manual de usuario · Maxound 0.1.0

El manual también está dentro de la aplicación, en español e inglés (sección **Manual de usuario**), y funciona sin conexión.

**Contenido:** [1. Primer inicio](#1-primer-inicio) · [2. Biblioteca](#2-biblioteca) · [3. Reproducción](#3-reproducción) · [4. Transiciones](#4-transiciones-entre-canciones) · [5. Velocidad y modos](#5-velocidad-bpm-y-modos) · [6. Historial](#6-historial-de-escucha) · [7. Temas y pantalla](#7-temas-visualización-y-pantalla-activa) · [8. Configuración](#8-configuración) · [9. Respaldo](#9-respaldo-y-acerca-de) · [10. Recuperación de errores](#10-recuperación-de-errores) · [11. Límites](#11-límites-prácticos)

---

## 1. Primer inicio

1. Abre Maxound:
   - **En el navegador:** la [versión publicada](https://vladimiracunadev-create.github.io/maxound-music-player-universal/) o, en local, `pnpm dev` y luego <http://localhost:4173>.
   - **En escritorio:** compila la edición Tauri según [RUST_DESKTOP.md](RUST_DESKTOP.md).
   - **En móvil:** compila Android o iOS según [MOBILE_SETUP.md](MOBILE_SETUP.md), o instala la PWA desde el navegador.
2. Pulsa **＋ Importar música** y elige archivos (o una carpeta, si tu navegador lo permite). En Android también puedes pulsar **Escanear**.
3. Selecciona una canción y pulsa reproducir.

> **Dónde quedan tus canciones.** En la PWA se guarda una copia local en el navegador; en escritorio se guarda solo la ruta del archivo original; en Android se usa la biblioteca del sistema; en iOS se copia al espacio de la app. **Conserva siempre tus originales:** el navegador puede borrar datos si se limpia el sitio o falta espacio.

Para instalar la PWA usa el menú del navegador (*Instalar Maxound* / *Añadir a pantalla de inicio*). Necesita HTTPS o `localhost`; no abras `index.html` como `file://`.

## 2. Biblioteca

- Navega por **Canciones, Álbumes, Artistas, Carpetas, Favoritos y Listas**.
- La **búsqueda** filtra títulos, artistas y álbumes sin importar tildes ni mayúsculas.
- El menú **⋯** de cada pista permite añadir a la cola o a una lista, marcar favorito, editar metadatos o retirarla de Maxound. **Retirar no borra el archivo original.**
- Editar metadatos cambia solo el índice de Maxound, nunca el archivo.
- Una lista vacía muestra las acciones para renombrar, eliminar o añadir canciones.
- En móvil, desliza la barra de navegación para llegar a Visualización, Historial, Configuración, Manual y Acerca de.

## 3. Reproducción

- Reproducir/pausa, anterior/siguiente, barra de posición, volumen, aleatorio (por canción o por álbum) y repetición.
- **Cola:** revisa y reordena lo que sonará.
- **Ecualizador:** siete bandas con *presets* y preamplificación contra saturación.
- **Controles del sistema:** teclas multimedia, pantalla de bloqueo y notificación cuando la plataforma lo permite.

### Contador de ejercicio

El reproductor muestra dos relojes:

- **Tiempo de la canción:** posición dentro de la pista actual.
- **Tiempo de ejercicio:** suma acumulada de reproducción. Sigue al cambiar de canción o lista, se pausa con la música y no suma los saltos de posición.

Pulsa **Reiniciar** al empezar un entrenamiento nuevo: el contador vuelve a cero sin detener la música. El valor se conserva al recargar, sin sumar el tiempo con la aplicación cerrada.

## 4. Transiciones entre canciones

Pulsa **♫ Normal** junto a la biblioteca o abre Configuración:

| Modo | Qué hace |
|---|---|
| Normal | Una canción tras otra. |
| Sin pausa | Precarga la siguiente y la inicia al terminar la actual. |
| Crossfade | Las dos canciones suenan a la vez durante 1–20 s: una baja y la otra sube. |

Elige curva **lineal** o **suave** y, si quieres, activa **eliminar silencios** al inicio y final (umbral en dBFS y duración mínima). El audio original nunca se modifica. La pausa detiene ambas pistas y el contador no duplica el solapamiento. Más detalle en [MIXING.md](MIXING.md).

## 5. Velocidad, BPM y modos

### Velocidad

Abre el control de velocidad en la barra de reproducción o en Configuración. Elige un valor o ajusta el deslizador entre **0,5× y 2×**. Con **Conservar tono** activado, voces y notas mantienen su altura; desactívalo para el efecto de cinta acelerada.

Cambiar la velocidad no reinicia la canción ni el contador. Diez segundos de pista a 1,25× son unos ocho segundos de escucha real.

### BPM

Si conoces el BPM de una pista, introdúcelo en **BPM original**: queda asociado a esa pista. Opcionalmente indica un **BPM objetivo** (por ejemplo, de 120 a 150 calcula 1,25×). Maxound no analiza el BPM automáticamente ni sincroniza los golpes entre canciones.

### Modos de escucha

Abre **Modos** en la barra inferior o en Configuración: **Simple, Ejercicio, Ejercicio veloz, Relajación o Mezcla continua**. Para crear uno propio, ajusta velocidad, tono, volumen, EQ, mezcla y repetición, y guarda con un nombre. Cambiar de modo no borra biblioteca, historial, listas ni contador, y no cambia tema, idioma ni privacidad. Tabla completa en [TEMPO_AND_MODES.md](TEMPO_AND_MODES.md).

## 6. Historial de escucha

En **Historial** verás título, artista/álbum, fecha y hora de inicio y el tiempo **realmente escuchado** de cada visita. Puedes buscar, paginar de 50 en 50, actualizar y **exportar JSON**.

- Escuchar 2 min, pausar 15 y escuchar otros 3 registra unos **5 min**, no 20.
- Saltar del minuto 3 al 35 **no** suma los 32 minutos saltados.
- Durante 3 s de crossfade ambas canciones registran su parte; el contador de ejercicio suma 3 s, no 6.

Desactivar **Registrar reproducciones** conserva los registros anteriores. **Borrar historial** pide confirmación y no borra música, listas, contador ni preferencias. Un cierre abrupto puede perder los últimos segundos.

## 7. Temas, visualización y pantalla activa

### Temas

En **Configuración → Temas visuales y animaciones** elige entre **16 diseños**: Clásico, Ejercicio, Ejercicio veloz, Ejercicio nocturno, Discoteca, Neón, Universo fractal, Psicodelia, Aurora, Océano, Retro 80, Vinilo, Estudio, Minimalista, Alto contraste y Cosmos. Tema visual, paleta clara/oscura y modo de escucha son ajustes independientes.

### Visualización

Abre **Visualización** en la navegación o pulsa **◉** en el reproductor. Muestra el tema, la canción, el contador (muy grande en los temas de ejercicio) y una de **11 visualizaciones** que reaccionan a la señal real: barras, espectro continuo, osciloscopio, circular, árbol fractal, espiral fractal, rejilla neón, cintas, LED, anillos y partículas. Puedes elegir intensidad, 12/20/30 fps, reducir o apagar la animación y usar pantalla completa si el sistema la permite. No hay destellos estroboscópicos ni se usa el micrófono.

### Pantalla activa

Pulsa **☀** o abre **Configuración → Pantalla activa**:

| Opción | Comportamiento |
|---|---|
| Sistema | Comportamiento habitual del equipo. |
| Mientras reproduzco | Mantiene la pantalla encendida mientras suena música; se libera al pausar. |
| Mientras Maxound está visible | La mantiene incluso en pausa, mientras la app esté en primer plano. |

El indicador muestra el estado real (activa, en espera, liberada o no disponible) y permite reintentar. No cambia el brillo ni el bloqueo del equipo, y puedes bloquearlo manualmente. En web requiere HTTPS o `localhost`.

### Formatos adicionales (escritorio)

Instala **FFmpeg y ffprobe** para abrir Opus, WMA, WavPack, APE, AC3 y otros. En Debian/Ubuntu/ChromeOS: `sudo apt install ffmpeg`; en macOS y Windows, desde un paquete de confianza y en el `PATH`. Reinicia Maxound y comprueba **Configuración → Formatos de audio**. No hace falta FFmpeg para MP3, FLAC, WAV, AIFF, AAC, ALAC u Ogg Vorbis.

## 8. Configuración

- **Apariencia:** español/inglés; oscuro/claro/sistema; tema visual; mostrar u ocultar el contador.
- **Escucha:** volumen, orden de la biblioteca, repetición, aleatorio, restaurar pista y posición, transición (modo, segundos, curva) y análisis de silencios (umbral, intervalo mínimo, máximo por borde); acceso al ecualizador.
- **Pantalla:** política de pantalla activa.
- **Privacidad:** activar o desactivar el historial.

Pulsa **Guardar configuración**. **Restablecer ajustes** pide confirmación y conserva biblioteca, historial y contador.

## 9. Respaldo y Acerca de

- **Exportar índice y listas** desde Biblioteca o desde *Respaldo de biblioteca* en Configuración. El JSON no contiene audio.
- **Exportar historial** por separado desde Historial.
- No hay migración automática entre la edición web y la de escritorio: cada una tiene su propio almacén.
- **Acerca de** muestra la versión, los créditos, la licencia y el motor y edición en uso.

## 10. Recuperación de errores

- **Una pista queda cargando:** pulsa el botón cuadrado **Cancelar carga** y elige otra. En escritorio, el botón indica que el motor se está preparando.
- **La biblioteca no inicia:** cierra otras pestañas de Maxound y pulsa **Reintentar inicio**. No borres tus datos.
- **Importación larga:** **Cancelar importación** evita procesar más archivos; los ya guardados permanecen.
- **Ventanas y diálogos:** se cierran con **×** o **Escape**. En la vista visual, el botón de pantalla completa también permite salir.
- **Error de códec o archivo no disponible:** elige otra pista. Los originales nunca se eliminan.

Más casos en [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

## 11. Límites prácticos

- El análisis de silencios en escritorio necesita duración conocida y búsqueda disponible; en web se limita a archivos de hasta 10 minutos y 24 MiB.
- En móvil, el EQ, el crossfade y las velocidades distintas de 1× usan el motor web; en modo Normal nativo el EQ web no se aplica.
- El historial de escritorio registra muestras entregadas al dispositivo aunque el volumen esté a cero. En web y móvil es una estimación por eventos, menos precisa en segundo plano.
- Las ediciones de escritorio y móvil se distribuyen como código fuente en 0.1.0; no hay instaladores firmados.
