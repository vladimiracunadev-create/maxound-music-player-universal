package cl.maxound.player;

import android.Manifest;
import android.content.*;
import android.os.*;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import java.io.File;
import java.nio.file.Files;
import org.json.*;

@CapacitorPlugin(name="MaxoundNative", permissions={
 @Permission(alias="audio33",strings={Manifest.permission.READ_MEDIA_AUDIO}),
 @Permission(alias="audioLegacy",strings={Manifest.permission.READ_EXTERNAL_STORAGE}),
 @Permission(alias="notifications",strings={Manifest.permission.POST_NOTIFICATIONS})
})
public class MaxoundNativePlugin extends Plugin {
 private final Handler handler=new Handler(Looper.getMainLooper());
 private BroadcastReceiver receiver;
 @Override public void load(){
  receiver=new BroadcastReceiver(){@Override public void onReceive(Context c,Intent i){
   try { String event=i.getStringExtra("event");if(event==null)return;String json=i.getStringExtra("data");notifyListeners(event,json==null?new JSObject():new JSObject(json),true); }catch(Exception ignored){}
  }};
  IntentFilter f=new IntentFilter("cl.maxound.player.EVENT");
  // ContextCompat keeps the receiver private on API < 33 too (signature permission), so other
  // apps cannot inject fake "command"/"libraryChanged" events into the WebView.
  androidx.core.content.ContextCompat.registerReceiver(getContext(),receiver,f,androidx.core.content.ContextCompat.RECEIVER_NOT_EXPORTED);
  handler.post(tick);
  getActivity().runOnUiThread(this::setupWindow);
 }
 /** Keeps the WebView clear of the status bar, navigation bar, cutouts and keyboard (Android 15 draws
  *  apps edge to edge), and routes the back button to the web UI so it closes the open window first. */
 private void setupWindow(){
  Window w=getActivity().getWindow();View web=getBridge().getWebView();
  w.getDecorView().setBackgroundColor(0xFF10141E);
  WindowInsetsControllerCompat bars=WindowCompat.getInsetsController(w,w.getDecorView());
  bars.setAppearanceLightStatusBars(false);bars.setAppearanceLightNavigationBars(false);
  ViewCompat.setOnApplyWindowInsetsListener(web,(v,insets)->{
   Insets sys=insets.getInsets(WindowInsetsCompat.Type.systemBars()|WindowInsetsCompat.Type.displayCutout());
   Insets ime=insets.getInsets(WindowInsetsCompat.Type.ime());
   if(v.getLayoutParams() instanceof ViewGroup.MarginLayoutParams){
    ViewGroup.MarginLayoutParams lp=(ViewGroup.MarginLayoutParams)v.getLayoutParams();
    int bottom=Math.max(sys.bottom,ime.bottom);
    if(lp.leftMargin!=sys.left||lp.topMargin!=sys.top||lp.rightMargin!=sys.right||lp.bottomMargin!=bottom){lp.setMargins(sys.left,sys.top,sys.right,bottom);v.setLayoutParams(lp);}
   }
   return WindowInsetsCompat.CONSUMED;
  });
  ViewCompat.requestApplyInsets(web);
  getActivity().getOnBackPressedDispatcher().addCallback(getActivity(),new OnBackPressedCallback(true){
   @Override public void handleOnBackPressed(){
    if(hasListeners("backButton")){notifyListeners("backButton",new JSObject());return;}
    setEnabled(false);getActivity().getOnBackPressedDispatcher().onBackPressed();setEnabled(true);
   }
  });
 }
 /** Sends the app to the background without stopping playback (back button on the main screen). */
 @PluginMethod public void minimize(PluginCall call){getActivity().runOnUiThread(()->{getActivity().moveTaskToBack(true);call.resolve();});}
 private final Runnable tick=new Runnable(){public void run(){PlaybackService s=PlaybackService.instance;if(s!=null)notifyListeners("playback",s.state());handler.postDelayed(this,500);}};
 @Override protected void handleOnDestroy(){handler.removeCallbacks(tick);try{getContext().unregisterReceiver(receiver);}catch(Exception ignored){}super.handleOnDestroy();}
 @PluginMethod public void keepScreenOn(PluginCall call){
  if(getActivity()==null){call.reject("Activity no disponible");return;}
  boolean enabled=Boolean.TRUE.equals(call.getBoolean("enabled",false));
  getActivity().runOnUiThread(()->{try{
   if(enabled)getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
   else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
   JSObject o=new JSObject();o.put("active",enabled);call.resolve(o);
  }catch(Exception e){call.reject("No se pudo cambiar la pantalla activa",e);}});
 }
 @PluginMethod public void scan(PluginCall call){
  String alias=Build.VERSION.SDK_INT>=33?"audio33":"audioLegacy";
  if(getPermissionState(alias)!=PermissionState.GRANTED){
   // Android 13+: the scan/playback foreground notifications need POST_NOTIFICATIONS to be visible.
   if(Build.VERSION.SDK_INT>=33&&getPermissionState("notifications")!=PermissionState.GRANTED)requestPermissionForAliases(new String[]{alias,"notifications"},call,"scanPermission");
   else requestPermissionForAlias(alias,call,"scanPermission");
   return;}
  launchScan(call);
 }
 @PermissionCallback private void scanPermission(PluginCall call){String alias=Build.VERSION.SDK_INT>=33?"audio33":"audioLegacy";if(getPermissionState(alias)==PermissionState.GRANTED)launchScan(call);else call.reject("Permiso de lectura de música denegado.");}
 private void launchScan(PluginCall call){try{IndexObserver.install(getContext());Intent i=new Intent(getContext(),ScanService.class);if(Build.VERSION.SDK_INT>=26)getContext().startForegroundService(i);else getContext().startService(i);call.resolve();}catch(Exception e){call.reject(e.getMessage());}}
 static byte[] readBytes(File file)throws java.io.IOException{try(java.io.InputStream in=new java.io.FileInputStream(file);java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream()){byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1)out.write(b,0,n);return out.toByteArray();}}
 @PluginMethod public void getIndex(PluginCall call){try{File file=new File(getContext().getFilesDir(),"maxound-index.json");JSObject o=new JSObject();o.put("ready",file.exists());o.put("tracks",file.exists()?new JSArray(new String(readBytes(file),java.nio.charset.StandardCharsets.UTF_8)):new JSArray());call.resolve(o);}catch(Exception e){call.reject("No se pudo abrir el índice.",e);}}
 @PluginMethod public void artwork(PluginCall call){String uri=call.getString("uri");if(uri==null){call.reject("Falta URI");return;}new Thread(()->{MediaMetadataRetriever r=new MediaMetadataRetriever();try{r.setDataSource(getContext(),Uri.parse(uri));byte[] bytes=r.getEmbeddedPicture();JSObject o=new JSObject();if(bytes!=null&&bytes.length<=5*1024*1024){o.put("base64",Base64.encodeToString(bytes,Base64.NO_WRAP));o.put("mime",bytes.length>4&&bytes[0]==(byte)137&&bytes[1]==80?"image/png":"image/jpeg");}call.resolve(o);}catch(Exception e){call.resolve(new JSObject());}finally{try{r.release();}catch(Exception ignored){}}}).start();}
 @PluginMethod public void load(PluginCall call){String uri=call.getString("uri");if(uri==null){call.reject("Falta URI de audio");return;}try{Intent i=new Intent(getContext(),PlaybackService.class).setAction("load").putExtra("uri",uri).putExtra("title",call.getString("title","")).putExtra("artist",call.getString("artist","")).putExtra("album",call.getString("album","")).putExtra("gain",call.getDouble("gain",1.0));if(Build.VERSION.SDK_INT>=26)getContext().startForegroundService(i);else getContext().startService(i);call.resolve();}catch(Exception e){call.reject(e.getMessage());}}
 private void action(PluginCall c,String action){try{Intent i=new Intent(getContext(),PlaybackService.class).setAction(action);if(action.equals("seek"))i.putExtra("seconds",c.getDouble("seconds",0.0));if(action.equals("volume"))i.putExtra("volume",c.getDouble("volume",0.8));getContext().startService(i);c.resolve();}catch(Exception e){c.reject(e.getMessage());}}
 @PluginMethod public void play(PluginCall c){action(c,"play");}
 @PluginMethod public void pause(PluginCall c){if(PlaybackService.instance==null)c.resolve();else action(c,"pause");}
 @PluginMethod public void seek(PluginCall c){action(c,"seek");}
 @PluginMethod public void setVolume(PluginCall c){action(c,"volume");}
 /** Temporizador de apagado por minutos: ms restantes, o -1 para cancelarlo. */
 @PluginMethod public void sleep(PluginCall c){if(PlaybackService.instance==null){c.resolve();return;}try{Intent i=new Intent(getContext(),PlaybackService.class).setAction("sleep").putExtra("ms",(long)Math.round(c.getDouble("ms",-1.0)));getContext().startService(i);c.resolve();}catch(Exception e){c.reject(e.getMessage());}}
 @PluginMethod public void stop(PluginCall c){if(PlaybackService.instance==null)c.resolve();else action(c,"stop");}
}
