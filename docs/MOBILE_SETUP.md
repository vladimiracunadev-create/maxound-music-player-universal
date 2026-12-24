# Ediciones móviles (Android e iOS con Capacitor 7)

> Documento técnico de Maxound 0.1.0. Estado por función en [PLATFORM_SUPPORT.md](PLATFORM_SUPPORT.md).

El núcleo web es independiente. Los archivos de `native/` son el código de los plugins propios de Maxound; **no se distribuyen binarios** (APK, AAB o IPA). Capacitor 7 es la familia de versiones de referencia: valida la compatibilidad del SDK y del *toolchain* al instalar.

## 1. Android

Requisitos: Android Studio, Android SDK (API 35), JDK 21 y acceso al registro de paquetes npm.

```bash
pnpm mobile:install     # instala @capacitor/core, android, ios y cli 7
pnpm android:init       # crea android/, copia el plugin y registra permisos y servicios
pnpm exec cap open android
```

`scripts/install-native.mjs android` copia las clases Java a `cl.maxound.player`, registra `MaxoundNativePlugin` en `MainActivity` y añade al manifiesto los permisos (`READ_MEDIA_AUDIO`, `FOREGROUND_SERVICE_*`, `WAKE_LOCK`…) y los servicios `PlaybackService` (`mediaPlayback`) y `ScanService` (`dataSync`). El script es idempotente: revisa los cambios de `MainActivity.java` y `AndroidManifest.xml` antes de compilar. Si el proyecto ya existe, no repitas `cap add`:

```bash
node scripts/install-native.mjs android && pnpm mobile:sync
```

Compila un APK de depuración desde Android Studio o con `cd android && ./gradlew assembleDebug`. No se incluyen SDK, certificados ni claves: para *release* necesitas tu propia firma.

### Qué incluye

- Escaneo de MediaStore en un servicio en primer plano con progreso, WakeLock acotado y comparación por fecha/tamaño (escaneo delta).
- Índice persistente y detección de cambios con `ContentObserver`.
- Reproducción con MediaPlayer, MediaSession y notificación con controles.
- Pantalla activa con `FLAG_KEEP_SCREEN_ON`.

### Lista de pruebas en dispositivo

Conceder acceso a música, *Escanear*, importar un archivo, comparar metadatos y duración; llamada entrante e interrupciones; pantalla bloqueada; notificación; auriculares; cambios en MediaStore y borrado externo. El permiso de notificaciones varía según versión y fabricante. Valida los límites de servicios `dataSync` del SDK objetivo.

## 2. iOS

Requisitos: Mac con Xcode y las dependencias de Capacitor.

```bash
pnpm mobile:install
pnpm ios:init
pnpm exec cap open ios
```

Después, en Xcode:

1. Añade los dos archivos Swift copiados al *target* App (*Add Files to "App"*).
2. Verifica en `Main.storyboard` que la clase del controlador sea `MaxoundBridgeViewController`, módulo del *target* App.
3. Confirma que `Info.plist` contiene `UIBackgroundModes = audio`.

Si el proyecto iOS ya existe: `node scripts/install-native.mjs ios && pnpm mobile:sync`.

### Qué incluye

- Importación desde Archivos/iCloud con el selector nativo (selección múltiple) y copia al sandbox de la app.
- Reproducción con AVAudioPlayer, `MPRemoteCommandCenter` y modo de audio en segundo plano.
- Pantalla activa con `isIdleTimerDisabled`.

iOS no permite un barrido global del almacenamiento como Android.

## 3. Mezcla, velocidad y visualización en móvil

- **Normal a 1×** usa el motor nativo (mejor comportamiento en segundo plano).
- **Crossfade, sin pausa, velocidad ≠ 1× y visualizaciones** usan WebAudio dentro de la WebView. Android convierte la URI de MediaStore con el *endpoint* local de Capacitor; iOS usa el método `playablePath` del plugin. Si ya sonaba un archivo con el motor nativo, vuelve a seleccionarlo para pasar a WebAudio.
- Las visualizaciones nunca usan el micrófono ni piden permiso de grabación.

## 4. PWA en el teléfono

Puedes abrir o instalar la PWA en Android e iOS e importar música con el selector del navegador. El audio en segundo plano depende del sistema y del navegador; el escaneo global y el servicio nativo no están disponibles en la PWA. Para usarla desde otro dispositivo hace falta HTTPS (por ejemplo, la [versión publicada en GitHub Pages](https://vladimiracunadev-create.github.io/maxound-music-player-universal/)).

## 5. Pendientes antes de publicar en tiendas

1. Compilar ambos *targets* y corregir incompatibilidades reales del plugin o del build.
2. **Cola nativa autónoma:** hoy la cola vive en JavaScript; si el sistema suspende o destruye la WebView, el avance a la siguiente pista no está garantizado.
3. Probar escaneo de miles de pistas, borrado externo, batería, revocación de permisos y memoria.
4. Limpieza controlada de copias en el sandbox de iOS al retirar canciones.

Detalle en [ROADMAP.md](../ROADMAP.md).
