package cl.maxound.player;
import android.content.*;
import android.database.ContentObserver;
import android.os.*;
import android.provider.MediaStore;
import org.json.JSONObject;
final class IndexObserver extends ContentObserver {
 private final Context app;private static IndexObserver instance;
 private IndexObserver(Context app){super(new Handler(Looper.getMainLooper()));this.app=app;}
 static synchronized void install(Context context){if(instance!=null)return;Context app=context.getApplicationContext();instance=new IndexObserver(app);app.getContentResolver().registerContentObserver(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,true,instance);}
 static void markClean(Context c){c.getSharedPreferences("maxound",0).edit().putBoolean("dirty",false).apply();}
 @Override public void onChange(boolean self){app.getSharedPreferences("maxound",0).edit().putBoolean("dirty",true).apply();Events.send(app,"libraryChanged",new JSONObject());}
}
