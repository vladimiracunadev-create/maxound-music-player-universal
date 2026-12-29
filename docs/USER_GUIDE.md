# Manual de usuario · Maxound 0.7.0

El manual también está dentro de la aplicación, en español e inglés (sección **Manual de usuario**), y funciona sin conexión. Las capturas de este documento son de la versión 0.6.0, con canciones de demostración generadas para la ocasión. Hay una versión en PDF para descargar desde la [página del producto](https://vladimiracunadev-create.github.io/maxound-music-player-universal/#manual) y en cada [release](https://github.com/vladimiracunadev-create/maxound-music-player-universal/releases/latest).

**Contenido:** [1. Primer inicio](#1-primer-inicio) · [2. La pantalla principal](#2-la-pantalla-principal) · [3. Las tres vistas](#3-las-tres-vistas) · [4. Biblioteca](#4-biblioteca) · [5. Reproducción y cola](#5-reproducción-y-cola) · [6. Menú de canción y metadatos](#6-menú-de-canción-y-metadatos) · [7. Listas de reproducción](#7-listas-de-reproducción) · [8. Transiciones entre canciones](#8-transiciones-entre-canciones) · [9. Velocidad, BPM y modos](#9-velocidad-bpm-y-modos) · [10. Ecualizador y audífonos](#10-ecualizador-y-audífonos) · [11. Visualización, temas y skins](#11-visualización-temas-y-skins) · [12. Pantalla activa](#12-pantalla-activa) · [13. Historial de escucha](#13-historial-de-escucha) · [14. Configuración](#14-configuración) · [15. Respaldo de biblioteca](#15-respaldo-de-biblioteca) · [16. Manual y Acerca de](#16-manual-y-acerca-de) · [17. Volver atrás y cerrar ventanas](#17-volver-atrás-y-cerrar-ventanas) · [18. Recuperación de errores](#18-recuperación-de-errores) · [19. Límites prácticos](#19-límites-prácticos)

---

## 1. Primer inicio

1. Abre Maxound. Los pasos para cada sistema están en [INSTALLATION.md](INSTALLATION.md) y en las notas de cada [release](https://github.com/vladimiracunadev-create/maxound-music-player-universal/releases/latest):
   - **Navegador (cualquier equipo):** abre la [página del producto](https://vladimiracunadev-create.github.io/maxound-music-player-universal/) y pulsa **Abrir la app** (dirección directa: <https://vladimiracunadev-create.github.io/maxound-music-player-universal/app/>). Puedes instalarla con *Instalar* o *Añadir a pantalla de inicio*.
   - **Escritorio:** instalador de Windows, macOS o Linux (en Chromebook, el `.deb` dentro de Linux).
   - **Android:** el APK de prueba de la release.
2. Pulsa **＋ Importar música** y elige archivos (o una carpeta, si tu navegador lo permite). En Android también puedes pulsar **Escanear**.
3. Toca una canción para reproducirla.

### Bienvenida

La primera vez que abres Maxound aparece una bienvenida de **11 pantallas cortas**: cómo empezar, carpetas por niveles, orden de escucha, las tres vistas, skins, visualización, volumen uniforme, transiciones, velocidad y ejercicio, ecualizador e historial, y privacidad y respaldo. Pulsa **Siguiente**, **Anterior** o **Saltar**. Para volver a verla: **Manual de usuario → Ver bienvenida** o **Configuración → Apariencia e idioma → Ver bienvenida otra vez**. Si ya usabas una versión anterior, se muestra una vez para presentar las novedades.

<table><tr>
<td align="center"><img src="img/screenshots/movil-bienvenida-1.jpg" alt="Bienvenida: cómo empezar" width="150"><br><sub>1. Cómo empezar</sub></td>
<td align="center"><img src="img/screenshots/movil-bienvenida-2.jpg" alt="Bienvenida: carpetas por niveles" width="150"><br><sub>2. Carpetas por niveles</sub></td>
<td align="center"><img src="img/screenshots/movil-bienvenida-3.jpg" alt="Bienvenida: en orden o aleatorio" width="150"><br><sub>3. En orden o aleatorio</sub></td>
<td align="center"><img src="img/screenshots/movil-bienvenida-4.jpg" alt="Bienvenida: tres vistas" width="150"><br><sub>4. Tres vistas</sub></td>
</tr><tr>
<td align="center"><img src="img/screenshots/movil-bienvenida-5.jpg" alt="Bienvenida: skins" width="150"><br><sub>5. Skins</sub></td>
<td align="center"><img src="img/screenshots/movil-bienvenida-6.jpg" alt="Bienvenida: visualización" width="150"><br><sub>6. Visualización</sub></td>
<td align="center"><img src="img/screenshots/movil-bienvenida-7.jpg" alt="Bienvenida: volumen uniforme" width="150"><br><sub>7. Volumen uniforme</sub></td>
<td align="center"><img src="img/screenshots/movil-bienvenida-8.jpg" alt="Bienvenida: transiciones" width="150"><br><sub>8. Transiciones</sub></td>
</tr><tr>
<td align="center"><img src="img/screenshots/movil-bienvenida-9.jpg" alt="Bienvenida: velocidad y ejercicio" width="150"><br><sub>9. Velocidad y ejercicio</sub></td>
<td align="center"><img src="img/screenshots/movil-bienvenida-10.jpg" alt="Bienvenida: ecualizador e historial" width="150"><br><sub>10. Ecualizador e historial</sub></td>
<td align="center"><img src="img/screenshots/movil-bienvenida-11.jpg" alt="Bienvenida: privado y con respaldo" width="150"><br><sub>11. Privado y con respaldo</sub></td>
</tr></table>

> **Dónde quedan tus canciones.** En la edición web se guarda una copia local en el navegador. En escritorio solo se guarda la ruta del archivo original. Android usa la biblioteca del sistema y iOS copia el archivo al espacio de la app. **Conserva siempre tus originales:** el navegador puede borrar datos si se limpia el sitio o falta espacio.

## 2. La pantalla principal

<table><tr>
<td width="34%" align="center"><img src="img/screenshots/movil-canciones.jpg" alt="Pantalla principal en el celular" width="260"><br><sub>Celular</sub></td>
<td align="center"><img src="img/screenshots/escritorio-canciones.jpg" alt="Pantalla principal en escritorio" width="100%"><br><sub>Escritorio</sub></td>
</tr></table>

| Zona | Celular | Escritorio |
|---|---|---|
| **Vista** | Selector **Sencilla · Completa · Avanzada** arriba de todo | Arriba, sobre el contenido |
| **Navegación** | Barra superior deslizable: Canciones, Álbumes, Artistas, Carpetas, Favoritos, Listas, Visualización, Historial, Configuración, Manual y Acerca de | Columna izquierda, con Ecualizador y Biblioteca al final |
| **Búsqueda e importación** | Bajo la navegación | Arriba, en el centro |
| **Contenido** | Centro de la pantalla | Centro |
| **Cola** | Botón **≡** del reproductor | Columna derecha siempre visible (en pantallas medianas, botón **≡**) |
| **Reproductor** | Abajo, en cuatro filas: contador · canción y accesos rápidos · controles y posición · velocidad y modo | Abajo, en dos filas |

Bajo el nombre de la canción está el **orden de escucha** (por ejemplo «→ En orden · Sin repetir»); ver [Orden de escucha](#orden-de-escucha). En el reproductor del celular, **◖))** silencia, **⚙** abre Configuración y **≡** muestra la cola. En la última fila, **1×** abre la velocidad, **Modo** los modos de escucha, **◉** la visualización y **☀** la pantalla activa.

La barra del reproductor se adapta a su contenido. Si usas letra grande en el sistema, crece en vez de cortar el tiempo o la barra de posición, y el contenido nunca queda debajo de ella. En teléfonos con muesca o barra de gestos se respetan los márgenes del sistema.

<table><tr>
<td width="50%" align="center"><img src="img/screenshots/movil-horizontal.jpg" alt="Celular en horizontal" width="100%"><br><sub>Celular en horizontal: el contador y los accesos rápidos comparten fila</sub></td>
<td align="center"><img src="img/screenshots/tableta-biblioteca.jpg" alt="Tableta" width="260"><br><sub>Tableta</sub></td>
</tr></table>

## 3. Las tres vistas

Arriba de la pantalla eliges con un toque **cuánto muestra toda la app**, no solo la visualización. El mismo ajuste está en **Configuración → Apariencia e idioma → Vista**. Cambiar de vista no borra canciones, listas, historial ni ajustes: solo muestra u oculta.

<table><tr>
<td align="center"><img src="img/screenshots/movil-vista-sencilla.jpg" alt="Vista Sencilla" width="220"><br><sub>Sencilla</sub></td>
<td align="center"><img src="img/screenshots/movil-canciones.jpg" alt="Vista Completa" width="220"><br><sub>Completa</sub></td>
<td align="center"><img src="img/screenshots/movil-vista-avanzada.jpg" alt="Vista Avanzada" width="220"><br><sub>Avanzada, con la barra de controles</sub></td>
</tr></table>

| Vista | Para qué | Qué muestra |
|---|---|---|
| **Sencilla** | Escuchar sin distracciones, como en cualquier reproductor | Biblioteca, canción, anterior · reproducir · siguiente, tiempo, aleatorio, repetición y volumen. Oculta el contador de ejercicio, la velocidad, los modos, las transiciones, la visualización y el historial. **Configuración** muestra solo los ajustes básicos |
| **Completa** | El uso diario con todas las funciones | La interfaz de siempre: contador de ejercicio, velocidad, BPM, modos, transiciones y accesos rápidos |
| **Avanzada** | Tener todo a mano | Todo lo de Completa más una **barra de controles** sobre la biblioteca: transición de un toque, velocidad (0,9× a 1,5× y BPM), ecualizador, modos y cola. Las listas muestran siempre el nombre del archivo. En Visualización suma intensidad, fluidez y **datos en vivo** |

<table><tr>
<td align="center"><img src="img/screenshots/movil-configuracion-sencilla.jpg" alt="Configuración en vista Sencilla" width="220"><br><sub>Configuración en Sencilla: solo lo básico</sub></td>
<td align="center"><img src="img/screenshots/movil-vista-avanzada-visualizacion.jpg" alt="Visualización en vista Avanzada" width="220"><br><sub>Visualización en Avanzada</sub></td>
</tr></table>

<p align="center"><img src="img/screenshots/escritorio-vista-avanzada.jpg" alt="Vista Avanzada en escritorio" width="85%"><br><sub>Vista Avanzada en escritorio: la barra de controles queda sobre la biblioteca</sub></p>

## 4. Biblioteca

<table><tr>
<td align="center"><img src="img/screenshots/movil-albumes.jpg" alt="Álbumes" width="200"><br><sub>Álbumes</sub></td>
<td align="center"><img src="img/screenshots/movil-album-detalle.jpg" alt="Detalle de álbum" width="200"><br><sub>Detalle de un álbum</sub></td>
<td align="center"><img src="img/screenshots/movil-artistas.jpg" alt="Artistas" width="200"><br><sub>Artistas</sub></td>
</tr></table>

- **Canciones** muestra todas las pistas. Ordénalas por título, artista, álbum y pista, recientes o duración.
- **Álbumes y Artistas** agrupan las pistas. Toca una tarjeta para ver su contenido y **← Volver** para regresar.
- La **búsqueda** filtra por título, artista, álbum y carpeta sin importar tildes ni mayúsculas.
- **♫ Normal** abre las transiciones ([sección 8](#8-transiciones-entre-canciones)) y **⇄ Álbumes** mezcla por álbumes completos.

### Carpetas por niveles

<table><tr>
<td align="center"><img src="img/screenshots/movil-carpetas.jpg" alt="Nivel 1" width="190"><br><sub>Nivel 1: la carpeta principal</sub></td>
<td align="center"><img src="img/screenshots/movil-carpetas-nivel-2.jpg" alt="Nivel 2" width="190"><br><sub>Nivel 2: sus subcarpetas</sub></td>
<td align="center"><img src="img/screenshots/movil-carpetas-nivel-3.jpg" alt="Nivel 3" width="190"><br><sub>Nivel 3</sub></td>
<td align="center"><img src="img/screenshots/movil-carpeta-detalle.jpg" alt="Una carpeta abierta" width="190"><br><sub>Una carpeta abierta</sub></td>
</tr></table>

Las carpetas aparecen cuando hay música: en Android después de pulsar **Escanear**; en web y escritorio, al importar. Mientras no haya nada, la pantalla lo explica y ofrece el botón para empezar.

- Las pestañas **Nivel 1, Nivel 2, Nivel 3…** muestran la profundidad. El número en cada pestaña indica cuántas carpetas hay en ese nivel.
- **Nivel 1** es la carpeta principal y contiene **todas** las canciones. Si tu música está repartida en varias carpetas raíz (por ejemplo *Music* y *Download* en Android), cada una aparece en el nivel 1.
- Cada nivel siguiente muestra las subcarpetas del anterior. Cada carpeta incluye también las canciones de sus subcarpetas, así que a mayor profundidad la cantidad de canciones baja o se mantiene.
- Cada carpeta muestra su **nombre completo** (en varias líneas si es largo), su **ruta desde la raíz** (por ejemplo «Música › Acústico › Luna Ríos») y **cuántas canciones, cuánto dura en total y cuántas subcarpetas** tiene. La duración suma todas sus canciones, también las de sus subcarpetas, en días, horas, minutos y segundos (por ejemplo «2 d 18 h 40 min 00 s»); al abrir la carpeta se ve arriba, junto al número de canciones. Arriba se indica la ruta base común, por ejemplo `/home/ana/`.
- **▶** reproduce la carpeta en orden (por carpeta, disco y pista) y **⇄** en aleatorio, sin entrar en ella.
- Al abrir una carpeta ves la ruta (cada parte se toca para subir de nivel), **▶ En orden**, **⇄ Aleatorio**, sus subcarpetas y sus canciones.

#### Escuchar varias carpetas juntas

<table><tr>
<td align="center"><img src="img/screenshots/movil-carpetas-seleccion.jpg" alt="Dos carpetas seleccionadas" width="230"><br><sub>Dos carpetas seleccionadas</sub></td>
<td align="center"><img src="img/screenshots/escritorio-carpetas-seleccion.jpg" alt="Selección de carpetas en escritorio" width="460"><br><sub>En escritorio</sub></td>
</tr></table>

En cualquier nivel, marca **☐** junto a las carpetas que quieras (o **Seleccionar todas**). Abajo aparece una barra con **cuántas carpetas, cuántas canciones y cuánto duran en total**, y los botones:

- **▶ Escuchar juntas:** las reproduce una tras otra, en el orden de la lista y cada una en su orden propio.
- **⇄ Aleatorio:** mezcla todas sus canciones.
- **×** quita la selección.

Al cambiar de nivel la selección se limpia, porque solo se juntan carpetas del mismo nivel (así ninguna canción se repite).

### Favoritos

<table><tr>
<td align="center"><img src="img/screenshots/movil-favoritos-vacio.jpg" alt="Favoritos vacío" width="220"><br><sub>Sin favoritos todavía</sub></td>
<td align="center"><img src="img/screenshots/movil-favoritos.jpg" alt="Favoritos" width="220"><br><sub>Con favoritos</sub></td>
<td align="center"><img src="img/screenshots/escritorio-favoritos.jpg" alt="Favoritos en escritorio" width="420"><br><sub>Escritorio</sub></td>
</tr></table>

Toca **♡** junto a una canción, o en el reproductor, para marcarla. El corazón se rellena (**♥**) y la canción aparece en **Favoritos**. Vuelve a tocarlo para quitarla.

## 5. Reproducción y cola

<table><tr>
<td width="34%" align="center"><img src="img/screenshots/movil-cola.jpg" alt="Cola en el celular" width="260"><br><sub>Cola en el celular</sub></td>
<td align="center"><img src="img/screenshots/escritorio-lista-detalle.jpg" alt="Cola en escritorio" width="100%"><br><sub>En escritorio, la cola está siempre a la derecha</sub></td>
</tr></table>

- Controles: aleatorio **⇄**, anterior **⏮**, reproducir/pausa, siguiente **⏭** y repetición **↻** (desactivada, toda la cola o una canción).
- Arrastra la **barra de posición** para moverte dentro de la canción. El tiempo transcurrido queda a la izquierda y la duración a la derecha.
- **Cola:** muestra la canción actual y las siguientes. **×** quita una pista y **Limpiar** vacía la cola. En el celular se cierra con **×** o con el botón **Atrás** del teléfono.
- Las teclas multimedia, la pantalla de bloqueo y la notificación funcionan en el celular y en el navegador; en el escritorio, ver [Escritorio: teclas multimedia, bandeja y mini reproductor](#escritorio-teclas-multimedia-bandeja-y-mini-reproductor).

### Temporizador de apagado

<table><tr>
<td align="center"><img src="img/screenshots/movil-ventana-temporizador.jpg" alt="Ventana Temporizador de apagado" width="240"><br><sub>Ventana Temporizador de apagado</sub></td>
<td align="center"><img src="img/screenshots/escritorio-temporizador-activo.jpg" alt="Temporizador activo con la cuenta atrás en la barra" width="460"><br><sub>Activo: la cuenta atrás se ve en el botón ⏾</sub></td>
</tr></table>

Pulsa **⏾**, junto al botón de velocidad (en el celular, en la fila de abajo del reproductor), y elige:

- **15, 30, 45, 60, 90 o 120 minutos**, o escribe otra cantidad (1 a 720) en **Otro** y pulsa **Iniciar**.
- **Al terminar la canción:** se detiene cuando acaba la canción que suena, sin pasar a la siguiente. Si eliges otra canción a mano, el temporizador pasa a esa. Con crossfade se detiene antes de que empiece a oírse la siguiente.

Antes de pausar, la música **baja con suavidad**: los últimos 30 segundos al usar minutos y los últimos 4 al terminar la canción. **Tu volumen guardado no cambia.** Mientras está activo, el botón muestra la cuenta atrás (por ejemplo **⏾ 23:41**) o **⏾ ♪**. Para cancelarlo, abre **⏾** y pulsa **Desactivar temporizador**. El temporizador no se guarda: al cerrar Maxound se cancela.

En **Android**, la parada por minutos la hace el propio servicio de reproducción, así que **funciona con la pantalla apagada**.

### Escritorio: teclas multimedia, bandeja y mini reproductor

<table><tr>
<td align="center"><img src="img/screenshots/escritorio-mini-reproductor.jpg" alt="Mini reproductor" width="460"><br><sub>Mini reproductor (460 × 132), siempre visible</sub></td>
</tr></table>

En la aplicación de escritorio (Windows, macOS y Linux):

- **Teclas multimedia y controles del sistema:** las teclas ⏯ ⏮ ⏭ del teclado o de los audífonos, el panel multimedia de **Windows**, el control de música de **GNOME/KDE** (MPRIS) y **«Ahora suena»** de **macOS** muestran la canción actual y manejan Maxound: reproducir, pausar, anterior, siguiente y mover la posición. Funcionan también con la ventana minimizada.
- **Icono en la bandeja:** con clic derecho (en macOS, en la barra de menús) ofrece **Mostrar Maxound, Reproducir / pausa, Anterior, Siguiente, Mini reproductor y Salir**. Un clic izquierdo trae la ventana al frente. Cerrar la ventana sigue cerrando Maxound por completo.
- **Mini reproductor:** pulsa **⧉** en la barra del reproductor (o **Mini reproductor** en la bandeja). La ventana queda en una franja pequeña con la canción, los controles y la barra de posición, **siempre visible** sobre las demás ventanas. **⤒** activa o quita el «siempre visible» y **⤢** vuelve a la ventana completa, con su tamaño y posición anteriores.

En Linux el icono de la bandeja necesita AppIndicator (los paquetes .deb y .rpm lo instalan; en GNOME puede requerir la extensión «AppIndicator»). Si no está, Maxound funciona igual, solo que sin icono.

### Orden de escucha

<table><tr>
<td align="center"><img src="img/screenshots/movil-ventana-orden.jpg" alt="Ventana Orden de escucha" width="230"><br><sub>Ventana Orden de escucha</sub></td>
<td align="center"><img src="img/screenshots/movil-orden-aleatorio.jpg" alt="Aleatorio activo" width="230"><br><sub>Aleatorio y repetir todo, visibles bajo la canción</sub></td>
</tr></table>

Siempre ves cómo avanza la música: bajo la canción que suena, en la cola y en Visualización aparece, por ejemplo, **«⇄ Aleatorio · ↻ Repetir todo»** o **«→ En orden · Sin repetir»**. Se resalta en color cuando el aleatorio o la repetición están activos. Tócalo para abrir **Orden de escucha** y elegir:

- **Orden:** En orden o Aleatorio.
- **Repetición:** Sin repetir, Todo (vuelve a empezar la cola) o Una (repite la canción).

Los botones **⇄** y **↻** del reproductor siguen funcionando igual.

### Contador de ejercicio

El reproductor muestra dos relojes:

- **Tiempo de la canción:** posición dentro de la pista actual.
- **Tiempo de ejercicio:** suma acumulada de reproducción. Sigue al cambiar de canción o de lista, se pausa con la música y no suma los saltos de posición.

Pulsa **Reiniciar** al empezar un entrenamiento nuevo: el contador vuelve a cero sin detener la música. El valor se conserva al recargar, pero no suma el tiempo con la aplicación cerrada. Puedes ocultarlo en Configuración.

## 6. Menú de canción y metadatos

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

## 7. Listas de reproducción

<table><tr>
<td align="center"><img src="img/screenshots/movil-listas.jpg" alt="Listas vacías" width="190"><br><sub>Sin listas</sub></td>
<td align="center"><img src="img/screenshots/movil-ventana-nueva-lista.jpg" alt="Nueva lista" width="190"><br><sub>Nueva lista</sub></td>
<td align="center"><img src="img/screenshots/movil-ventana-anadir-canciones.jpg" alt="Añadir canciones" width="190"><br><sub>Añadir canciones</sub></td>
<td align="center"><img src="img/screenshots/movil-lista-detalle.jpg" alt="Lista con canciones" width="190"><br><sub>Lista terminada</sub></td>
</tr></table>

1. En **Listas** pulsa **＋ Nueva lista**, escribe el nombre y pulsa **Guardar**.
2. Abre la lista y pulsa **Añadir canciones**. Cada canción que tocas se agrega al instante, desaparece de la lista de opciones y el contador **Añadidas** lo confirma. Puedes tocar varias seguidas, rápido: todas se guardan en orden. Usa el buscador para encontrarlas y **Terminar** para cerrar.
3. Desde la lista puedes **Reproducir lista**, **Renombrar**, **Eliminar lista** (no borra las canciones) o quitar pistas desde su menú **⋯**.

## 8. Transiciones entre canciones

<table><tr>
<td align="center"><img src="img/screenshots/movil-ventana-transiciones.jpg" alt="Transiciones" width="240"><br><sub>Celular</sub></td>
<td align="center"><img src="img/screenshots/escritorio-ventana-transiciones.jpg" alt="Transiciones en escritorio" width="460"><br><sub>Escritorio</sub></td>
</tr></table>

**Con un toque:** en Visualización y en la vista Avanzada hay una fila **Transición** con Normal, Sin pausa y Mezcla de 3, 5, 8 o 12 s. **Ajustar…** abre la ventana completa; si eliges otra duración, el botón la muestra (por ejemplo «⚙ Mezcla 6 s»).

Para el ajuste fino pulsa **♫ Normal** junto a la biblioteca o abre **Biblioteca → Transiciones musicales**:

| Modo | Qué hace |
|---|---|
| Normal | Una canción tras otra. |
| Sin pausa | Precarga la siguiente y la inicia al terminar la actual. |
| Crossfade | Las dos canciones suenan a la vez durante 1–20 s: una baja y la otra sube. |

En Crossfade eliges la duración y la curva (**lineal** o **suave**). Con **Omitir silencios** se saltan los silencios del principio y del final. El audio original nunca se modifica, la pausa detiene ambas pistas y el contador no cuenta dos veces el solapamiento. Más detalle en [MIXING.md](MIXING.md).

### Volumen uniforme

<table><tr>
<td align="center"><img src="img/screenshots/escritorio-configuracion-volumen-uniforme.jpg" alt="Volumen uniforme en Configuración" width="460"><br><sub>Configuración → Escucha y reproducción</sub></td>
</tr></table>

Viene **activado**: todas las canciones suenan igual de fuertes, así no tienes que tocar el volumen entre una muy fuerte y otra muy suave. Maxound mide una vez cuán fuerte *se percibe* cada canción (norma EBU R128, la misma de Spotify, YouTube y la televisión) y le aplica un único ajuste fijo de principio a fin. No es un compresor: las partes suaves siguen suaves y las fuertes siguen fuertes dentro de la canción.

| Opción | Qué hace |
|---|---|
| Por canción (recomendado) | Cada canción al mismo nivel. Ideal para listas mezcladas y aleatorio. |
| Por álbum | Todo el disco sube o baja junto: una balada sigue sonando más suave que la canción siguiente, como lo quiso el artista. |
| Desactivado | Cada canción con su volumen original. |

**Nivel de referencia** (vistas Completa y Avanzada): −14 LUFS es el estándar; −18 deja más margen a las canciones suaves. Las canciones suaves suben como máximo 6 dB y nunca hasta saturar, así que no hay distorsión.

La medición ocurre sola en segundo plano, una canción por vez (en web y Android, primero las que vienen en la cola). Debajo de la opción se ve el avance («Canciones medidas: 120 de 300»). Mientras una canción no está medida suena como siempre, y el cambio se aplica desde la canción siguiente para que no haya saltos. En la edición web, los MP3 con etiquetas ReplayGain no necesitan medirse. Disponible en web, escritorio y Android; en iOS está pendiente.

## 9. Velocidad, BPM y modos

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

## 10. Ecualizador y audífonos

<table><tr>
<td align="center"><img src="img/screenshots/movil-ventana-ecualizador.jpg" alt="Ecualizador" width="240"><br><sub>Celular</sub></td>
<td align="center"><img src="img/screenshots/escritorio-ventana-ecualizador.jpg" alt="Ecualizador en escritorio" width="460"><br><sub>Escritorio</sub></td>
</tr></table>

En escritorio se abre desde **Ecualizador**, en la columna izquierda. En el celular, desde **Configuración → Abrir ecualizador** o **Biblioteca → Ecualizador**.

- **Bandas:** elige **7** (60 Hz a 12 kHz, las de siempre), **10** (31 Hz a 16 kHz, una por octava) o **18** (55 Hz a 20 kHz, media octava, como los ecualizadores clásicos de escritorio). Al cambiar de número de bandas **la curva se conserva**: Maxound la reparte en las bandas nuevas para que suene parecido.
- **Preajustes:** Plano, Graves, Vocal, Acústico, Rock y Audífonos, adaptados a las bandas elegidas.
- **Sin saturación:** si subes bandas, Maxound **baja el volumen general exactamente lo que sube la curva** (calcula el pico real, incluida la suma de bandas vecinas). Por eso, con muchas bandas arriba, la música puede sonar algo más baja: es normal y evita la distorsión.

<table><tr>
<td align="center"><img src="img/screenshots/escritorio-ecualizador-18.jpg" alt="Ecualizador de 18 bandas con crossfeed" width="520"><br><sub>18 bandas y crossfeed</sub></td>
</tr></table>

### Audífonos (crossfeed)

En la misma ventana, **Crossfeed: Desactivado, Suave, Medio o Fuerte**. Con audífonos, cada oído escucha solo su canal y la música parece sonar «dentro de la cabeza». El crossfeed lleva un poco de los graves de cada lado al otro, con un pequeño retraso, como pasa al escuchar con parlantes: el sonido se siente más natural y cansa menos en sesiones largas. **Úsalo solo con audífonos**; con parlantes no aporta. Por defecto está desactivado.

El ecualizador y el crossfeed funcionan en la edición web y en el escritorio. En Android se aplican cuando la app usa el motor web (crossfade, velocidad distinta de 1× o visualización con sonido web); en modo Normal nativo no.

## 11. Visualización, temas y skins

<table><tr>
<td align="center"><img src="img/screenshots/movil-visualizacion.jpg" alt="Visualización en el celular" width="240"><br><sub>Espectro, tema Clásico</sub></td>
<td align="center"><img src="img/screenshots/escritorio-visualizacion-club.jpg" alt="Tema Discoteca" width="460"><br><sub>Tema Discoteca, espectro circular</sub></td>
</tr><tr>
<td align="center"><img src="img/screenshots/movil-visualizacion-un-toque.jpg" alt="Estilo y color con un toque" width="240"><br><sub>Estilo circular y color Discoteca, con un toque</sub></td>
<td align="center"><img src="img/screenshots/escritorio-visualizacion-neon.jpg" alt="Tema Neón" width="460"><br><sub>Tema Neón, barras de frecuencia</sub></td>
</tr><tr>
<td align="center"><img src="img/screenshots/movil-visualizacion-modo-espejo.jpg" alt="Barras en espejo con colores Fuego" width="240"><br><sub>Barras, modo Espejo, colores Fuego</sub></td>
<td align="center"><img src="img/screenshots/escritorio-visualizacion-estela.jpg" alt="Partículas con estela arcoíris" width="460"><br><sub>Partículas, modo Estela, colores Arcoíris</sub></td>
</tr><tr>
<td align="center"><img src="img/screenshots/movil-visualizacion-opciones.jpg" alt="Filas de estilo, modo, colores, tema y transición" width="240"><br><sub>Estilo, modo, colores, tema y transición</sub></td>
<td align="center"><img src="img/screenshots/movil-visualizacion-titulo-largo.jpg" alt="Título largo completo" width="240"><br><sub>Título largo completo, también sobre la animación</sub></td>
</tr></table>

<table><tr>
<td align="center"><img src="img/screenshots/movil-visualizacion-carpetas.jpg" alt="Visualización con carpeta y canciones escuchadas" width="240"><br><sub>Carpeta, posición en la cola y canciones escuchadas</sub></td>
<td align="center"><img src="img/screenshots/escritorio-visualizacion-carpetas.jpg" alt="Visualización en escritorio con carpeta" width="460"><br><sub>En escritorio</sub></td>
</tr></table>

- **Visualización** (en la navegación o con **◉**) muestra la canción, **la carpeta de la canción (▱), qué carpetas estás escuchando, en qué canción vas («Canción 5 de 120») y cuántas llevas escuchadas**, el orden de escucha, un contador grande y una de **11 visualizaciones** que reaccionan a la señal real: barras, espectro continuo, osciloscopio, circular, árbol fractal, espiral fractal, rejilla neón, cintas, LED, anillos y partículas. **Pantalla completa** amplía la vista. Una canción cuenta como escuchada cuando suena 30 segundos o la mitad de su duración; el contador vuelve a cero al empezar una cola nueva.
- En **Configuración → Temas visuales y animaciones** eliges entre **16 diseños**: Clásico, Ejercicio, Ejercicio veloz, Ejercicio nocturno, Discoteca, Neón, Universo fractal, Psicodelia, Aurora, Océano, Retro 80, Vinilo, Estudio, Minimalista, Alto contraste y Cosmos. También eliges la visualización, su intensidad y su fluidez (12, 20 o 30 fps).
- **Con un toque:** debajo de la visualización hay cinco filas que se aplican y se guardan al instante:
  - **Estilo:** Según tema, Desactivada, Barras, Espectro, Osciloscopio, Circular, Árbol y Espiral fractal, Rejilla neón, Cintas, LED, Anillos y Partículas.
  - **Modo:** el principal y otros más llamativos, propios de cada estilo: espejo y picos brillantes en barras y LED; espejo y neón en el espectro; relleno y neón en el circular; bosque y neón en el árbol fractal; neón y estela en osciloscopio, cintas, anillos, espiral, rejilla y partículas.
  - **Colores:** el degradado de esa visualización: Del tema, Fuego, Océano, Neón, Atardecer, Aurora, Hielo, Oro, Monocromo o Arcoíris. Cada estilo recuerda su modo y sus colores.
  - **Tema:** los colores de toda la app, con una muestra de cada uno de los 16 temas.
  - **Transición:** Normal, Sin pausa o Mezcla de 3, 5, 8 o 12 s.
- En la vista Avanzada también ajustas la intensidad y la fluidez.
- **El título se ve completo**, sin cortes, arriba de la pantalla y también sobre la animación, para leerlo aunque bajes. Si el archivo se llama distinto que la canción, verás también su nombre (por ejemplo `pista_07.mp3`).
- **Si la visualización no se mueve en el celular:** las canciones escaneadas suenan con el reproductor de Android, que cuida la batería y la reproducción con la pantalla bloqueada pero no comparte las frecuencias del audio. La pantalla lo explica y ofrece **Activar visualización real**: con un toque, Maxound reproduce con el motor web, que sí las entrega. Con la pantalla bloqueada puede ser menos fiable; se desactiva en **Configuración → Temas visuales y animaciones → WebAudio visual en móvil**. En pausa, la visualización queda quieta hasta que pulses ▶.
- La apariencia **clara, oscura o del sistema** es independiente del tema visual.
- No hay destellos estroboscópicos y nunca se usa el micrófono.

<p align="center"><img src="img/screenshots/escritorio-tema-claro.jpg" alt="Escritorio en apariencia clara" width="80%"><br><sub>Escritorio en apariencia clara</sub></p>

### Skins

Una **skin** viste el reproductor como un aparato de verdad, con **su propia paleta de colores** para toda la app. La cara del aparato se mueve con la canción que suena:

| Skin | Cómo se ve y qué se mueve |
|---|---|
| **Hi-Fi 80** | Aluminio, pantalla LCD verde con el tiempo y el título, y dos vúmetros de aguja (bajos y agudos). |
| **Tocadiscos** | Madera; el vinilo gira a 33⅓ rpm solo mientras suena y el brazo avanza del borde al centro con la canción. |
| **Casete** | Los carretes giran y la cinta pasa del carrete izquierdo al derecho según el avance. |
| **Radio de válvulas** | El dial avanza con la canción, la luz se entibia al reproducir y el ojo mágico se abre con la fuerza de la música (la señal real). |

- **Cambiar de skin es inmediato y no corta la música**, suene algo o no: pulsa **◧** en la barra del reproductor (en el teléfono está arriba, junto a **Sencilla · Completa · Avanzada**) y elige con un toque. También en **Configuración → Temas visuales y animaciones → Skins**.
- **Por defecto no hay skin.** «Ninguna» deja Maxound como siempre, con el tema visual que elegiste.
- **En las tres vistas:** en el computador, **Sencilla** muestra el aparato en grande sobre la lista, **Completa** lo lleva en la barra del reproductor y **Avanzada** en los dos sitios, junto a los controles avanzados. En el teléfono se muestra sobre la lista en las tres vistas, para que nada se salga de la pantalla. El aparato grande aparece en la biblioteca (canciones, álbumes, artistas, carpetas, favoritos y listas), no en Configuración, Historial, Manual, Acerca de ni Visualización.
- **Movimiento real:** el giro, el brazo, la cinta y el dial siguen la canción. Las agujas y el ojo mágico usan la misma señal que **Visualización**; si no hay señal (por ejemplo, canciones escaneadas que suenan con el reproductor de Android), quedan en reposo y la luz **SEÑAL** se apaga. Nunca se inventa movimiento.
- Si pediste **movimiento reducido** al sistema o desactivaste **Animación continua**, el aparato se queda quieto pero sigue mostrando el tiempo y el avance.
- Una skin no cambia el sonido: el volumen, el ecualizador y las transiciones siguen igual.

<table><tr>
<td align="center"><img src="img/screenshots/escritorio-skin-hifi80.jpg" alt="Skin Hi-Fi 80 en el escritorio" width="460"><br><sub>Hi-Fi 80 en la barra del reproductor (vista Completa)</sub></td>
<td align="center"><img src="img/screenshots/escritorio-skin-sencilla.jpg" alt="Skin en la vista Sencilla" width="460"><br><sub>Vista Sencilla: el aparato en grande</sub></td>
</tr><tr>
<td align="center"><img src="img/screenshots/escritorio-skin-avanzada.jpg" alt="Skin en la vista Avanzada" width="460"><br><sub>Vista Avanzada: aparato, barra y controles</sub></td>
<td align="center"><img src="img/screenshots/escritorio-ventana-skins.jpg" alt="Elegir skin" width="460"><br><sub>Elegir skin con un toque (◧)</sub></td>
</tr></table>

<table><tr>
<td align="center"><img src="img/screenshots/movil-skin-hifi80.jpg" alt="Hi-Fi 80 en el celular" width="170"><br><sub>Hi-Fi 80</sub></td>
<td align="center"><img src="img/screenshots/movil-skin-tocadiscos.jpg" alt="Tocadiscos en el celular" width="170"><br><sub>Tocadiscos</sub></td>
<td align="center"><img src="img/screenshots/movil-skin-casete.jpg" alt="Casete en el celular" width="170"><br><sub>Casete</sub></td>
<td align="center"><img src="img/screenshots/movil-skin-radio.jpg" alt="Radio de válvulas en el celular" width="170"><br><sub>Radio de válvulas</sub></td>
</tr><tr>
<td align="center"><img src="img/screenshots/movil-ventana-skins.jpg" alt="Elegir skin en el celular" width="170"><br><sub>Elegir skin (◧ junto a las vistas)</sub></td>
<td align="center"><img src="img/screenshots/movil-skin-sencilla.jpg" alt="Skin en la vista Sencilla en el celular" width="170"><br><sub>Vista Sencilla</sub></td>
<td align="center"><img src="img/screenshots/movil-skin-avanzada.jpg" alt="Skin en la vista Avanzada en el celular" width="170"><br><sub>Vista Avanzada</sub></td>
<td></td>
</tr></table>

<table><tr>
<td align="center"><img src="img/screenshots/escritorio-skin-tocadiscos.jpg" alt="Tocadiscos en el escritorio" width="300"><br><sub>Tocadiscos en la barra</sub></td>
<td align="center"><img src="img/screenshots/escritorio-skin-casete.jpg" alt="Casete en el escritorio" width="300"><br><sub>Casete en la barra</sub></td>
<td align="center"><img src="img/screenshots/escritorio-skin-radio.jpg" alt="Radio de válvulas en el escritorio" width="300"><br><sub>Radio de válvulas en la barra</sub></td>
</tr></table>

## 12. Pantalla activa

<p align="center"><img src="img/screenshots/movil-ventana-pantalla-activa.jpg" alt="Pantalla activa" width="240"></p>

Pulsa **☀** en el reproductor o abre **Configuración → Pantalla activa**:

| Opción | Comportamiento |
|---|---|
| Sistema | Comportamiento habitual del equipo. |
| Mientras reproduzco | Mantiene la pantalla encendida mientras suena música y la libera al pausar. |
| Mientras Maxound esté visible | La mantiene incluso en pausa, mientras la app esté en primer plano. |

El indicador muestra el estado real (activa, en espera, liberada o no disponible). **Reintentar solicitud** vuelve a pedirla. No cambia el brillo y puedes bloquear el equipo manualmente. En web requiere HTTPS o `localhost`.

## 13. Historial de escucha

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

## 14. Configuración

<table><tr>
<td align="center"><img src="img/screenshots/movil-configuracion.jpg" alt="Configuración" width="200"><br><sub>Modos, apariencia e idioma</sub></td>
<td align="center"><img src="img/screenshots/movil-configuracion-2.jpg" alt="Configuración (continuación)" width="200"><br><sub>Pantalla y escucha</sub></td>
<td align="center"><img src="img/screenshots/movil-ventana-restablecer.jpg" alt="Restablecer" width="200"><br><sub>Restablecer ajustes</sub></td>
<td align="center"><img src="img/screenshots/escritorio-configuracion.jpg" alt="Configuración en escritorio" width="360"><br><sub>Escritorio</sub></td>
</tr></table>

- **Modos de escucha:** aplicar o gestionar modos.
- **Apariencia e idioma:** vista (Sencilla, Completa o Avanzada), español o inglés; oscuro, claro o sistema; mostrar u ocultar el contador.
- **Temas visuales y animaciones:** skins (se aplican al instante, sin guardar), tema, visualización, intensidad, calidad, animación continua y WebAudio visual en móvil.
- **Pantalla activa:** la política de la [sección 12](#12-pantalla-activa).
- **Escucha y reproducción:** velocidad, tono, volumen, orden, repetición, aleatorio, restaurar la última pista, transiciones, silencios, **volumen uniforme y nivel de referencia** y acceso al ecualizador.
- **Formatos de audio:** qué códecs reconoce el motor en uso.
- **Privacidad:** activar o desactivar el historial.

Pulsa **Guardar configuración** para aplicar los cambios (las skins y la vista se aplican al instante). **Restablecer ajustes** pide confirmación y conserva biblioteca, listas, historial y contador.

### Formatos adicionales (escritorio)

Instala **FFmpeg y ffprobe** para abrir Opus, WMA, WavPack, APE, AC3 y otros. En Debian, Ubuntu o ChromeOS: `sudo apt install ffmpeg`. En macOS y Windows, instálalo desde un paquete de confianza y déjalo en el `PATH`. Reinicia Maxound y comprueba **Configuración → Formatos de audio**. MP3, FLAC, WAV, AIFF, AAC, ALAC y Ogg Vorbis no necesitan FFmpeg.

## 15. Respaldo de biblioteca

<table><tr>
<td align="center"><img src="img/screenshots/movil-ventana-biblioteca.jpg" alt="Biblioteca local" width="240"><br><sub>Celular</sub></td>
<td align="center"><img src="img/screenshots/escritorio-ventana-biblioteca.jpg" alt="Biblioteca en escritorio" width="460"><br><sub>Escritorio</sub></td>
</tr></table>

En escritorio, abre **Biblioteca** en la columna izquierda. En el celular, abre **Configuración → Respaldo de biblioteca**.

- **Exportar índice y listas (JSON)** guarda el catálogo, los metadatos editados y las listas. **No incluye el audio.**
- **Restaurar índice y listas (JSON)** los recupera en el mismo tipo de edición.
- **Solicitar almacenamiento persistente** pide al navegador que no borre la biblioteca cuando falte espacio.
- El historial se exporta aparte, desde **Historial**. No hay migración automática entre la edición web y la de escritorio.

## 16. Manual y Acerca de

<table><tr>
<td align="center"><img src="img/screenshots/movil-manual.jpg" alt="Manual" width="240"><br><sub>Manual integrado</sub></td>
<td align="center"><img src="img/screenshots/movil-acerca-de.jpg" alt="Acerca de" width="240"><br><sub>Acerca de</sub></td>
<td align="center"><img src="img/screenshots/escritorio-acerca-de.jpg" alt="Acerca de en escritorio" width="420"><br><sub>Escritorio</sub></td>
</tr></table>

**Manual de usuario** resume este documento dentro de la app, sin conexión. **Acerca de** muestra la versión, la fecha, los créditos, la licencia y el motor y la edición que estás usando: útil para reportar un problema.

## 17. Volver atrás y cerrar ventanas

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

## 18. Recuperación de errores

- **Una pista queda cargando:** pulsa **Cancelar carga** y elige otra.
- **La biblioteca no inicia:** cierra otras pestañas de Maxound y pulsa **Reintentar inicio**. No borres tus datos.
- **Importación larga:** **Cancelar importación** detiene el proceso y conserva los archivos ya guardados.
- **Error de códec o archivo no disponible:** elige otra pista. Los originales nunca se eliminan.

Más casos en [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

## 19. Límites prácticos

- En escritorio, el análisis de silencios necesita que la duración sea conocida y que el archivo admita búsqueda. En web se limita a archivos de hasta 10 minutos y 24 MiB.
- En Android, el ecualizador, el crossfeed, el crossfade y las velocidades distintas de 1× usan el motor web dentro de la app. En modo Normal nativo no se aplican.
- En escritorio, el historial registra lo enviado al dispositivo de audio aunque el volumen esté a cero. En web y móvil es una estimación por eventos, menos precisa en segundo plano.
- Los instaladores de escritorio no están firmados y el APK es de depuración (sin firma de publicación): es normal un aviso del sistema la primera vez ([INSTALLATION.md](INSTALLATION.md)).

---

<sub>Las capturas se regeneran con `node --experimental-websocket scripts/screenshots.mjs` (requiere Chrome y `pnpm serve`). El script recorre todas las pantallas y ventanas y revisa el diseño en cada una: desbordes, controles fuera de pantalla, textos cortados y ventanas que no caben.</sub>
