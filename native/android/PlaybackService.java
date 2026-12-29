package cl.maxound.player;
import android.app.*;
import android.content.*;
import android.media.*;
import android.media.session.*;
import android.net.Uri;
import android.os.*;
import com.getcapacitor.JSObject;
import org.json.JSONObject;
public class PlaybackService extends Service{
 static volatile PlaybackService instance;
 private static final String CHANNEL="maxound_playback";
 private MediaPlayer player;private MediaSession session;private boolean prepared=false,requested=false;
 private double pendingSeek=-1;private float volume=.8f,gain=1f;private android.media.audiofx.LoudnessEnhancer boost;private String title="Maxound",artist="",album="";
 // Temporizador de apagado: el servicio baja el volumen los últimos 30 s y pausa, aunque la app esté dormida.
 private final Handler sleepHandler=new Handler(Looper.getMainLooper());private long sleepAt=0;private float fade=1f;
 private final Runnable sleepTick=new Runnable(){public void run(){if(sleepAt==0)return;long left=sleepAt-SystemClock.elapsedRealtime();if(left<=0){sleepAt=0;pause();fade=1f;applyLevel();command("sleepDone");return;}float f=left>=30000?1f:(left/30000f)*(left/30000f);if(Math.abs(f-fade)>.005f){fade=f;applyLevel();}sleepHandler.postDelayed(this,left>31000?Math.min(left-30000,60000):200);}};
 private AudioManager audioManager;private AudioFocusRequest focus;
 // One listener/request for the service lifetime: requesting focus again with a NEW listener
 // makes AudioManager send AUDIOFOCUS_LOSS to the previous one, which paused playback right
 // after every resume.
 private final AudioManager.OnAudioFocusChangeListener focusListener=f->{if(f==AudioManager.AUDIOFOCUS_LOSS||f==AudioManager.AUDIOFOCUS_LOSS_TRANSIENT)pause();};
 // Headphones unplugged or Bluetooth disconnected: pause instead of continuing on the speaker.
 private final BroadcastReceiver noisy=new BroadcastReceiver(){@Override public void onReceive(Context c,Intent i){if(AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(i.getAction()))pause();}};
 @Override public IBinder onBind(Intent i){return null;}
 @Override public void onCreate(){super.onCreate();instance=this;audioManager=getSystemService(AudioManager.class);session=new MediaSession(this,"Maxound");
  session.setCallback(new MediaSession.Callback(){@Override public void onPlay(){play();}@Override public void onPause(){pause();}@Override public void onStop(){stopSelf();}@Override public void onSeekTo(long p){seek(p/1000.0);}@Override public void onSkipToNext(){command("next");}@Override public void onSkipToPrevious(){command("previous");}});session.setActive(true);IndexObserver.install(this);
  IntentFilter noisyFilter=new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);if(Build.VERSION.SDK_INT>=33)registerReceiver(noisy,noisyFilter,Context.RECEIVER_NOT_EXPORTED);else registerReceiver(noisy,noisyFilter);
 }
 private void command(String action){try{Events.send(this,"command",new JSONObject().put("action",action));}catch(Exception ignored){}}
 private void error(Exception e){try{Events.send(this,"playbackError",new JSONObject().put("message",String.valueOf(e.getMessage())));}catch(Exception ignored){}}
 @Override public int onStartCommand(Intent i,int flags,int startId){if(i==null)return START_NOT_STICKY;String a=i.getAction();if(a==null)return START_NOT_STICKY;try{switch(a){
  case "load":gain=(float)Math.max(.05,Math.min(2,i.getDoubleExtra("gain",1)));title=i.getStringExtra("title");artist=i.getStringExtra("artist");album=i.getStringExtra("album");startForeground(1001,notification());load(i.getStringExtra("uri"));break;
  case "play":play();break;case "pause":pause();break;case "seek":seek(i.getDoubleExtra("seconds",0));break;case "volume":volume=(float)i.getDoubleExtra("volume",.8);applyLevel();break;case "next":command("next");break;case "previous":command("previous");break;case "stop":stopSelf();break;case "sleep":sleep(i.getLongExtra("ms",-1));break;case "close":close();break;
 }}catch(Exception e){error(e);}return START_NOT_STICKY;}
 private void sleep(long ms){sleepHandler.removeCallbacks(sleepTick);if(ms<0){sleepAt=0;fade=1f;applyLevel();return;}sleepAt=SystemClock.elapsedRealtime()+ms;sleepHandler.post(sleepTick);}
 private void load(String uri)throws Exception{release();prepared=false;requested=false;pendingSeek=-1;player=new MediaPlayer();player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());player.setDataSource(this,Uri.parse(uri));applyLevel();player.setOnPreparedListener(p->{prepared=true;if(pendingSeek>=0)seek(pendingSeek);if(requested)play();update();});player.setOnCompletionListener(p->{requested=false;update();Events.send(this,"ended",new JSONObject());});player.setOnErrorListener((p,w,x)->{prepared=false;requested=false;error(new Exception("Error MediaPlayer: "+w+"/"+x));update();return true;});player.prepareAsync();session.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE,title).putString(MediaMetadata.METADATA_KEY_ARTIST,artist).putString(MediaMetadata.METADATA_KEY_ALBUM,album).build());update();}
 private boolean requestFocus(){if(Build.VERSION.SDK_INT>=26){if(focus==null)focus=new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build()).setOnAudioFocusChangeListener(focusListener).build();return audioManager.requestAudioFocus(focus)==AudioManager.AUDIOFOCUS_REQUEST_GRANTED;}return audioManager.requestAudioFocus(focusListener,AudioManager.STREAM_MUSIC,AudioManager.AUDIOFOCUS_GAIN)==AudioManager.AUDIOFOCUS_REQUEST_GRANTED;}
 private void play(){requested=true;if(prepared&&player!=null&&requestFocus()){player.start();update();}}
 private void pause(){requested=false;if(prepared&&player!=null&&player.isPlaying())player.pause();update();}
 private void seek(double seconds){if(!prepared){pendingSeek=seconds;return;}pendingSeek=-1;player.seekTo((int)Math.max(0,Math.min(seconds*1000,player.getDuration())));update();}
 JSObject state(){JSObject o=new JSObject();try{o.put("position",prepared?player.getCurrentPosition()/1000.0:0);o.put("duration",prepared?player.getDuration()/1000.0:0);o.put("playing",prepared&&player.isPlaying());}catch(Exception ignored){}return o;}
 private void update(){boolean playing=prepared&&player!=null&&player.isPlaying();long p=prepared?player.getCurrentPosition():0;session.setPlaybackState(new PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY_PAUSE|PlaybackState.ACTION_PLAY|PlaybackState.ACTION_PAUSE|PlaybackState.ACTION_SKIP_TO_NEXT|PlaybackState.ACTION_SKIP_TO_PREVIOUS|PlaybackState.ACTION_SEEK_TO|PlaybackState.ACTION_STOP).setState(playing?PlaybackState.STATE_PLAYING:PlaybackState.STATE_PAUSED,p,playing?1:0).build());getSystemService(NotificationManager.class).notify(1001,notification());}
 private PendingIntent action(String a,int id){return PendingIntent.getService(this,id,new Intent(this,PlaybackService.class).setAction(a),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 private Notification notification(){NotificationManager n=getSystemService(NotificationManager.class);if(Build.VERSION.SDK_INT>=26)n.createNotificationChannel(new NotificationChannel(CHANNEL,"Reproducción musical",NotificationManager.IMPORTANCE_LOW));boolean playing=prepared&&player!=null&&player.isPlaying();Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);Intent launch=getPackageManager().getLaunchIntentForPackage(getPackageName());if(launch!=null)b.setContentIntent(PendingIntent.getActivity(this,20,launch,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));return b.setSmallIcon(android.R.drawable.ic_media_play).setContentTitle(title).setContentText(artist).setVisibility(Notification.VISIBILITY_PUBLIC).setOngoing(playing).setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0,1,2)).addAction(android.R.drawable.ic_media_previous,"Anterior",action("previous",21)).addAction(playing?android.R.drawable.ic_media_pause:android.R.drawable.ic_media_play,playing?"Pausa":"Reproducir",action(playing?"pause":"play",22)).addAction(android.R.drawable.ic_media_next,"Siguiente",action("next",23)).addAction(android.R.drawable.ic_menu_close_clear_cancel,"Cerrar",action("close",24)).setDeleteIntent(action("close",25)).build();}
 // Volume normalization: one fixed gain per track. MediaPlayer can only attenuate,
 // so a boost (at most +6 dB, peak-guarded by the app) goes through LoudnessEnhancer.
 private void applyLevel(){if(player==null)return;float v=volume*Math.min(1f,gain)*fade;player.setVolume(v,v);try{if(gain>1.001f){if(boost==null)boost=new android.media.audiofx.LoudnessEnhancer(player.getAudioSessionId());boost.setTargetGain((int)Math.round(2000*Math.log10(gain)));boost.setEnabled(true);}else if(boost!=null)boost.setEnabled(false);}catch(Exception ignored){}}
 private void release(){if(boost!=null){try{boost.release();}catch(Exception ignored){}boost=null;}if(player!=null){player.release();player=null;}prepared=false;}
 // Closing Maxound from Recents, or the notification's Close button, stops the music,
 // removes the notification and ends the service, so nothing keeps running afterwards.
 @Override public void onTaskRemoved(Intent root){close();super.onTaskRemoved(root);}
 private void close(){requested=false;try{if(player!=null&&prepared&&player.isPlaying())player.pause();}catch(Exception ignored){}
  try{Events.send(this,"playback",new JSONObject().put("playing",false).put("position",prepared&&player!=null?player.getCurrentPosition()/1000.0:0).put("duration",prepared&&player!=null?player.getDuration()/1000.0:0));}catch(Exception ignored){}
  release();if(session!=null)session.setActive(false);stopForeground(STOP_FOREGROUND_REMOVE);getSystemService(NotificationManager.class).cancel(1001);stopSelf();}
 @Override public void onDestroy(){sleepHandler.removeCallbacks(sleepTick);release();try{unregisterReceiver(noisy);}catch(Exception ignored){}if(Build.VERSION.SDK_INT>=26){if(focus!=null)audioManager.abandonAudioFocusRequest(focus);}else audioManager.abandonAudioFocus(focusListener);if(session!=null)session.release();instance=null;stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();}
}
