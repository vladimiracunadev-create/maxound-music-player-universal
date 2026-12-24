package cl.maxound.player;
import android.content.*;
import org.json.JSONObject;
final class Events { static void send(Context c,String event,JSONObject data){c.sendBroadcast(new Intent("cl.maxound.player.EVENT").setPackage(c.getPackageName()).putExtra("event",event).putExtra("data",data.toString()));} }
