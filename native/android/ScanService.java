package cl.maxound.player;
import android.app.*;
import android.content.*;
import android.database.Cursor;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.util.AtomicFile;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.concurrent.atomic.AtomicBoolean;
public class ScanService extends Service {
 private final AtomicBoolean running=new AtomicBoolean();
 private static final String CHANNEL="maxound_scan";
 private PowerManager.WakeLock wake;
 @Override public IBinder onBind(Intent i){return null;}
 @Override public int onStartCommand(Intent i,int flags,int id){
  startForeground(1002,notification("Escaneando biblioteca"));if(!running.compareAndSet(false,true))return START_NOT_STICKY;
  PowerManager pm=(PowerManager)getSystemService(POWER_SERVICE);wake=pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"Maxound:scan");wake.acquire(10*60*1000L);
  new Thread(()->{try{scan();}catch(Exception e){try{Events.send(this,"scanError",new JSONObject().put("message",String.valueOf(e.getMessage())));}catch(Exception ignored){}}finally{if(wake!=null&&wake.isHeld())wake.release();running.set(false);stopForeground(STOP_FOREGROUND_REMOVE);stopSelf();}}).start();return START_NOT_STICKY;
 }
 private Notification notification(String message){NotificationManager nm=getSystemService(NotificationManager.class);if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Escaneo de música",NotificationManager.IMPORTANCE_LOW));Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);return b.setSmallIcon(android.R.drawable.ic_media_play).setContentTitle("Maxound").setContentText(message).setOngoing(true).build();}
 private String str(Cursor c,String col){int i=c.getColumnIndex(col);return i<0||c.isNull(i)?"":c.getString(i);}
 private long num(Cursor c,String col){int i=c.getColumnIndex(col);return i<0||c.isNull(i)?0:c.getLong(i);}
 private void scan()throws Exception{
  File index=new File(getFilesDir(),"maxound-index.json");JSONObject cache=new JSONObject();
  if(index.exists())try{JSONArray a=new JSONArray(new String(MaxoundNativePlugin.readBytes(index),StandardCharsets.UTF_8));for(int i=0;i<a.length();i++){JSONObject o=a.getJSONObject(i);cache.put(o.getString("id"),o);}}catch(Exception ignored){}
  String[] columns=Build.VERSION.SDK_INT>=29?new String[]{"_id","title","artist","album","album_artist","duration","track","disc_number","date_modified","_size","relative_path","_display_name"}:new String[]{"_id","title","artist","album","duration","track","date_modified","_size","_data","_display_name"};
  // Only public MediaStore metadata is queried. Rows are compared by URI, modified time and size.
  Uri base=MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;JSONArray result=new JSONArray();int count=0;
  // Some platform providers do not expose disc_number or album_artist. Retry with a minimal projection.
  Cursor cursor;try{cursor=getContentResolver().query(base,columns,null,null,null);}catch(IllegalArgumentException ex){cursor=getContentResolver().query(base,new String[]{"_id","title","artist","album","duration","track","date_modified","_size","_display_name"},null,null,null);}
  if(cursor==null)throw new IOException("MediaStore no devolvió un índice válido.");
  try(Cursor c=cursor){while(c.moveToNext()){
    long row=num(c,"_id"),modified=num(c,"date_modified"),size=num(c,"_size"),packed=num(c,"track");String uri=ContentUris.withAppendedId(base,row).toString(),id="android:"+uri;
    JSONObject old=cache.optJSONObject(id);JSONObject item;
    if(old!=null&&old.optLong("modified")==modified&&old.optLong("size")==size)item=old;else{
      String folder=str(c,"relative_path");if(folder.isEmpty()){String path=str(c,"_data");int slash=path.lastIndexOf('/');folder=slash>=0?path.substring(0,slash):"Música";}
      String title=str(c,"title");if(title.isEmpty())title=str(c,"_display_name");
      item=new JSONObject().put("id",id).put("uri",uri).put("title",title).put("file",str(c,"_display_name")).put("artist",str(c,"artist")).put("album",str(c,"album")).put("albumArtist",str(c,"album_artist")).put("folder",folder).put("duration",num(c,"duration")/1000.0).put("track",packed%1000).put("disc",Math.max(num(c,"disc_number"),packed/1000)).put("modified",modified).put("size",size);
    }
    result.put(item);count++;if(count%50==0){Events.send(this,"scanProgress",new JSONObject().put("count",count));getSystemService(NotificationManager.class).notify(1002,notification(count+" archivos encontrados"));}
  }}
  AtomicFile atomic=new AtomicFile(index);FileOutputStream out=null;try{out=atomic.startWrite();out.write(result.toString().getBytes(StandardCharsets.UTF_8));atomic.finishWrite(out);}catch(IOException e){if(out!=null)atomic.failWrite(out);throw e;}
  IndexObserver.markClean(this);Events.send(this,"scanComplete",new JSONObject().put("count",count));
 }
}
