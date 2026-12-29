# Preguntas frecuentes

## General

**¿Qué es Maxound?**
Un reproductor de música para tus propios archivos. No es un servicio de *streaming*: no hay catálogo, cuentas ni suscripciones.

**¿Es gratis?**
Sí. Es software libre con [licencia MIT](../LICENSE).

**¿Por qué la versión empieza por 0 si tiene tantas funciones?**
Porque son las primeras versiones públicas. La interfaz y el motor web están probados, pero las ediciones de escritorio y móvil aún necesitan validación en hardware real. Seguimos [SemVer](https://semver.org/lang/es/): mientras la versión sea 0.x, pueden cambiar formatos y comportamientos entre versiones menores, siempre documentado en el [CHANGELOG](../CHANGELOG.md).

**¿En qué idiomas está?**
Español (por defecto) e inglés, incluido el manual integrado.

## Privacidad

**¿Mi música se sube a algún sitio?**
No. Ni archivos, ni nombres, ni metadatos, ni historial. Incluso en la versión publicada en GitHub Pages, la música se guarda solo en el almacenamiento de tu navegador. Ver [PRIVACY.md](../PRIVACY.md).

**¿Necesita permiso de micrófono para las visualizaciones?**
No. Las visualizaciones analizan la señal que reproduce la propia app, nunca el micrófono.

**¿Hay telemetría o analítica?**
No.

## Biblioteca

**¿Puedo escuchar varias carpetas a la vez?**
Sí. En **Carpetas**, marca **☐** las que quieras del mismo nivel y pulsa **▶ Escuchar juntas** o **⇄ Aleatorio**. Visualización muestra luego la carpeta de cada canción y cuántas llevas escuchadas.

**¿Borra mis archivos si retiro una canción?**
No. **Quitar de la biblioteca** solo la retira del índice de Maxound.

**¿Modifica las etiquetas de mis MP3?**
No. Editar metadatos cambia solo el índice de Maxound.

**Cambié de navegador o de puerto y mi biblioteca está vacía.**
La biblioteca web pertenece a un origen concreto (protocolo, host y puerto). Vuelve al origen anterior o exporta el índice desde allí. El audio debe volver a importarse.

**¿Puedo pasar mi biblioteca de la web al escritorio?**
No automáticamente: usan huellas distintas. Importa los archivos en el escritorio y reconstruye las listas.

**¿Qué formatos admite?**
En web, los que decodifique tu navegador (MP3, AAC/M4A, WAV, FLAC y Ogg en la mayoría). En escritorio: MP1/MP2/MP3, FLAC, WAV, AIFF, AAC, ALAC y Vorbis integrados; con FFmpeg, también Opus, WMA, WavPack, APE, AC3 y más. Sin DRM.

## Apariencia

**¿Qué son las skins?**
Visten el reproductor como un aparato: Hi-Fi 80, Tocadiscos, Casete o Radio de válvulas, cada uno con su paleta de colores. Se eligen con **◧** (en la barra del reproductor o, en el teléfono, junto a las vistas) o en **Configuración → Temas visuales y animaciones → Skins**. Por defecto no hay ninguna.

**¿Cambiar de skin corta la música?**
No. Puedes cambiarla en cualquier momento, suene algo o no: solo cambia la apariencia, no el sonido, la cola ni la posición.

**Las agujas de la skin no se mueven.**
Usan la señal real del audio, igual que Visualización. En el celular, las canciones escaneadas suenan con el reproductor de Android, que no la entrega: las agujas quedan en reposo y la luz SEÑAL se apaga. Para verlas moverse, activa **Configuración → Temas visuales y animaciones → WebAudio visual en móvil**; se aplica desde la siguiente canción que pongas. El brazo, la cinta y el dial siguen el avance de la canción igualmente; el giro del vinilo y de los carretes se detiene si desactivas **Animación continua** o pediste movimiento reducido al sistema.

**¿Puedo cargar pieles de Winamp u otros reproductores?**
No. Las skins de Maxound son originales; los archivos de pieles de otros programas tienen sus propios autores y licencias.

## Reproducción

**¿Por qué suena más bajo cuando subo muchas bandas del ecualizador?**
Porque Maxound baja el volumen general exactamente lo que sube la curva, para que nunca sature. Con 18 bandas las vecinas se suman, así que el ajuste puede ser mayor. Sube el volumen principal si hace falta.

**¿Qué es el crossfeed y cuándo usarlo?**
Con audífonos, cada oído oye solo su canal y el sonido parece estar «dentro de la cabeza». El crossfeed lleva un poco de los graves de un lado al otro, como pasa con parlantes. Úsalo solo con audífonos: está en **Ecualizador → Audífonos**.

**¿El temporizador de apagado sigue con la pantalla apagada?**
En Android sí: la parada por minutos la hace el servicio de reproducción. En el navegador y el escritorio funciona mientras Maxound esté abierto, aunque esté minimizado. Al cerrar la app el temporizador se cancela.

**¿Por qué no aparece el icono en la bandeja en Linux?**
Necesita AppIndicator. Los paquetes .deb y .rpm lo instalan; en GNOME puede hacer falta la extensión «AppIndicator». Sin él, Maxound funciona igual, solo sin icono.

**¿Por qué todas las canciones suenan al mismo volumen?**
Por el **volumen uniforme**, activo por defecto. Cada canción se mide una vez (EBU R128) y recibe un ajuste fijo de principio a fin; no comprime ni cambia su dinámica. Puedes elegir **Por álbum** o **Desactivado** en Configuración → Escucha y reproducción.

**¿El volumen uniforme cambia mis archivos?**
No. Solo se guarda un número por canción (su sonoridad) en la biblioteca. Los archivos quedan intactos.

**Acabo de importar música y aún no se nota el volumen uniforme.**
La medición avanza sola en segundo plano, una canción por vez; Configuración muestra cuántas van. Una canción sin medir suena como siempre, y el ajuste se aplica desde la canción siguiente.

**¿El crossfade es real?**
Sí: durante la transición suenan las dos pistas a la vez, con ganancias complementarias.

**¿Detecta el BPM automáticamente?**
No. Introduces el BPM original de cada pista y Maxound calcula la velocidad para un BPM objetivo.

**¿El contador de ejercicio cuenta las pausas?**
No. Cuenta solo el tiempo con música sonando, y el solapamiento de un crossfade una sola vez.

**¿Sigue sonando con la pantalla bloqueada?**
En escritorio, sí. En web y móvil depende del sistema y del navegador; en Android el modo Normal usa el reproductor nativo, pensado para segundo plano (iOS aún no tiene compilación). La cola nativa autónoma está en la [hoja de ruta](../ROADMAP.md).

**¿Por qué la visualización dice que no hay datos de audio en el celular?**
El reproductor de Android, que usa Maxound para las canciones escaneadas, no entrega las frecuencias del audio. Toca **Activar visualización real** en la misma pantalla: Maxound pasará al motor web, que sí las entrega.

**¿Cómo cierro Maxound en Android?**
Quítala de Recientes o toca **Cerrar** en su notificación: la música se detiene y la notificación desaparece. Si solo sales con Inicio, la música sigue sonando a propósito.

**¿Qué cambia entre las vistas Sencilla, Completa y Avanzada?**
Cuánto muestra toda la app. Sencilla es un reproductor clásico con lo esencial y ajustes básicos; Completa es la interfaz de siempre; Avanzada suma una barra con transición, velocidad, ecualizador, modos y cola. Cambiar de vista no borra nada.

**¿Por qué a veces veo el nombre del archivo debajo del título?**
Aparece cuando el archivo dice algo que el título no, por ejemplo título «Track 01» y archivo `pista_07.mp3`. En la vista Avanzada se ve siempre.

## Plataformas

**En el celular, ¿cómo salgo de una ventana?**
Con **×**, tocando fuera de la ventana o con el botón **Atrás** del teléfono. En Android, Atrás cierra primero la ventana, luego vuelve de un álbum o lista a su sección, después a **Canciones** y, por último, deja Maxound en segundo plano sin cortar la música. Detalle en el [manual](USER_GUIDE.md#17-volver-atrás-y-cerrar-ventanas).

**¿Hay instaladores?**
Sí. Cada [release](https://github.com/vladimiracunadev-create/maxound-music-player-universal/releases/latest) trae instaladores de Windows (`.msi`/`.exe`), macOS (`.dmg` universal) y Linux (`.deb`/`.rpm`/`.AppImage`), y un APK de prueba para Android, con instrucciones por plataforma. Los de escritorio no están firmados y el APK es de depuración, así que el sistema avisará la primera vez. iPhone y iPad usan la aplicación web.

**¿Funciona en Chromebook?**
Sí: como PWA desde Chrome (recomendado) o, en Chromebook Intel/AMD, instalando el `.deb` de la release en Linux (Crostini).

**¿Por qué no hay app en Google Play ni App Store?**
Falta validar las ediciones móviles en dispositivos reales. Ver [PLATFORM_SUPPORT.md](PLATFORM_SUPPORT.md).
