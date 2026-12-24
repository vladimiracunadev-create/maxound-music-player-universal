# Manual de usuario · Maxound 0.2.0

El manual también está dentro de la aplicación, en español e inglés (sección **Manual de usuario**), y funciona sin conexión. Las capturas de este documento son de la versión 0.2.0, con canciones de demostración generadas para la ocasión.

**Contenido:** [1. Primer inicio](#1-primer-inicio) · [2. La pantalla principal](#2-la-pantalla-principal) · [3. Biblioteca](#3-biblioteca) · [4. Reproducción y cola](#4-reproducción-y-cola) · [5. Menú de canción y metadatos](#5-menú-de-canción-y-metadatos) · [6. Listas](#6-listas-de-reproducción) · [7. Transiciones](#7-transiciones-entre-canciones) · [8. Velocidad, BPM y modos](#8-velocidad-bpm-y-modos) · [9. Ecualizador](#9-ecualizador) · [10. Visualización y temas](#10-visualización-y-temas) · [11. Pantalla activa](#11-pantalla-activa) · [12. Historial](#12-historial-de-escucha) · [13. Configuración](#13-configuración) · [14. Respaldo de biblioteca](#14-respaldo-de-biblioteca) · [15. Manual y Acerca de](#15-manual-y-acerca-de) · [16. Volver atrás y cerrar ventanas](#16-volver-atrás-y-cerrar-ventanas) · [17. Recuperación de errores](#17-recuperación-de-errores) · [18. Límites](#18-límites-prácticos)

---

## 1. Primer inicio

1. Abre Maxound. Los pasos para cada sistema están en [INSTALLATION.md](INSTALLATION.md) y en las notas de cada [release](https://github.com/vladimiracunadev-create/maxound-music-player-universal/releases/latest):
   - **Navegador (cualquier equipo):** <https://vladimiracunadev-create.github.io/maxound-music-player-universal/>. Puedes instalarla con *Instalar* o *Añadir a pantalla de inicio*.
   - **Escritorio:** instalador de Windows, macOS o Linux (en Chromebook, el `.deb` dentro de Linux).
   - **Android:** el APK de prueba de la release.
2. Pulsa **＋ Importar música** y elige archivos (o una carpeta, si tu navegador lo permite). En Android también puedes pulsar **Escanear**.
3. Toca una canción para reproducirla.

> **Dónde quedan tus canciones.** En la edición web se guarda una copia local en el navegador. En escritorio solo se guarda la ruta del archivo original. Android usa la biblioteca del sistema y iOS copia el archivo al espacio de la app. **Conserva siempre tus originales:** el navegador puede borrar datos si se limpia el sitio o falta espacio.

## 2. La pantalla principal

<table><tr>
<td width="34%" align="center"><img src="img/screenshots/movil-canciones.jpg" alt="Pantalla principal en el celular" width="260"><br><sub>Celular</sub></td>
<td align="center"><img src="img/screenshots/escritorio-canciones.jpg" alt="Pantalla principal en escritorio" width="100%"><br><sub>Escritorio</sub></td>
</tr></table>

| Zona | Celular | Escritorio |
|---|---|---|
| **Navegación** | Barra superior deslizable: Canciones, Álbumes, Artistas, Carpetas, Favoritos, Listas, Visualización, Historial, Configuración, Manual y Acerca de | Columna izquierda, con Ecualizador y Biblioteca al final |
| **Búsqueda e importación** | Bajo la navegación | Arriba, en el centro |
| **Contenido** | Centro de la pantalla | Centro |
| **Cola** | Botón **≡** del reproductor | Columna derecha siempre visible (en pantallas medianas, botón **≡**) |
| **Reproductor** | Abajo, en cuatro filas: contador · canción y accesos rápidos · controles y posición · velocidad y modo | Abajo, en dos filas |

En el reproductor del celular, **◖))** silencia, **⚙** abre Configuración y **≡** muestra la cola. En la última fila, **1×** abre la velocidad, **Modo** los modos de escucha, **◉** la visualización y **☀** la pantalla activa.

La barra del reproductor se adapta a su contenido. Si usas letra grande en el sistema, crece en vez de cortar el tiempo o la barra de posición, y el contenido nunca queda debajo de ella. En teléfonos con muesca o barra de gestos se respetan los márgenes del sistema.

<table><tr>
<td width="50%" align="center"><img src="img/screenshots/movil-horizontal.jpg" alt="Celular en horizontal" width="100%"><br><sub>Celular en horizontal: el contador y los accesos rápidos comparten fila</sub></td>
<td align="center"><img src="img/screenshots/tableta-biblioteca.jpg" alt="Tableta" width="260"><br><sub>Tableta</sub></td>
</tr></table>

## 3. Biblioteca

<table><tr>
<td align="center"><img src="img/screenshots/movil-albumes.jpg" alt="Álbumes" width="200"><br><sub>Álbumes</sub></td>
<td align="center"><img src="img/screenshots/movil-album-detalle.jpg" alt="Detalle de álbum" width="200"><br><sub>Detalle de un álbum</sub></td>
<td align="center"><img src="img/screenshots/movil-artistas.jpg" alt="Artistas" width="200"><br><sub>Artistas</sub></td>
<td align="center"><img src="img/screenshots/movil-carpetas.jpg" alt="Carpetas" width="200"><br><sub>Carpetas</sub></td>
</tr></table>

- **Canciones** muestra todas las pistas. Ordénalas por título, artista, álbum y pista, recientes o duración.
- **Álbumes, Artistas y Carpetas** agrupan las pistas. Toca una tarjeta para ver su contenido y **← Volver** para regresar.
- La **búsqueda** filtra por título, artista y álbum sin importar tildes ni mayúsculas.
- **♫ Normal** abre las transiciones ([sección 7](#7-transiciones-entre-canciones)) y **⇄ Álbumes** mezcla por álbumes completos.

### Favoritos

<table><tr>
<td align="center"><img src="img/screenshots/movil-favoritos-vacio.jpg" alt="Favoritos vacío" width="220"><br><sub>Sin favoritos todavía</sub></td>
<td align="center"><img src="img/screenshots/movil-favoritos.jpg" alt="Favoritos" width="220"><br><sub>Con favoritos</sub></td>
<td align="center"><img src="img/screenshots/escritorio-favoritos.jpg" alt="Favoritos en escritorio" width="420"><br><sub>Escritorio</sub></td>
</tr></table>

Toca **♡** junto a una canción, o en el reproductor, para marcarla. El corazón se rellena (**♥**) y la canción aparece en **Favoritos**. Vuelve a tocarlo para quitarla.

## 4. Reproducción y cola

<table><tr>
<td width="34%" align="center"><img src="img/screenshots/movil-cola.jpg" alt="Cola en el celular" width="260"><br><sub>Cola en el celular</sub></td>
<td align="center"><img src="img/screenshots/escritorio-lista-detalle.jpg" alt="Cola en escritorio" width="100%"><br><sub>En escritorio, la cola está siempre a la derecha</sub></td>
</tr></table>

- Controles: aleatorio **⇄**, anterior **⏮**, reproducir/pausa, siguiente **⏭** y repetición **↻** (desactivada, toda la cola o una canción).
- Arrastra la **barra de posición** para moverte dentro de la canción. El tiempo transcurrido queda a la izquierda y la duración a la derecha.
- **Cola:** muestra la canción actual y las siguientes. **×** quita una pista y **Limpiar** vacía la cola. En el celular se cierra con **×** o con el botón **Atrás** del teléfono.
- Las teclas multimedia, la pantalla de bloqueo y la notificación funcionan cuando la plataforma lo permite.

### Contador de ejercicio

El reproductor muestra dos relojes:

- **Tiempo de la canción:** posición dentro de la pista actual.
- **Tiempo de ejercicio:** suma acumulada de reproducción. Sigue al cambiar de canción o de lista, se pausa con la música y no suma los saltos de posición.

Pulsa **Reiniciar** al empezar un entrenamiento nuevo: el contador vuelve a cero sin detener la música. El valor se conserva al recargar, pero no suma el tiempo con la aplicación cerrada. Puedes ocultarlo en Configuración.

## 5. Menú de canción y metadatos

<table><tr>
<td align="center"><img src="img/screenshots/movil-ventana-menu-cancion.jpg" alt="Menú de canción" width="240"><br><sub>Menú ⋯ de una canción</sub></td>
<td align="center"><img src="img/screenshots/movil-ventana-editar-metadatos.jpg" alt="Editar metadatos" width="240"><br><sub>Editar metadatos</sub></td>
<td align="center"><img src="img/screenshots/escritorio-ventana-menu-cancion.jpg" alt="Menú en escritorio" width="420"><br><sub>Escritorio</sub></td>
</tr></table>

El botón **⋯** de cada canción abre su menú:

- **Reproducir ahora** o **Añadir a la cola**.
- **Agregar a una lista** existente o nueva.
- **Editar metadatos:** título, artista, álbum, artista del álbum, carpeta, pista, disco, género y año. Solo cambia el índice de Maxound, **nunca el archivo**.
- **Quitar de la biblioteca:** retira la pista de Maxound. **No borra el archivo original.**

## 6. Listas de reproducción

<table><tr>
<td align="center"><img src="img/screenshots/movil-listas.jpg" alt="Listas vacías" width="190"><br><sub>Sin listas</sub></td>
<td align="center"><img src="img/screenshots/movil-ventana-nueva-lista.jpg" alt="Nueva lista" width="190"><br><sub>Nueva lista</sub></td>
<td align="center"><img src="img/screenshots/movil-ventana-anadir-canciones.jpg" alt="Añadir canciones" width="190"><br><sub>Añadir canciones</sub></td>
<td align="center"><img src="img/screenshots/movil-lista-detalle.jpg" alt="Lista con canciones" width="190"><br><sub>Lista terminada</sub></td>
</tr></table>

1. En **Listas** pulsa **＋ Nueva lista**, escribe el nombre y pulsa **Guardar**.
2. Abre la lista y pulsa **Añadir canciones**. Cada canción que tocas se agrega al instante, desaparece de la lista de opciones y el contador **Añadidas** lo confirma. Puedes tocar varias seguidas, rápido: todas se guardan en orden. Usa el buscador para encontrarlas y **Terminar** para cerrar.
3. Desde la lista puedes **Reproducir lista**, **Renombrar**, **Eliminar lista** (no borra las canciones) o quitar pistas desde su menú **⋯**.

## 7. Transiciones entre canciones

<table><tr>
<td align="center"><img src="img/screenshots/movil-ventana-transiciones.jpg" alt="Transiciones" width="240"><br><sub>Celular</sub></td>
<td align="center"><img src="img/screenshots/escritorio-ventana-transiciones.jpg" alt="Transiciones en escritorio" width="460"><br><sub>Escritorio</sub></td>
</tr></table>

Pulsa **♫ Normal** junto a la biblioteca o abre **Biblioteca → Transiciones musicales**:

| Modo | Qué hace |
|---|---|
| Normal | Una canción tras otra. |
| Sin pausa | Precarga la siguiente y la inicia al terminar la actual. |
| Crossfade | Las dos canciones suenan a la vez durante 1–20 s: una baja y la otra sube. |

En Crossfade eliges la duración y la curva (**lineal** o **suave**). Con **Omitir silencios** se saltan los silencios del principio y del final. El audio original nunca se modifica, la pausa detiene ambas pistas y el contador no cuenta dos veces el solapamiento. Más detalle en [MIXING.md](MIXING.md).

## 8. Velocidad, BPM y modos

<table><tr>
<td align="center"><img src="img/screenshots/movil-ventana-velocidad.jpg" alt="Velocidad y BPM" width="240"><br><sub>Velocidad y BPM</sub></td>
<td align="center"><img src="img/screenshots/movil-ventana-modos.jpg" alt="Modos de escucha" width="240"><br><sub>Modos de escucha</sub></td>
<td align="center"><img src="img/screenshots/escritorio-ventana-velocidad.jpg" alt="Velocidad en escritorio" width="420"><br><sub>Escritorio</sub></td>
</tr></table>

### Velocidad

Pulsa **1×** en el reproductor. Elige un valor predefinido o mueve el deslizador entre **0,5× y 2×** y pulsa **Aplicar**. Con **Conservar tono original** las voces mantienen su altura; desactívalo para el efecto de cinta acelerada. Cambiar la velocidad no reinicia la canción ni el contador.

### BPM

Si conoces el BPM de una pista, escríbelo en **BPM original**: queda asociado a esa pista. Indica un **BPM objetivo** y pulsa **Calcular velocidad** (de 120 a 150 BPM resulta 1,25×). Maxound no detecta el BPM automáticamente ni sincroniza los golpes entre canciones.

### Modos de escucha

Pulsa **Modo** en el reproductor: **Simple, Ejercicio, Ejercicio veloz, Relajación o Mezcla continua**. Para crear uno propio, ajusta velocidad, tono, volumen, ecualizador, mezcla y repetición y pulsa **Guardar ajustes actuales como modo**. Cambiar de modo no borra biblioteca, historial, listas ni contador, y no cambia tema, idioma ni privacidad. Tabla completa en [TEMPO_AND_MODES.md](TEMPO_AND_MODES.md).

## 9. Ecualizador

<table><tr>
<td align="center"><img src="img/screenshots/movil-ventana-ecualizador.jpg" alt="Ecualizador" width="240"><br><sub>Celular</sub></td>
<td align="center"><img src="img/screenshots/escritorio-ventana-ecualizador.jpg" alt="Ecualizador en escritorio" width="460"><br><sub>Escritorio</sub></td>
</tr></table>

Siete bandas, de 60 Hz a 12 kHz, con ajustes predefinidos (Plano, Graves, Vocal, Acústico y Rock) y preamplificación contra la saturación. En escritorio se abre desde **Ecualizador**, en la columna izquierda. En el celular, desde **Configuración → Abrir ecualizador** o **Biblioteca → Ecualizador**.

## 10. Visualización y temas

<table><tr>
<td align="center"><img src="img/screenshots/movil-visualizacion.jpg" alt="Visualización en el celular" width="240"><br><sub>Espectro, tema Clásico</sub></td>
<td align="center"><img src="img/screenshots/escritorio-visualizacion-club.jpg" alt="Tema Discoteca" width="460"><br><sub>Tema Discoteca, espectro circular</sub></td>
</tr><tr>
<td align="center"><img src="img/screenshots/movil-tema-claro.jpg" alt="Tema claro" width="240"><br><sub>Apariencia clara</sub></td>
<td align="center"><img src="img/screenshots/escritorio-visualizacion-neon.jpg" alt="Tema Neón" width="460"><br><sub>Tema Neón, barras de frecuencia</sub></td>
</tr></table>

- **Visualización** (en la navegación o con **◉**) muestra la canción, un contador grande y una de **11 visualizaciones** que reaccionan a la señal real: barras, espectro continuo, osciloscopio, circular, árbol fractal, espiral fractal, rejilla neón, cintas, LED, anillos y partículas. **Pantalla completa** amplía la vista.
- En **Configuración → Temas visuales y animaciones** eliges entre **16 diseños**: Clásico, Ejercicio, Ejercicio veloz, Ejercicio nocturno, Discoteca, Neón, Universo fractal, Psicodelia, Aurora, Océano, Retro 80, Vinilo, Estudio, Minimalista, Alto contraste y Cosmos. También eliges la visualización, su intensidad y su fluidez (12, 20 o 30 fps).
- La apariencia **clara, oscura o del sistema** es independiente del tema visual.
- No hay destellos estroboscópicos y nunca se usa el micrófono.

<p align="center"><img src="img/screenshots/escritorio-tema-claro.jpg" alt="Escritorio en apariencia clara" width="80%"><br><sub>Escritorio en apariencia clara</sub></p>

## 11. Pantalla activa

<p align="center"><img src="img/screenshots/movil-ventana-pantalla-activa.jpg" alt="Pantalla activa" width="240"></p>

Pulsa **☀** en el reproductor o abre **Configuración → Pantalla activa**:

| Opción | Comportamiento |
|---|---|
| Sistema | Comportamiento habitual del equipo. |
| Mientras reproduzco | Mantiene la pantalla encendida mientras suena música y la libera al pausar. |
| Mientras Maxound esté visible | La mantiene incluso en pausa, mientras la app esté en primer plano. |

El indicador muestra el estado real (activa, en espera, liberada o no disponible). **Reintentar solicitud** vuelve a pedirla. No cambia el brillo y puedes bloquear el equipo manualmente. En web requiere HTTPS o `localhost`.

## 12. Historial de escucha

<table><tr>
<td align="center"><img src="img/screenshots/movil-historial.jpg" alt="Historial" width="240"><br><sub>Historial</sub></td>
<td align="center"><img src="img/screenshots/movil-ventana-borrar-historial.jpg" alt="Borrar historial" width="240"><br><sub>Confirmación de borrado</sub></td>
<td align="center"><img src="img/screenshots/escritorio-historial.jpg" alt="Historial en escritorio" width="420"><br><sub>Escritorio</sub></td>
</tr></table>

Cada visita registra título, artista y álbum, fecha y hora de inicio y el tiempo **realmente escuchado**. Puedes buscar, paginar de 50 en 50, **Actualizar** y **Exportar JSON**.

- Escuchar 2 min, pausar 15 y escuchar otros 3 registra unos **5 min**, no 20.
- Saltar del minuto 3 al 35 **no** suma los 32 minutos saltados.
- Durante 3 s de crossfade ambas canciones registran su parte, pero el contador de ejercicio suma 3 s, no 6.

**Borrar historial** pide confirmación y no borra música, listas, contador ni preferencias. Desactivar **Registrar reproducciones** conserva los registros anteriores.

## 13. Configuración

<table><tr>
<td align="center"><img src="img/screenshots/movil-configuracion.jpg" alt="Configuración" width="200"><br><sub>Modos, apariencia e idioma</sub></td>
<td align="center"><img src="img/screenshots/movil-configuracion-2.jpg" alt="Configuración (continuación)" width="200"><br><sub>Pantalla y escucha</sub></td>
<td align="center"><img src="img/screenshots/movil-ventana-restablecer.jpg" alt="Restablecer" width="200"><br><sub>Restablecer ajustes</sub></td>
<td align="center"><img src="img/screenshots/escritorio-configuracion.jpg" alt="Configuración en escritorio" width="360"><br><sub>Escritorio</sub></td>
</tr></table>

- **Modos de escucha:** aplicar o gestionar modos.
- **Apariencia e idioma:** español o inglés; oscuro, claro o sistema; mostrar u ocultar el contador.
- **Temas visuales y animaciones:** tema, visualización, intensidad, calidad y animación continua.
- **Pantalla activa:** la política de la [sección 11](#11-pantalla-activa).
- **Escucha y reproducción:** velocidad, tono, volumen, orden, repetición, aleatorio, restaurar la última pista, transiciones, silencios y acceso al ecualizador.
- **Formatos de audio:** qué códecs reconoce el motor en uso.
- **Privacidad:** activar o desactivar el historial.

Pulsa **Guardar configuración** para aplicar los cambios. **Restablecer ajustes** pide confirmación y conserva biblioteca, listas, historial y contador.

### Formatos adicionales (escritorio)

Instala **FFmpeg y ffprobe** para abrir Opus, WMA, WavPack, APE, AC3 y otros. En Debian, Ubuntu o ChromeOS: `sudo apt install ffmpeg`. En macOS y Windows, instálalo desde un paquete de confianza y déjalo en el `PATH`. Reinicia Maxound y comprueba **Configuración → Formatos de audio**. MP3, FLAC, WAV, AIFF, AAC, ALAC y Ogg Vorbis no necesitan FFmpeg.

## 14. Respaldo de biblioteca

<table><tr>
<td align="center"><img src="img/screenshots/movil-ventana-biblioteca.jpg" alt="Biblioteca local" width="240"><br><sub>Celular</sub></td>
<td align="center"><img src="img/screenshots/escritorio-ventana-biblioteca.jpg" alt="Biblioteca en escritorio" width="460"><br><sub>Escritorio</sub></td>
</tr></table>

En escritorio, abre **Biblioteca** en la columna izquierda. En el celular, abre **Configuración → Respaldo de biblioteca**.

- **Exportar índice y listas (JSON)** guarda el catálogo, los metadatos editados y las listas. **No incluye el audio.**
- **Restaurar índice y listas (JSON)** los recupera en el mismo tipo de edición.
- **Solicitar almacenamiento persistente** pide al navegador que no borre la biblioteca cuando falte espacio.
- El historial se exporta aparte, desde **Historial**. No hay migración automática entre la edición web y la de escritorio.

## 15. Manual y Acerca de

<table><tr>
<td align="center"><img src="img/screenshots/movil-manual.jpg" alt="Manual" width="240"><br><sub>Manual integrado</sub></td>
<td align="center"><img src="img/screenshots/movil-acerca-de.jpg" alt="Acerca de" width="240"><br><sub>Acerca de</sub></td>
<td align="center"><img src="img/screenshots/escritorio-acerca-de.jpg" alt="Acerca de en escritorio" width="420"><br><sub>Escritorio</sub></td>
</tr></table>

**Manual de usuario** resume este documento dentro de la app, sin conexión. **Acerca de** muestra la versión, la fecha, los créditos, la licencia y el motor y la edición que estás usando: útil para reportar un problema.

## 16. Volver atrás y cerrar ventanas

<table><tr>
<td align="center"><img src="img/screenshots/movil-tema-claro-ventana.jpg" alt="Ventana en el celular" width="240"><br><sub>En el celular, las ventanas suben desde abajo</sub></td>
<td align="center"><img src="img/screenshots/escritorio-ventana-modos.jpg" alt="Ventana en escritorio" width="460"><br><sub>En escritorio aparecen centradas</sub></td>
</tr></table>

Nunca quedas atrapado en una ventana:

- **×** arriba a la derecha, siempre visible aunque el contenido sea largo.
- **Tocar fuera** de la ventana (en la zona oscurecida).
- **Escape** en el teclado.
- **Botón o gesto Atrás** del teléfono o del navegador.

El botón **Atrás** de Android sigue este orden: primero cierra la ventana o la cola abierta, después vuelve de un álbum o lista a su sección, luego de cualquier sección a **Canciones** y, por último, deja Maxound en segundo plano **sin detener la música**.

## 17. Recuperación de errores

- **Una pista queda cargando:** pulsa **Cancelar carga** y elige otra.
- **La biblioteca no inicia:** cierra otras pestañas de Maxound y pulsa **Reintentar inicio**. No borres tus datos.
- **Importación larga:** **Cancelar importación** detiene el proceso y conserva los archivos ya guardados.
- **Error de códec o archivo no disponible:** elige otra pista. Los originales nunca se eliminan.

Más casos en [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

## 18. Límites prácticos

- En escritorio, el análisis de silencios necesita que la duración sea conocida y que el archivo admita búsqueda. En web se limita a archivos de hasta 10 minutos y 24 MiB.
- En Android, el ecualizador, el crossfade y las velocidades distintas de 1× usan el motor web dentro de la app. En modo Normal nativo el ecualizador web no se aplica.
- En escritorio, el historial registra lo enviado al dispositivo de audio aunque el volumen esté a cero. En web y móvil es una estimación por eventos, menos precisa en segundo plano.
- Los instaladores de escritorio y el APK de Android no están firmados: es normal un aviso del sistema la primera vez ([INSTALLATION.md](INSTALLATION.md)).

---

<sub>Las capturas se regeneran con `node --experimental-websocket scripts/screenshots.mjs` (requiere Chrome y `pnpm serve`). El script recorre todas las pantallas y ventanas y revisa el diseño en cada una: desbordes, controles fuera de pantalla, textos cortados y ventanas que no caben.</sub>
