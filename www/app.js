import {deadline,CancelledError} from './async-control.js';
import {visualType,themeById} from './themes.js';
import {ScreenAwake} from './screen-awake.js';
import {createVisualView} from './visual-view.js';
import {webSignal} from './visualizer.js';
import {AUDIO_ACCEPT,isAudioCandidate} from './audio-formats.js';
import {playbackSpeed,formatRate,bpmValue,tempoBpm,rateForBpm,RATE_STEPS,builtInProfiles,captureProfile,restoreProfiles,profileMatches} from './profiles.js';
import {ListeningHistory} from './history.js';
import {preferences,DEFAULT_PREFERENCES,applyAppearance} from './preferences.js';
import {setLanguage,t as tr,L,translateStatic} from './i18n.js';
import {specialViews,sectionTitle,settingsView,historyView,manualView,aboutView} from './sections.js';
import {loadRustCurves} from './wasm-dsp.js';
import {rustHost,rustInvoke} from './rust-bridge.js';
import * as db from './db.js';
import {fileMetadata,fingerprint,probeAudioFile} from './metadata.js';
import {filterTracks,sortTracks,groups,albumShuffle,shuffle,formatTime,reconcileQueue,nextIndex,unknown,folderLevels,folderBase,folderRoot,folderOrder,totalDuration,folderSelection,folderLabel} from './library.js';
import {Engine} from './engine.js';
import {native,platform,canScan} from './native.js';
import {SessionClock,formatSession,loadSession,saveSession} from './session.js';
import {mixSettings,mixLabel} from './mixing.js';
import {trackGain,albumLevels,analyzeLoudness,canMeasure,fromReplayGain} from './loudness.js';
import {DEVICES,deviceById,devicePref,deviceSVG,createDeviceFace} from './devices.js';
import {EQ_LAYOUTS,EQ_COUNTS,EQ_PRESETS,eqGains,eqPreset,resampleEq,formatHz,CROSSFEED} from './eq.js';
import {SLEEP_MINUTES,sleepTimer,sleepStep,sleepClock} from './sleep.js';
const $=id=>document.getElementById(id), el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const S={tracks:[],playlists:[],view:'tracks',group:null,q:'',sort:'title',queue:[],cursor:-1,current:null,playing:false,repeat:'off',shuffle:false,volume:.8,eq:Array(7).fill(0),page:1,position:0,duration:0,loading:false,mix:mixSettings(),playbackRate:1,preservePitch:true,activeProfileId:'custom',bpm:null,bpmTrack:null,customProfiles:[],folderLevel:1};
let prefs=preferences();
let ready=false,loadController=null,bpmRevision=0,importController=null;
let visualView=null,visualRequested=false,pageActive=true;
const H=new ListeningHistory({persist:db.historyPut});
const title={tracks:'Canciones',albums:'Álbumes',artists:'Artistas',folders:'Carpetas',favorites:'Favoritos',playlists:'Listas'};
let saveTimer,job=0,artUrls=new Map(),renderSeq=0;
const byId=id=>S.tracks.find(t=>t.id===id);
// "1 canción" / "3 canciones" in the current language.
const NOUNS={tracks:['canción','canciones','track','tracks'],playlists:['lista','listas','playlist','playlists'],albums:['álbum','álbumes','album','albums'],artists:['artista','artistas','artist','artists'],folders:['carpeta','carpetas','folder','folders']};
function countLabel(n,kind){const w=NOUNS[kind]||NOUNS.tracks;return n+' '+(n===1?L(w[0],w[2]):L(w[1],w[3]))}
function status(msg){$('status').textContent=tr(msg);$('status').hidden=!msg}
function fail(e){if(e?.name==='AbortError')return;console.error(e);const msg=e?.message||String(e);status(msg);if($('dialog').open){$('dialogError').textContent=msg;$('dialogError').hidden=false}}
function safe(fn){return (...a)=>Promise.resolve().then(()=>fn(...a)).catch(fail)}
function available(){if(!ready){status(L('La biblioteca todavía no está lista. Reintenta el inicio.','The library is not ready. Retry startup.'));return false}return true}
function idlePlayback(){if(S.loading||rustSyncing){status(L('Hay una carga en curso. Cancela o espera a que finalice.','A load is in progress. Cancel or wait for it to finish.'));return false}return true}
function persistState(){if(!ready)return Promise.resolve();return db.put('settings',{id:'state',queue:S.queue,cursor:S.cursor,current:S.current,repeat:S.repeat,shuffle:S.shuffle,volume:S.volume,eq:S.eq,sort:S.sort,position:S.position,mix:S.mix,playbackRate:S.playbackRate,preservePitch:S.preservePitch,activeProfileId:S.activeProfileId,source:S.source||null})}
function save(){updateSpeedUI();clearTimeout(saveTimer);saveTimer=setTimeout(()=>persistState().catch(fail),100)}
// Keep the session independent from S.position (which always belongs to the track).
let sessionStorageRef;try{sessionStorageRef=window.localStorage}catch{}
const sessionClock=new SessionClock({elapsedMs:loadSession(sessionStorageRef)});
let sessionTicker=null,rustAudible=false,rustPollBusy=false,rustQueue=[],rustEnded=false,rustSyncing=false,rustPollError='',rustRevision=0;
function updateSession(){
  const formatted=formatSession(sessionClock.elapsed());
  if($('sessionElapsed').textContent!==formatted)$('sessionElapsed').textContent=formatted;
  const running=rustHost?rustAudible:sessionClock.running;
  const label=running?tr('En marcha'):tr('En pausa');
  if($('sessionState').textContent!==label)$('sessionState').textContent=label;
  $('sessionBar').classList.toggle('running',running);
  if($('visualElapsed')){$('visualElapsed').textContent=formatted;$('visualRunning').textContent=label}
}
function checkpointSession(){if(rustHost)rustInvoke('rust_checkpoint_session').catch(console.warn);else{saveSession(sessionStorageRef,sessionClock);H.flush().catch(fail)}}
function sessionPlayback(active){
  if(rustHost)return;
  if(sessionClock.setPlaying(active)){
    if(sessionClock.running&&!sessionTicker)sessionTicker=setInterval(updateSession,250);
    else if(!sessionClock.running&&sessionTicker){clearInterval(sessionTicker);sessionTicker=null}
    updateSession();checkpointSession();
  }
}
async function resetSession(){if(rustHost){await rustInvoke('rust_reset_session');await pollRust()}else{sessionClock.reset();updateSession();checkpointSession()}}
$('sessionReset').onclick=safe(resetSession);
updateSession();
// Wall-clock difference, not a count of ticks: throttled background callbacks do
// not cause the timer to advance one second at a time or miss multiple seconds.
setInterval(()=>{checkpointSession()},5000);
document.addEventListener('visibilitychange',()=>{updateSession();checkpointSession()});
window.addEventListener('pagehide',checkpointSession);
const E=new Engine($('audio'),{time:(p,d)=>{S.position=p;S.duration=Number.isFinite(d)?d:0;updateTime()},playing:p=>{S.playing=p;updateTransport()},audible:sessionPlayback,history:sample=>{if(!rustHost)H.observe(sample)},transition:(t,token)=>onMixedTrack(t,token),mix:detail=>updateMixUI(detail),prepare:()=>refreshPrepare(),mixStatus:status,ended:()=>safe(()=>sleep?.kind==='track'?sleepFinish():advance(1,true))(),error:fail,command:a=>safe(()=>({next:()=>advance(1),previous:()=>advance(-1),play:toggle,pause:()=>E.pause(),sleepDone:()=>sleep?.kind==='minutes'&&sleepFinish(true)}[a]?.()))()});
// Screen policy is explicit and independent of playback profiles and visual theme.
const wake=new ScreenAwake({
 visible:()=>pageActive&&!document.hidden,
 request:async()=>{
  if(rustHost){try{if(await rustInvoke('rust_keep_screen',{enabled:true}))return {kind:'rust'}}catch{}}
  if(native&&platform!=='web'){try{const r=await native.keepScreenOn({enabled:true});if(r?.active===true)return {kind:'native'};throw Error('System refused')}catch{}}
  if(navigator.wakeLock?.request)return await navigator.wakeLock.request('screen');
  throw Error('Screen Wake Lock unavailable')
 },
 release:async h=>{if(h.kind==='rust')await rustInvoke('rust_keep_screen',{enabled:false});else if(h.kind==='native')await native.keepScreenOn({enabled:false});else await h.release()},
 onStatus:()=>updateWakeUI()
});
function wakeLabel(){return ({off:L('Sistema · pantalla normal','System · normal screen timeout'),standby:L('En espera de reproducción o ventana visible','Waiting for playback or visible window'),pending:L('Solicitando pantalla activa…','Requesting screen wake lock…'),active:L('Pantalla activa · solicitud concedida','Screen awake · request granted'),released:L('El sistema liberó la solicitud','System released the wake lock'),unavailable:L('No disponible o denegada por el sistema','Unavailable or denied by the system')})[wake.state]||''}
function updateWakeUI(){const b=$('wakeOpen');if(!b)return;b.dataset.status=wake.state;b.classList.toggle('active',wake.state==='active');b.textContent=wake.state==='active'?'☀ ✓':'☀';b.title=wakeLabel();b.setAttribute('aria-label',L('Pantalla activa: ','Screen awake: ')+wakeLabel());if($('settingsWakeStatus'))$('settingsWakeStatus').textContent=wakeLabel();if($('wakeDialogStatus'))$('wakeDialogStatus').textContent=wakeLabel()}
function syncWake(retry=false){wake.update(prefs.keepScreen,S.playing,{retry}).catch(()=>{});updateWakeUI()}
function wakeDialog(){const n=dialog(L('Mantener pantalla encendida','Keep screen on')),msg=el('p','wake-status',wakeLabel());msg.id='wakeDialogStatus';n.append(msg,el('p','',L('El sistema mantiene sus ajustes globales de brillo y bloqueo.','Global brightness and lock settings are unchanged.')));
 for(const [policy,label] of [['off',L('Sistema (desactivado)','System default (off)')],['playing',L('Mientras reproduzco','While playing')],['always',L('Mientras Maxound esté visible','While Maxound is visible')]]){const b=button(label,async()=>{prefs=preferences({...prefs,keepScreen:policy});await db.put('settings',prefs);syncWake(true);closeDialog();if(S.view==='settings')render()},prefs.keepScreen===policy?'primary':'');n.append(b)}
 n.append(button(L('Reintentar solicitud','Retry request'),()=>syncWake(true)))
}
function syncVisual(){const enabled=S.view==='visual'&&visualType(prefs)!=='off'&&!document.hidden&&pageActive;
 // Skins with needles or a magic eye read the same real signal as Visualization.
 const live=enabled||['hifi80','valve'].includes(prefs.device)&&!document.hidden&&pageActive;
 E.setVisual(live,prefs.mobileVisualAudio&&(visualType(prefs)!=='off'||live&&!enabled));
 if(rustHost&&live!==visualRequested){visualRequested=live;deadline(rustInvoke('rust_visual_enabled',{enabled:live}),5000,'Visualización no disponible').catch(()=>{if(visualRequested===live)visualRequested=!live})}
}
// File name only when it tells something the title does not (e.g. "Track 01" vs "pista_07.mp3").
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[_\W]+/g,' ').trim();
const fileLabel=t=>{const f=String(t?.file||'');return f&&!norm(f.replace(/\.[^.]+$/,'')).includes(norm(t.title))?f:''};
function syncVisualTrack(){if(!$('visualTrack'))return;const t=byId(S.current);const qi=queueInfo(),qb=$('visualQueue');if(qb){qb.replaceChildren();qb.hidden=!qi;if(qi){qb.append(el('span','visual-folder','▱ '+qi.folder));if(qi.from)qb.append(el('span','visual-from',L('Escuchando ','Playing ')+qi.from));qb.append(el('span','visual-count',L('Canción ','Track ')+qi.position+L(' de ',' of ')+qi.total+' · '+qi.heard+' '+(qi.heard===1?L('escuchada','heard'):L('escuchadas','heard'))))}}$('visualTrack').textContent=t?.title||L('Sin canción','No track');$('visualFile').textContent=fileLabel(t);const o=$('visualNow');if(o){o.textContent=t?.title||'';const sub=[t?.artist===unknown.artist?'':t?.artist,fileLabel(t)].filter(Boolean).join(' · ');if(sub)o.append(el('small','',sub))}$('visualArtist').textContent=t?.artist===unknown.artist?tr(unknown.artist):t?.artist||'Maxound';updateSession()}
async function setUiMode(mode){if(!['simple','full','advanced'].includes(mode))return;prefs=preferences({...prefs,uiMode:mode});applyAppearance(prefs);syncUiMode();await db.put('settings',prefs);status(mode==='simple'?L('Vista Sencilla: lo esencial para escuchar.','Simple view: the essentials for listening.'):mode==='advanced'?L('Vista Avanzada: todos los controles a mano.','Advanced view: every control at hand.'):L('Vista Completa.','Full view.'));if(mode==='simple'&&['visual','history'].includes(S.view))navigate('tracks');else if(S.view==='visual')navigate('visual');else render()}
function syncUiMode(){for(const b of document.querySelectorAll('#uiMode button')){const on=b.dataset.ui===prefs.uiMode;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on))}}
document.querySelectorAll('#uiMode button').forEach(b=>b.onclick=safe(()=>setUiMode(b.dataset.ui)));
async function setVisualPrefs(patch){prefs=preferences({...prefs,...patch});applyAppearance(prefs);syncVisual();visualView?.sync();await db.put('settings',prefs)}
function liveData(){const t=byId(S.current);return [[L('Orden','Order'),orderText()],[L('Velocidad','Speed'),(Math.round(S.playbackRate*100)/100)+'×'+(S.preservePitch?L(' · tono original',' · original pitch'):'')],['BPM',S.bpm&&S.bpmTrack===S.current?String(Math.round(S.bpm*S.playbackRate)):'—'],[L('Transición','Transition'),mixText()],[L('Modo','Mode'),$('modeOpen')?.textContent.replace(/^Modo:\s*/,'')||'—'],[L('Canción','Track'),t?formatTime(S.position)+' / '+formatTime(S.duration):'—'],[L('Carpeta','Folder'),queueInfo()?.folder||'—'],[L('En la cola','In queue'),(()=>{const q=queueInfo();return q?q.position+L(' de ',' of ')+q.total+' · '+q.heard+' '+L('escuchadas','heard'):'—'})()],[L('Motor','Engine'),rustHost?'Rust · Symphonia':E.mode==='native'?'Android/iOS nativo':'WebAudio']]}
function showVisual(host){
 visualView=createVisualView({preferences:()=>prefs,playing:()=>S.playing,signal:()=>rustHost?rustInvoke('rust_visual'):E.mode==='web'?webSignal(E.analyser,E.ctx):null,nativeEngine:()=>!rustHost&&E.mode==='native',quickMix,enableLive:safe(async()=>{await setVisualPrefs({mobileVisualAudio:true});await applyRate();status(L('Visualización real activada. Se puede desactivar en Configuración → Visual.','Live visualization on. You can turn it off in Settings → Visual.'))}),source:()=>rustHost?'Rust · FFT':'WebAudio · FFT',settings:()=>navigate('settings'),notice:status,reset:safe(resetSession),previous:safe(()=>advance(-1)),next:safe(()=>advance(1)),toggle:safe(toggle),orderText,order:orderDialog,setVisual:safe(setVisualPrefs),live:liveData});
 host.append(visualView.root);syncVisualTrack();visualView.renderer.start()
}
document.addEventListener('visibilitychange',()=>{syncWake(true);syncVisual()});
window.addEventListener('pagehide',()=>{pageActive=false;syncWake();syncVisual()});
window.addEventListener('pageshow',()=>{pageActive=true;syncWake(true);syncVisual()});
$('visualOpen').onclick=()=>navigate('visual');$('skinOpen').onclick=skinDialog;$('skinOpenTop').onclick=skinDialog;$('wakeOpen').onclick=wakeDialog;
$('fileInput').accept=AUDIO_ACCEPT;
// Temporizador de apagado: funciona igual en web, escritorio y Android. En Android la
// parada por minutos la hace el servicio de reproducción, así funciona con la pantalla apagada.
let sleep=null,sleepGain=1,sleepBusy=false,sleepSentAt=0;
const nativeSleep=()=>!rustHost&&E.mode==='native'&&native;
function sleepOverlap(){return S.mix.mode==='crossfade'&&!(E.mode==='native'&&!rustHost)?Number(S.mix.seconds)||0:0}
async function setSleepGain(g){g=Math.round(g*50)/50;if(Math.abs(g-sleepGain)<.001)return;sleepGain=g;await setVolume()}
function syncNativeSleep(force=false){if(!nativeSleep()||(!force&&Date.now()-sleepSentAt<15000))return;sleepSentAt=Date.now();native.sleep?.({ms:sleep?.kind==='minutes'?Math.max(0,sleep.endsAt-Date.now()):-1}).catch(()=>{})}
function updateSleepUI(left){const b=$('sleepOpen');if(!b)return;const text=!sleep?'⏾':sleep.kind==='track'?'⏾ ♪':'⏾ '+sleepClock(left??(sleep.endsAt-Date.now())/1000);if(b.textContent!==text)b.textContent=text;b.classList.toggle('active',!!sleep);b.setAttribute('aria-label',sleep?L('Temporizador activo: ','Sleep timer on: ')+text.slice(2):L('Temporizador de apagado','Sleep timer'))}
async function sleepFinish(byService=false){if(sleepBusy)return;sleepBusy=true;try{sleep=null;if(!byService&&S.playing)await transportPause();await setSleepGain(1);syncNativeSleep(true)}finally{sleepBusy=false}updateSleepUI();status(L('Temporizador: música detenida. Que descanses.','Sleep timer: music stopped. Rest well.'))}
async function sleepTick(){
 if(!sleep||sleepBusy)return;
 const st=sleepStep(sleep,{position:S.position,duration:S.duration,current:S.current,rate:S.playbackRate,overlap:sleepOverlap()});
 updateSleepUI(st.left);
 const byService=nativeSleep()&&sleep.kind==='minutes';
 if(byService)syncNativeSleep();
 if(st.stop){await sleepFinish(byService);return}
 if(!byService&&S.playing)await setSleepGain(st.gain);
}
setInterval(()=>{sleepTick().catch(console.warn)},250);
async function setSleep(timer){sleep=timer;if(!timer)await setSleepGain(1);syncNativeSleep(true);updateSleepUI();closeDialog();
 status(!timer?L('Temporizador desactivado.','Sleep timer off.'):timer.kind==='track'?L('La música se detendrá al terminar esta canción.','Music will stop when this song ends.'):L('La música se detendrá en ','Music will stop in ')+timer.minutes+' min.')}
function sleepDialog(){const n=dialog(L('Temporizador de apagado','Sleep timer')),info=el('p','sleep-status');
 info.textContent=!sleep?L('Desactivado.','Off.'):sleep.kind==='track'?L('Se detendrá al terminar la canción actual.','Stops when the current song ends.'):L('Se detendrá en ','Stops in ')+sleepClock((sleep.endsAt-Date.now())/1000)+L(' (a las ',' (at ')+new Date(sleep.endsAt).toLocaleTimeString(prefs.language,{hour:'2-digit',minute:'2-digit'})+').';
 n.append(info,el('p','',L('Antes de pausar, la música baja suavemente (30 segundos al usar minutos y 4 al final de la canción). Tu volumen guardado no cambia.','Before pausing, the music fades out gently (30 seconds with minutes, 4 at the end of the song). Your saved volume is not changed.')));
 const grid=el('div','sleep-grid');for(const m of SLEEP_MINUTES)grid.append(button(m+' min',()=>setSleep(sleepTimer('minutes',{minutes:m})),sleep?.kind==='minutes'&&sleep.minutes===m?'primary':''));
 grid.append(button(L('Al terminar la canción','When the song ends'),()=>{if(!S.current){status(L('Primero reproduce una canción.','Play a song first.'));return}return setSleep(sleepTimer('track',{trackId:S.current}))},sleep?.kind==='track'?'primary':''));
 const custom=el('input'),row=el('div','sleep-custom');custom.type='number';custom.min=1;custom.max=720;custom.value=sleep?.minutes||20;custom.setAttribute('aria-label',L('Minutos','Minutes'));
 row.append(el('span','',L('Otro:','Other:')),custom,el('span','','min'),button(L('Iniciar','Start'),()=>setSleep(sleepTimer('minutes',{minutes:custom.value}))));
 n.append(grid,row);if(sleep)n.append(button(L('Desactivar temporizador','Turn off timer'),()=>setSleep(null)));
}
// Escritorio: teclas multimedia, panel del sistema, bandeja y mini reproductor.
let mediaKey='',mediaAt=0,mediaBusy=false,miniMode=false,miniPinned=localStorage.getItem('maxound-mini-pin')!=='0';
function mediaSync(force=false){if(!rustHost||!ready)return;const t=byId(S.current),key=[S.current,S.playing,Math.round(S.duration)].join('|'),at=Date.now();
 if(!force&&key===mediaKey&&!(S.playing&&at-mediaAt>5000))return;mediaKey=key;mediaAt=at;
 rustInvoke('rust_media_update',{now:{loaded:!!t,playing:!!S.playing,title:t?.title||'',artist:t&&t.artist!==unknown.artist?t.artist||'':'',album:t&&t.album!==unknown.album?t.album||'':'',duration:Number(S.duration)||0,position:Number(S.position)||0}}).catch(()=>{})}
async function setMini(on){if(!rustHost)return;miniMode=!!on;document.documentElement.classList.toggle('mini-player',miniMode);$('miniPin').classList.toggle('active',miniPinned);$('miniPin').setAttribute('aria-pressed',String(miniPinned));
 try{await rustInvoke('rust_mini',{enabled:miniMode,pinned:miniPinned})}catch(e){miniMode=false;document.documentElement.classList.remove('mini-player');throw e}}
async function pollMedia(){if(!rustHost||mediaBusy)return;mediaBusy=true;try{for(const e of await rustInvoke('rust_media_events')||[]){const [name,arg]=String(e).split(':');
 const act={play:()=>S.current?transportPlay():toggle(),pause:transportPause,toggle,next:()=>advance(1),previous:()=>advance(-1),seek:()=>transportSeek(S.position+Number(arg||0)),position:()=>transportSeek(Number(arg)),mini:()=>setMini(!miniMode)}[name];
 if(act){await safe(act)();mediaSync(true)}}}catch{}finally{mediaBusy=false}}
if(rustHost)setInterval(pollMedia,250);
$('sleepOpen').onclick=sleepDialog;$('miniOpen').hidden=!rustHost;$('miniOpen').onclick=safe(()=>setMini(true));$('miniExit').onclick=safe(()=>setMini(false));
$('miniPin').onclick=safe(async()=>{miniPinned=!miniPinned;localStorage.setItem('maxound-mini-pin',miniPinned?'1':'0');await setMini(true)});

// Rust owns all desktop tracks, queue advancement, DSP and the cumulative clock.
async function rustOptions(){if(rustHost)await rustInvoke('rust_options',{options:{...S.mix,repeat:S.repeat,volume:S.volume*sleepGain,eq:S.eq,crossfeed:CROSSFEED[prefs.crossfeed]||0,playbackRate:S.playbackRate,preservePitch:S.preservePitch}})}
async function rustLoad(index,autoplay,position=0){
  rustRevision++;rustEnded=false;rustQueue=[...S.queue];
  await rustOptions();
  try{await rustInvoke('rust_load',{ids:rustQueue,cursor:index,position,autoplay})}catch(e){rustQueue=[];S.playing=false;updateTransport();throw e}
  S.playing=autoplay;S.position=position;updateTransport();updateTime();
}
async function pollRust(){
  if(!rustHost||rustPollBusy||S.loading||rustSyncing)return;
  rustPollBusy=true;const rev=rustRevision;
  try{
    const st=await deadline(rustInvoke('rust_status'),8000,L('Motor Rust no responde.','Rust engine is not responding.'));
    if(rev!==rustRevision||S.loading||rustSyncing)return;
    sessionClock.baseMs=st.sessionMs;sessionClock.startedAt=null;rustAudible=st.audible;updateSession();
    if(st.error&&st.error!==rustPollError){rustPollError=st.error;status(st.error)}
    if(!st.error)rustPollError='';
    if(st.historyLostFrames>0&&!S.historyWarning){S.historyWarning=true;status(L('El registro de audio perdió algunos datos por sobrecarga.','Audio history lost some data due to overload.'))}
    if(st.loaded&&S.current&&st.queueIndex!=null&&rustQueue[st.queueIndex]){
      const id=rustQueue[st.queueIndex],changed=S.current!==id||S.cursor!==st.queueIndex;
      S.cursor=st.queueIndex;S.current=id;S.position=st.positionSeconds;S.duration=st.durationSeconds||byId(id)?.duration||0;S.playing=st.playing;
      rustEnded=st.ended;
      if(changed){await now();save()}else{updateTransport();updateTime()}
      const from=byId(rustQueue[st.outgoingIndex]),to=byId(id);
      updateMixUI(from&&to?{from,to}:null);
    }else if(!st.loaded&&st.error){rustQueue=[];S.playing=false;updateTransport()}
  }catch(e){if(String(e)!==rustPollError){rustPollError=String(e);fail(e)}}finally{rustPollBusy=false}
}
async function syncRustQueue(){
  if(!rustHost||S.loading||rustSyncing||!S.current)return;
  if(!rustQueue.length||JSON.stringify(S.queue)===JSON.stringify(rustQueue)){await rustOptions();return}
  rustSyncing=true;
  try{await rustLoad(S.cursor,S.playing,S.position)}finally{rustSyncing=false}
}
async function transportSeek(seconds){if(!available()||!idlePlayback())return;seconds=Math.max(0,Math.min(Number(seconds)||0,S.duration||0));if(rustHost){if(!rustQueue.length){S.position=seconds;updateTime();return}if(rustEnded){await rustLoad(S.cursor,false,seconds)}else await rustInvoke('rust_seek',{seconds:Math.max(0,seconds)});S.position=seconds;updateTime()}else await E.seek(seconds)}
async function transportPause(){if(S.loading&&loadController&&!rustHost){loadController.abort();return}if(rustHost){if(rustQueue.length)await rustInvoke('rust_pause');S.playing=false;updateTransport()}else await E.pause()}
async function transportPlay(){if(!available()||!idlePlayback())return;if(rustHost){if(rustEnded||!rustQueue.length){if(!rustQueue.length&&S.current){await rustLoad(S.cursor,true,S.position)}else await playIndex(Math.max(0,S.cursor),true);}else await rustInvoke('rust_play')}else await E.play()}
async function setEQ(){if(rustHost)await rustOptions();else await E.setEQ(S.eq)}
async function setVolume(){if(rustHost)await rustOptions();else await E.setVolume(S.volume*sleepGain)}
async function applyCrossfeed(){if(rustHost)await rustOptions();else if(E.mode!=='native')await E.setCrossfeed(CROSSFEED[prefs.crossfeed]||0)}
async function importRust(folder){
  if(job)return;job=1;status(tr('Importando archivos seleccionados…'));
  try{const r=await rustInvoke('rust_import',{folder});S.tracks=r.tracks;render();status(tr('Importados: ')+r.imported+tr(' · Duplicados: ')+r.duplicates+tr(' · Errores: ')+r.errors.length+(r.errors.length?' · '+r.errors[0]:''))}
  finally{job=0}
}
function button(text,fn,cls='',aria){let b=el('button',cls,text);b.type='button';if(aria)b.setAttribute('aria-label',aria);b.onclick=async(...args)=>{if(b.disabled)return;b.disabled=true;b.setAttribute('aria-busy','true');try{await fn(...args)}catch(e){fail(e)}finally{b.disabled=false;b.removeAttribute('aria-busy')}};return b}
// One in-flight load per cover: nowArt and miniArt request the same track at once; without
// sharing, each created its own object URL and the overwritten one was never revoked.
const artLoads=new Map();
function coverUrl(track){const id=track.id;if(artUrls.has(id))return Promise.resolve(artUrls.get(id));if(!artLoads.has(id))artLoads.set(id,loadCover(track).finally(()=>artLoads.delete(id)));return artLoads.get(id)}
async function loadCover(track){const id=track.id;let c=await db.get('covers',id);if(!c?.blob&&track.source==='rust'&&track.cover){const r=await rustInvoke('rust_artwork',{id});if(r?.base64){const a=Uint8Array.from(atob(r.base64),v=>v.charCodeAt(0));c={id,blob:new Blob([a],{type:r.mime||'image/jpeg'})};await db.put('covers',c)}}if(!c?.blob&&track.source==='native'&&native&&!track.noArtwork){const r=await native.artwork({uri:track.uri});if(r?.base64){const a=Uint8Array.from(atob(r.base64),v=>v.charCodeAt(0));c={id,blob:new Blob([a],{type:r.mime||'image/jpeg'})};await db.put('covers',c);track.cover=true;await db.put('tracks',track)}else{track.noArtwork=true;await db.put('tracks',track)}}if(!c?.blob)return null;if(artUrls.has(id))return artUrls.get(id);const url=URL.createObjectURL(c.blob);artUrls.set(id,url);if(artUrls.size>100){let [k,u]=artUrls.entries().next().value;URL.revokeObjectURL(u);artUrls.delete(k)}return url}
async function paintArt(node,track){node.artRevision=(node.artRevision||0)+1;const rev=node.artRevision;node.replaceChildren(document.createTextNode('♫'));if(!track||(!track.cover&&track.source!=='native'))return;const url=await coverUrl(track);if(!url||!node.isConnected||node.artRevision!==rev)return;let img=el('img');img.alt='';img.src=artUrls.get(track.id)||url;node.replaceChildren(img)}
const artworkQueue=[];let artworkActive=0;
function pumpArtwork(){while(artworkActive<4&&artworkQueue.length){const [node,track]=artworkQueue.shift();if(!node.isConnected)continue;artworkActive++;deadline(paintArt(node,track),12000,'Carátula no disponible').catch(()=>{}).finally(()=>{artworkActive--;pumpArtwork()})}}
const observer='IntersectionObserver' in window?new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);artworkQueue.push([e.target,e.target.track]);pumpArtwork()}},{rootMargin:'100px'}):null;
function art(track){const a=el('div','artwork','♫');a.track=track;queueMicrotask(()=>{if(!a.isConnected)return;if(observer)observer.observe(a);else{artworkQueue.push([a,track]);pumpArtwork()}});return a}
function visibleTracks(){let ts=filterTracks(S.tracks,S.q);if(S.view==='favorites')ts=ts.filter(t=>t.favorite);if(S.group){if(S.view==='playlists'){const p=S.playlists.find(x=>x.id===S.group);return (p?.tracks||[]).map(byId).filter(t=>t&&ts.includes(t))}if(S.view==='folders'){const f=folderFind(ts,S.group);return folderOrder(f?.tracks||[])}const g=groups(ts,S.view).find(x=>x.key===S.group);return sortTracks(g?.tracks||[],S.view==='albums'?'album':S.sort)}return sortTracks(ts,S.sort)}
function folderFind(tracks,key){const base=folderBase(S.tracks),depth=String(key).split('/').length;return folderLevels(tracks,base)[depth-1]?.find(g=>g.key===key)||null}
function folderPath(key){const parts=String(key).split('/'),nav=el('nav','folder-path');nav.setAttribute('aria-label',L('Ruta de la carpeta','Folder path'));const root=folderRoot(S.tracks);if(root)nav.append(el('span','folder-root',(root.includes(':')?'':'/')+root+'/'));parts.forEach((name,i)=>{const k=parts.slice(0,i+1).join('/');if(i)nav.append(el('span','folder-sep','›'));nav.append(i===parts.length-1?el('strong','',name):button(name,()=>{S.group=k;S.folderLevel=i+1;S.page=1;render()},'folder-crumb'))});return nav}
function renderFolders(host){const all=filterTracks(S.tracks,S.q),levels=folderLevels(all,folderBase(S.tracks));if(!levels.length){if(S.q||S.tracks.length){host.append(empty(tr('No hay resultados')));return}const f=el('div','empty');f.append(el('div','empty-mark','▱'),el('h2','',L('Todavía no hay carpetas','No folders yet')),el('p','',canScan?L('Pulsa Escanear para leer la música del teléfono. Las carpetas aparecerán aquí por niveles: el nivel 1 con todas las canciones y cada nivel siguiente con sus subcarpetas.','Tap Scan to read the music on your phone. Folders will appear here by level: level 1 with every track and each next level with its subfolders.'):L('Importa una carpeta de música. Aparecerá aquí por niveles: el nivel 1 con todas las canciones y cada nivel siguiente con sus subcarpetas.','Import a music folder. It will appear here by level: level 1 with every track and each next level with its subfolders.')));f.append(canScan?button(tr('Escanear'),()=>$('scan').click(),'primary'):button(tr('Importar música'),()=>$('importBtn').click(),'primary'));host.append(f);return}S.folderLevel=Math.min(Math.max(1,S.folderLevel||1),levels.length);const gs=levels[S.folderLevel-1];$('viewCount').textContent=countLabel(gs.length,'folders')+' · '+L('nivel ','level ')+S.folderLevel;
 const tabs=el('div','level-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',L('Nivel de carpeta','Folder level'));levels.forEach((lv,i)=>{const b=button(L('Nivel ','Level ')+(i+1),()=>{S.folderLevel=i+1;S.page=1;render()},i+1===S.folderLevel?'selected':'');b.setAttribute('role','tab');b.setAttribute('aria-selected',String(i+1===S.folderLevel));b.append(el('small','',' '+lv.length));tabs.append(b)});host.append(tabs);
 const root=folderRoot(S.tracks);host.append(el('p','muted level-help',(S.folderLevel===1?L('Nivel 1: la carpeta principal con todas sus canciones.','Level 1: the main folder with all its tracks.'):L('Nivel '+S.folderLevel+': cada carpeta incluye también sus subcarpetas.','Level '+S.folderLevel+': each folder includes its subfolders too.'))+(root?L(' Ruta base: ',' Base path: ')+(root.includes(':')?'':'/')+root+'/':'')));
 // Selección: varias carpetas del mismo nivel se escuchan juntas.
 if(S.folderPickLevel!==S.folderLevel||!(S.folderPick instanceof Set)){S.folderPick=new Set();S.folderPickLevel=S.folderLevel}
 for(const k of [...S.folderPick])if(!gs.some(g=>g.key===k))S.folderPick.delete(k);
 const picked=()=>gs.filter(g=>S.folderPick.has(g.key)),pickHead=el('div','folder-pick-head'),pickHint=el('span','muted',''),pickAll=button('',()=>{const all=gs.length&&gs.every(g=>S.folderPick.has(g.key));if(all)S.folderPick.clear();else gs.forEach(g=>S.folderPick.add(g.key));paint()},'chip');
 pickHead.append(pickHint,pickAll);if(gs.length>1)host.append(pickHead);
 const bar=el('div','folder-pick-bar'),barText=el('span','folder-pick-text'),barActions=el('div','folder-pick-actions');bar.setAttribute('role','region');bar.setAttribute('aria-label',L('Carpetas seleccionadas','Selected folders'));
 barActions.append(button('▶ '+L('Escuchar juntas','Play together'),()=>playFolders(picked(),false),'primary'),button('⇄ '+L('Aleatorio','Shuffle'),()=>playFolders(picked(),true)),button('×',()=>{S.folderPick.clear();paint()},'',L('Quitar selección','Clear selection')));bar.append(barText,barActions);
 const checks=new Map();
 const paint=()=>{const sel=picked(),n=sel.length,tracks=folderSelection(gs,[...S.folderPick]);pickHint.textContent=n?L('Seleccionadas: ','Selected: ')+n:L('Marca ☐ varias carpetas para escucharlas juntas.','Tick ☐ several folders to play them together.');pickAll.textContent=gs.length&&n===gs.length?L('Quitar todas','Clear all'):L('Seleccionar todas','Select all');
  for(const [k,[b,row]] of checks){const on=S.folderPick.has(k);b.textContent=on?'☑':'☐';b.setAttribute('aria-checked',String(on));row.classList.toggle('picked',on)}
  bar.hidden=!n;barText.textContent=countLabel(n,'folders')+' · '+countLabel(tracks.length,'tracks')+(totalDuration(tracks)?' · '+totalDuration(tracks):'')};
 const list=el('div','folder-list');for(const g of gs.slice(0,S.page*80)){const row=el('div','folder-row');const check=button('☐',()=>{if(S.folderPick.has(g.key))S.folderPick.delete(g.key);else S.folderPick.add(g.key);paint()},'folder-check',L('Seleccionar ','Select ')+g.name);check.setAttribute('role','checkbox');checks.set(g.key,[check,row]);const open=button('',()=>{S.group=g.key;S.page=1;render()},'folder-open');open.append(el('span','folder-icon','▱'));const txt=el('span','folder-text');txt.append(el('strong','folder-name',g.name),g.depth>1?el('span','folder-full',g.path.join(' › ')):'',el('small','',countLabel(g.tracks.length,'tracks')+(totalDuration(g.tracks)?' · '+totalDuration(g.tracks):'')+(g.subfolders?' · '+countLabel(g.subfolders,'folders'):'')));open.append(txt);open.title=g.path.join('/');const play=button('▶',()=>playFolders([g],false),'folder-play',L('Reproducir en orden ','Play in order ')+g.name);const mix=button('⇄',()=>playFolders([g],true),'folder-play',L('Reproducir en aleatorio ','Shuffle ')+g.name);row.append(check,open,play,mix);list.append(row)}host.append(bar,list);if(gs.length>S.page*80)host.append(button(tr('Ver más'),()=>{S.page++;render()}));paint()}
async function playFolders(gs,random){if(!gs.length)return;await playFolder(folderSelection(gs,gs.map(g=>g.key)),random);if(S.queue.length)S.source={kind:'folders',names:gs.map(g=>g.path.join(' › ')),tracks:S.queue.length};syncVisualTrack();save()}
async function playFolder(tracks,random){if(!tracks.length||!idlePlayback())return;const ids=folderOrder(tracks).map(x=>x.id);if(random){const q=shuffle(ids);S.shuffle=true;await playTrack(q[0],q)}else{S.shuffle=false;await playTrack(ids[0],ids)}updateTransport()}
function empty(message){if(S.view==='favorites'&&!S.q&&S.tracks.length){const f=el('div','empty');f.append(el('div','empty-mark','♡'),el('h2','',L('Aún no tienes favoritos','No favorites yet')),el('p','',L('Toca ♡ junto a una canción o en el reproductor para guardarla aquí.','Tap ♡ next to a track or in the player to keep it here.')),button(L('Ver canciones','Browse tracks'),()=>navigate('tracks'),'primary'));return f}let n=el('div','empty');n.append(el('div','empty-mark','♫'),el('h2','',message),el('p','',S.q?tr('Prueba otra búsqueda.'):tr('Los archivos se conservan en este dispositivo; no se suben a internet.')));if(!S.q)n.append(button(tr('Importar música'),openImport,'primary'));return n}
const allProfiles=()=>[...builtInProfiles(),...S.customProfiles];
const selectedProfile=()=>allProfiles().find(p=>p.id===S.activeProfileId&&profileMatches(p,S,prefs));
function updateSpeedUI(){syncProBar?.();
 const speed=$('speedOpen'),mode=$('modeOpen'),tempo=$('bpmIndicator');
 speed.textContent=formatRate(S.playbackRate);speed.title=L('Velocidad de reproducción','Playback speed');speed.setAttribute('aria-label',L('Velocidad de reproducción','Playback speed')+' '+formatRate(S.playbackRate));
 speed.classList.toggle('active',S.playbackRate!==1);
 const profile=selectedProfile();mode.textContent=L('Modo: ','Mode: ')+(profile?.name||L('Personalizado','Custom'));mode.title=L('Cambiar modo de escucha','Change listening mode');mode.setAttribute('aria-label',mode.textContent);
 const bpm=tempoBpm(S.bpm,S.playbackRate);tempo.textContent=bpm==null?'BPM —':bpm+' BPM';tempo.title=L('BPM calculados a partir del BPM original ingresado','BPM calculated from entered original tempo');
}
async function metadataReady(audio){
 if(audio.readyState>=1)return;
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>finish(new Error(L('No se pudo cargar la pista para cambiar velocidad.','Could not load the track to change speed.'))),10000);
  function finish(err){clearTimeout(timer);audio.removeEventListener('loadedmetadata',ok);audio.removeEventListener('error',bad);err?reject(err):resolve()}
  function ok(){finish()}function bad(){finish(new Error(L('Archivo no disponible.','File unavailable.')))}
  audio.addEventListener('loadedmetadata',ok,{once:true});audio.addEventListener('error',bad,{once:true});
 })
}
async function applyRate(){
 if(rustHost){await rustOptions();return}
 const track=byId(S.current),switchEngine=E.mode==='native'&&(S.playbackRate!==1||(prefs.mobileVisualAudio&&visualType(prefs)!=='off'))&&track;
 E.setVisual(S.view==='visual'&&visualType(prefs)!=='off',prefs.mobileVisualAudio&&visualType(prefs)!=='off');
 E.setRate(S.playbackRate,S.preservePitch);
 if(switchEngine){
  const was=S.playing,pos=S.position;S.loading=true;
  try{await E.load(track);await metadataReady(E.audio);await E.seek(pos);if(was)await E.play()}
  catch(error){
    if(S.playbackRate===1&&S.mix.mode==='normal'&&!S.mix.trimSilence&&prefs.mobileVisualAudio){
      E.forceVisualWeb=false;await E.load(track);await E.seek(pos);if(was)await E.play();
      status(L('Esta pista requiere reproducción móvil nativa; sin visualización de audio.','This track needs native mobile playback; audio visualization unavailable.'));return
    }
    throw error
  }
  finally{S.loading=false;refreshPrepare()}
  status(L('La velocidad variable o visualización usa WebAudio en esta edición móvil.','Variable speed or visualization uses WebAudio in this mobile edition.'));
 }
}
async function changeRate(rate,preserve=S.preservePitch){if(!available()||!idlePlayback())throw new Error(L('Espera a que termine la carga.','Wait for loading to complete.'));
 const prev=[S.playbackRate,S.preservePitch];S.playbackRate=playbackSpeed(rate);S.preservePitch=!!preserve;
 try{await applyRate();await persistState();updateTransport();updateTime()}
 catch(e){[S.playbackRate,S.preservePitch]=prev;await applyRate().catch(()=>{});updateSpeedUI();throw e}
}
function speedDialog(){
 const n=dialog(L('Velocidad y BPM','Speed and BPM')),draft={rate:S.playbackRate,preserve:S.preservePitch},track=byId(S.current);
 const caption=el('strong','speed-value',formatRate(draft.rate)),range=el('input');range.type='range';range.min=.5;range.max=2;range.step=.01;range.value=draft.rate;range.setAttribute('aria-label',L('Multiplicador de velocidad','Playback multiplier'));
 const row=el('div','speed-presets'),keep=el('input');keep.type='checkbox';keep.checked=draft.preserve;
 const keepLabel=el('label','mix-choice');keepLabel.append(keep,document.createTextNode(L('Conservar tono original','Preserve original pitch')));
 const original=el('input'),target=el('input');for(const x of [original,target]){x.type='number';x.step='.1';x.disabled=!track}
 original.min=30;original.max=300;original.value=S.bpm??'';original.placeholder=L('BPM original de la canción','Track original BPM');original.setAttribute('aria-label',L('BPM original','Original BPM'));
 target.min=15;target.max=600;target.value=tempoBpm(S.bpm,draft.rate)??'';target.setAttribute('aria-label',L('BPM objetivo','Target BPM'));
 const feedback=el('p','speed-feedback','');
 function reflect(rate,syncTarget=true){draft.rate=playbackSpeed(rate);range.value=draft.rate;caption.textContent=formatRate(draft.rate);for(const b of row.children)b.classList.toggle('active',Number(b.dataset.rate)===draft.rate);if(syncTarget)target.value=tempoBpm(original.value,draft.rate)??'';feedback.textContent=''}
 for(const rate of RATE_STEPS){const b=button(formatRate(rate),()=>reflect(rate));b.dataset.rate=rate;row.append(b)}
 range.oninput=()=>reflect(range.value);keep.onchange=()=>draft.preserve=keep.checked;original.oninput=()=>reflect(draft.rate);
 const bpmCalc=button(L('Calcular velocidad','Calculate speed'),()=>{const r=rateForBpm(original.value,target.value);if(r==null){feedback.textContent=L('Ingresa un BPM original válido y un objetivo entre 0,5× y 2×.','Enter a valid original BPM and target within 0.5×–2×.');return}reflect(r);feedback.textContent=L('BPM resultante aproximado: ','Approximate resulting BPM: ')+tempoBpm(original.value,r)});bpmCalc.disabled=!track;
 const apply=button(L('Aplicar','Apply'),async()=>{
  if(track){
   const value=bpmValue(original.value);if(original.value.trim()&&value==null){feedback.textContent=L('El BPM original debe estar entre 30 y 300.','Original BPM must be between 30 and 300.');return}
   await db.put('settings',{id:'bpm:'+track.id,bpm:value});if(S.current===track.id){bpmRevision++;S.bpm=value;S.bpmTrack=track.id}
  }
  await changeRate(draft.rate,draft.preserve);closeDialog();updateSpeedUI();
  if(S.view==='settings')render()
 },'primary');
 n.append(caption,range,row,keepLabel,el('p','',L('La velocidad cambia el tempo de reproducción. Conservar el tono evita que las voces se vuelvan más agudas o graves.','Speed changes playback tempo. Pitch preservation avoids raising or lowering voices.')),el('h3','',L('Tempo de canción (BPM)','Track tempo (BPM)')),el('label','',L('BPM original (opcional, manual)','Original BPM (optional, manual)')),original,el('label','',L('BPM objetivo','Target BPM')),target,bpmCalc,feedback,el('p','',L('No se detecta el BPM automáticamente. El objetivo ajusta la velocidad general y no sincroniza los ritmos de las canciones.','BPM is not detected automatically. The target sets overall speed and does not beat-sync tracks.')),apply);reflect(draft.rate);
}
async function saveProfiles(){await db.put('settings',{id:'profiles',entries:S.customProfiles})}
async function applyProfile(profile){
 if(!profile)return;const p=profile.settings;const prev=S.activeProfileId;S.activeProfileId=profile.id;
 try{await applySettings({preferences:{...prefs,showSession:p.showSession},volume:p.volume??S.volume,sort:p.sort??S.sort,repeat:p.repeat,shuffle:p.shuffle,mix:{...p.mix,normalize:S.mix.normalize,targetLufs:S.mix.targetLufs},playbackRate:p.playbackRate,preservePitch:p.preservePitch,eq:p.eq??S.eq});updateSpeedUI();status(L('Modo aplicado: ','Mode applied: ')+profile.name)}
 catch(e){S.activeProfileId=prev;updateSpeedUI();throw e}
}
function saveCurrentProfile(){
 if(S.customProfiles.length>=100){status(L('Hay un máximo de 100 modos personalizados.','Up to 100 custom modes are supported.'));return}
 promptName(L('Guardar modo personalizado','Save custom mode'),'',async name=>{
  const p={id:'custom-'+crypto.randomUUID(),name:name.trim().slice(0,60),settings:captureProfile(S,prefs),builtIn:false,description:''};S.customProfiles.push(p);S.activeProfileId=p.id;await saveProfiles();await persistState();updateSpeedUI()
 })
}
function modeDialog(){
 const n=dialog(L('Modos de escucha','Listening modes'));
 n.append(el('p','',L('Aplica un conjunto de preferencias sin modificar la música, el historial ni el tiempo acumulado. Los modos de fábrica conservan el volumen y ecualizador actuales.','Apply a group of preferences without changing music, history or cumulative time. Built-in modes preserve current volume and EQ.')));
 for(const p of allProfiles()){
  const item=el('div','mode-item'),b=button(p.name,async()=>{closeDialog();await applyProfile(p)},selectedProfile()?.id===p.id?'primary':'');
  item.append(b,el('small','',p.description||formatRate(p.settings.playbackRate)+' · '+(p.settings.mix.mode==='crossfade'?L('Mezcla ','Mix ')+p.settings.mix.seconds+' s':p.settings.mix.mode==='normal'?L('Normal','Normal'):L('Sin pausa','Gapless'))));
  if(!p.builtIn){const actions=el('div','actions');actions.append(button(L('Actualizar','Update'),()=>{const d=dialog(L('Actualizar modo','Update mode'));d.append(el('p','',L('¿Reemplazar los ajustes guardados por los actuales?','Replace saved settings with current settings?')),button(L('Confirmar','Confirm'),async()=>{p.settings=captureProfile(S,prefs);S.activeProfileId=p.id;await saveProfiles();await persistState();closeDialog();updateSpeedUI();render()},'primary'),button(L('Cancelar','Cancel'),modeDialog))}),button(L('Eliminar','Delete'),()=>{const d=dialog(L('Eliminar modo','Delete mode'));d.append(el('p','',p.name),button(L('Eliminar','Delete'),async()=>{S.customProfiles=S.customProfiles.filter(x=>x.id!==p.id);if(S.activeProfileId===p.id)S.activeProfileId='custom';await saveProfiles();await persistState();updateSpeedUI();modeDialog()},'primary'),button(L('Cancelar','Cancel'),modeDialog))}));item.append(actions)}
  n.append(item)
 }
 n.append(button(L('Guardar ajustes actuales como modo','Save current settings as mode'),saveCurrentProfile,'primary'));
}
function navigate(view){if(S.view==='visual'&&view!=='visual'&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});$('queuePanel').classList.remove('open');S.view=view;S.group=null;S.page=1;status('');render();window.scrollTo({top:0,behavior:'auto'})}
// Skins: the player dresses up as a device. Switching never touches playback.
let skinMini=null,skinStage=null,skinSig=null,skinSigAt=0;
const skinState=()=>{const t=byId(S.current);return {playing:S.playing,pos:S.position,dur:S.duration,title:t?.title,artist:t?(t.artist===unknown.artist?tr(unknown.artist):t.artist):''}};
const skinSignal=()=>{const now=performance.now();if(skinSig&&now-skinSigAt<70)return skinSig;skinSigAt=now;return skinSig=Promise.resolve(rustHost?rustInvoke('rust_visual'):E.mode==='web'?webSignal(E.analyser,E.ctx):null).catch(()=>null)};
const skinMotion=()=>prefs.visualMotion&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
function syncSkin(){const id=devicePref(prefs.device),o={state:skinState,signal:skinSignal,motion:skinMotion,label:L};skinMini||=createDeviceFace($('deviceMini'),{size:'mini',...o});skinStage||=createDeviceFace($('deviceStage'),{size:'stage',...o});skinMini.set(id);skinStage.set(id)}
async function setSkin(id){prefs=preferences({...prefs,device:id});applyAppearance(prefs);syncSkin();syncVisual();status(L('Skin: ','Skin: ')+L(deviceById(id).es,deviceById(id).en)+L(' · cámbiala cuando quieras con ◧',' · change it anytime with ◧'));await db.put('settings',prefs)}
function skinDialog(){const n=dialog('Skins');n.append(el('p','muted',L('Viste el reproductor como un aparato. Cambia con un toque cuando quieras: la música sigue sonando.','Dress the player up as a device. Switch with one tap anytime: the music keeps playing.')));const grid=el('div','skin-picker');
 for(const d of DEVICES){const b=el('button','skin-choice'+(d.id===prefs.device?' active':''));b.type='button';b.setAttribute('aria-pressed',String(d.id===prefs.device));const prev=el('span','skin-preview');prev.dataset.device=d.id;if(d.id==='none')prev.textContent='♫';else prev.innerHTML=deviceSVG(d.id,'mini');b.append(prev,el('strong','',L(d.es,d.en)),el('small','',L(d.esDesc,d.enDesc)));b.onclick=async()=>{await setSkin(d.id);closeDialog()};grid.append(b)}
 n.append(grid,el('p','muted',L('También en Configuración → Temas visuales y animaciones → Skins. Cada skin trae su propia paleta de colores y se adapta a las vistas Sencilla, Completa y Avanzada.','Also in Settings → Visual themes and animations → Skins. Each skin brings its own colour palette and adapts to the Simple, Full and Advanced views.')))}
function applyPreferences(){setLanguage(prefs.language);applyAppearance(prefs);syncUiMode();translateStatic();buildProBar();updateSession();updateTransport();updateMixUI();syncWake(true);syncVisual();syncSkin()}
async function applySettings(draft){
 if(!available()||!idlePlayback())throw new Error(L('Espera a que termine la carga.','Wait for loading to complete.'));const next=preferences({...prefs,...draft.preferences});
 if(next.recordHistory!==prefs.recordHistory){
   if(rustHost)await rustInvoke('rust_history_enabled',{enabled:next.recordHistory});
   else{await H.flush();H.setEnabled(next.recordHistory)}
 }
 const oldShuffle=S.shuffle;
 if(draft.playbackRate!=null)S.playbackRate=playbackSpeed(draft.playbackRate);if(draft.preservePitch!=null)S.preservePitch=!!draft.preservePitch;if(Array.isArray(draft.eq))S.eq=eqGains(draft.eq);
 prefs=next;S.volume=draft.volume;S.sort=draft.sort||'title';$('sort').value=S.sort;S.repeat=draft.repeat;S.shuffle=draft.shuffle;S.mix=mixSettings(draft.mix);scheduleLoudness();
 if(S.shuffle&&!oldShuffle&&S.current){S.queue=[S.current,...shuffle(S.queue.filter(x=>x!==S.current))];S.cursor=0}
 if(!rustHost){E.setMix(S.mix);E.invalidatePrepared()}
 try{await db.put('settings',prefs);await persistState();
 await applyRate();await setVolume();if(!rustHost&&E.mode!=='native')await E.setCrossfeed(CROSSFEED[prefs.crossfeed]||0);if(rustHost||E.mode!=='native'){if(Array.isArray(draft.eq)||S.eq.some(Boolean))await setEQ()}}finally{applyPreferences();render();await now();refreshPrepare()}
 status(L('Configuración guardada.','Settings saved.'));
}
function confirmResetSettings(){
 const n=dialog(L('Restablecer configuración','Reset settings'));n.append(el('p','',L('Se restablecen los ajustes de apariencia y escucha. No se borran música, listas, historial ni tiempo acumulado.','Appearance and playback preferences will reset. Music, playlists, history and the exercise timer are not deleted.')),button(L('Restablecer','Reset'),async()=>{closeDialog();S.eq=Array(7).fill(0);await applySettings({preferences:DEFAULT_PREFERENCES,volume:.8,sort:'title',repeat:'off',shuffle:false,mix:mixSettings(),playbackRate:1,preservePitch:true,eq:Array(7).fill(0)});if(rustHost||E.mode!=='native')await setEQ()},'primary'),button(L('Cancelar','Cancel'),closeDialog))
}
function clearHistoryDialog(done){
 const n=dialog(L('Borrar historial','Clear history'));n.append(el('p','',L('Se eliminarán todos los registros de escucha de este dispositivo. La música, las listas y el contador de ejercicio no se modifican.','All listening records on this device will be deleted. Music, playlists and the exercise timer are unaffected.')),button(L('Borrar definitivamente','Delete permanently'),async()=>{if(rustHost)await db.clearHistory();else await H.clear(db.clearHistory);S.historyWarning=false;closeDialog();done()},'primary'),button(L('Cancelar','Cancel'),closeDialog))
}
async function historyPage(args){if(!rustHost)await H.flush();return db.historyPage(args)}
function renderSpecial(host){
 $('viewTitle').textContent=sectionTitle(S.view);$('viewCount').textContent='';$('viewEyebrow').hidden=true;$('libraryActions').hidden=true;
 if(S.view==='visual'){showVisual(host);return}
 const ctx={skins:{list:DEVICES,current:()=>prefs.device,set:setSkin,svg:deviceSVG},wakeLabel,loudness:loudnessProgress,formatSupport:()=>rustHost?rustInvoke('rust_format_support'):Promise.resolve(null),preferences:prefs,state:S,apply:safe(applySettings),reset:confirmResetSettings,eq:eqDialog,backup:backupDialog,modeDialog,profiles:allProfiles(),activeProfile:selectedProfile(),welcome,applyProfile:safe(applyProfile),navigate,page:historyPage,confirmClear:clearHistoryDialog,error:fail,
 engine:rustHost?'Rust · Symphonia · CPAL':E.mode==='native'?'Capacitor · '+platform:'WebAudio · WASM',edition:rustHost?'Tauri · '+L('Escritorio','Desktop'):platform==='web'?'Web/PWA':'Capacitor · '+platform};
 host.append(({history:historyView,settings:settingsView,manual:manualView,about:aboutView}[S.view])(ctx));
}
function render(){renderSeq++;if(visualView){visualView.renderer.stop();visualView=null}syncVisual();const host=$('content');observer?.disconnect();artworkQueue.length=0;host.replaceChildren();document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('selected',b.dataset.view===S.view));const special=specialViews.includes(S.view);document.body.classList.toggle('special-view',special);$('libraryActions').hidden=special;$('viewEyebrow').hidden=special;if(special){renderSpecial(host);return}$('viewEyebrow').textContent=tr('MI BIBLIOTECA');$('viewTitle').textContent=S.group?(S.view==='playlists'?S.playlists.find(p=>p.id===S.group)?.name||tr('Lista'):(S.view==='folders'?String(S.group).split('/').pop():groups(S.tracks,S.view).find(g=>g.key===S.group)?.title)||tr(title[S.view])):tr(title[S.view]);$('back').hidden=!S.group;$('newPlaylist').hidden=S.view!=='playlists'||!!S.group;const ts=visibleTracks();$('viewCount').textContent=countLabel(ts.length,'tracks')+(S.view==='folders'&&totalDuration(ts)?' · '+totalDuration(ts):'');
 if(S.view==='playlists'&&!S.group){$('viewCount').textContent=countLabel(S.playlists.length,'playlists');if(!S.playlists.length){let n=empty(tr('Crea tu primera lista'));n.append(button(tr('Nueva lista'),()=>newPlaylist()));host.append(n);return}const grid=el('div','cards');for(const p of S.playlists){const card=button('',()=>{S.group=p.id;S.page=1;render()},'group-card');card.append(art(byId(p.tracks[0])),el('strong','',p.name),el('small','',countLabel(p.tracks.filter(byId).length,'tracks')));grid.append(card)}host.append(grid);return}
 if(S.view==='folders'&&!S.group){renderFolders(host);return}
 if(['albums','artists'].includes(S.view)&&!S.group){const gs=groups(filterTracks(S.tracks,S.q),S.view);$('viewCount').textContent=(NOUNS[S.view]?countLabel(gs.length,S.view):gs.length+' '+tr(title[S.view]).toLowerCase());if(!gs.length){host.append(empty(tr('No hay resultados')));return}const grid=el('div','cards');for(const g of gs.slice(0,S.page*80)){const b=button('',()=>{S.group=g.key;S.page=1;render()},'group-card');b.append(art(g.tracks.find(t=>t.cover)||g.tracks[0]),el('strong','',g.title),el('small','',(g.subtitle?g.subtitle+' · ':'')+countLabel(g.tracks.length,'tracks')));grid.append(b)}host.append(grid);if(gs.length>S.page*80)host.append(button(tr('Ver más'),()=>{S.page++;render()}));return}
 if(S.view==='playlists'&&S.group){const p=S.playlists.find(x=>x.id===S.group);if(!p){S.group=null;render();return}const tools=el('div','actions');const go=button(tr('Reproducir lista'),()=>{if(ts.length)return playTrack(ts[0].id,ts.map(t=>t.id))},'primary');go.disabled=!ts.length;tools.append(go,button(tr('Renombrar'),()=>renamePlaylist(p)),button(tr('Eliminar lista'),()=>removePlaylist(p)),button(L('Añadir canciones','Add tracks'),()=>addToPlaylistDialog(p)));host.append(tools);if(!ts.length){host.append(el('p','muted',S.q?tr('Sin coincidencias'):L('Lista vacía. Añade canciones con el botón anterior.','Empty playlist. Add tracks with the button above.')));return}}
 if(S.view==='folders'&&S.group){host.append(folderPath(S.group));const f=folderFind(S.tracks,S.group);const tools=el('div','actions folder-actions');const a=button(L('▶ En orden','▶ In order'),()=>playFolder(ts,false),'primary'),b=button(L('⇄ Aleatorio','⇄ Shuffle'),()=>playFolder(ts,true));a.disabled=b.disabled=!ts.length;tools.append(a,b);host.append(tools);if(f?.subfolders){const subs=folderLevels(S.tracks,folderBase(S.tracks))[f.depth]?.filter(x=>x.key.startsWith(f.key+'/'))||[];const chips=el('div','folder-subs');chips.append(el('small','muted',L('Subcarpetas:','Subfolders:')));for(const s of subs)chips.append(button(s.name+' · '+s.tracks.length,()=>{S.group=s.key;S.folderLevel=s.depth;S.page=1;render()},'chip'));host.append(chips)}}
 if(!ts.length){host.append(empty(S.q?tr('Sin coincidencias'):tr('No hay canciones')));return}
 let list=el('div','track-list');for(const t of ts.slice(0,S.page*100)){let row=el('div','trackrow'+(S.current===t.id?' current':''));row.dataset.trackId=t.id;const info=button('',()=>playTrack(t.id,ts.map(x=>x.id)),'track-title');info.append(el('strong','track-name',t.title),el('small','',t.artist===unknown.artist||!t.artist?tr(unknown.artist):t.artist));if(t.file)info.append(el('small','file-name'+(fileLabel(t)?'':' same'),t.file));const fav=button(t.favorite?'♥':'♡',()=>toggleFav(t.id),t.favorite?'active':'',tr('Favorito ')+t.title);fav.setAttribute('aria-pressed',String(Boolean(t.favorite)));row.append(art(t),info,el('div','album-text',t.album===unknown.album||!t.album?tr(unknown.album):t.album),el('span','time',formatTime(t.duration||0)),fav,button('⋯',()=>trackMenu(t),'',tr('Opciones de ')+t.title));list.append(row)}host.append(list);if(ts.length>S.page*100)host.append(button(tr('Ver más'),()=>{S.page++;render()}))}
function renderQueue(){let host=$('queueList');host.replaceChildren();if(!S.queue.length){host.append(el('p','muted',tr('Cola vacía')));return}S.queue.forEach((id,i)=>{const t=byId(id);if(!t)return;let n=el('div','queue-item');n.append(el('small','',String(i+1)),button(t.title,()=>playIndex(i,true),'queue-title'+(i===S.cursor?' current':'')),button('×',()=>removeQueue(i),'',tr('Quitar de la cola')));host.append(n)})}
let mixDetail=null;
const mixText=()=>S.mix.mode==='crossfade'?L('Mezcla ','Mix ')+S.mix.seconds+' s':tr(mixLabel(S.mix));
// One-tap transitions (also in Visualization and the Advanced bar); the dialog keeps fine control.
const QUICK_MIX=[['normal',0],['gapless',0],['crossfade',3],['crossfade',5],['crossfade',8],['crossfade',12]];
async function setMix(mode,seconds){S.mix=mixSettings({...S.mix,mode,...(seconds?{seconds}:{})});if(rustHost)await rustOptions();else E.setMix(S.mix);if(!rustHost&&mode==='crossfade'&&E.mode==='web'&&S.playing)try{await E.graph()}catch{}updateMixUI();save();refreshPrepare();status(tr('Transición: ')+mixText()+(!rustHost&&E.mode==='native'&&mode!=='normal'?L('. Se aplica desde la próxima canción.','. Applies from the next track.'):''))}
function quickMix(){const box=el('div','picker-chips quick-mix');box.setAttribute('role','radiogroup');box.setAttribute('aria-label',L('Transición entre canciones','Transition between tracks'));
 for(const [m,s] of QUICK_MIX){const b=button(m==='normal'?L('Normal','Normal'):m==='gapless'?L('Sin pausa','Gapless'):L('Mezcla ','Mix ')+s+' s',safe(()=>setMix(m,s)),'chip');b.dataset.mix=m+':'+s;b.setAttribute('role','radio');box.append(b)}
 const more=button('',mixDialog,'chip more-mix');more.dataset.more='1';box.append(more);syncQuickMix(box);return box}
function syncQuickMix(root=document){let any=false;root.querySelectorAll('.quick-mix [data-mix],[data-mix]').forEach(b=>{const [m,s]=b.dataset.mix.split(':');const on=S.mix.mode===m&&(m!=='crossfade'||S.mix.seconds===Number(s));any||=on;b.classList.toggle('selected',on);b.setAttribute('aria-checked',String(on))});
 root.querySelectorAll('[data-more]').forEach(b=>{b.textContent=any?L('Ajustar…','Adjust…'):'⚙ '+mixText();b.classList.toggle('selected',!any)})}
const QUICK_RATES=[.9,1,1.1,1.25,1.5];
function buildProBar(){const bar=$('proBar');if(!bar)return;bar.replaceChildren();
 const row=(label,content)=>{const r=el('div','picker-row');r.append(el('span','picker-label',label),content);bar.append(r)};
 row(L('Transición','Transition'),quickMix());
 const rates=el('div','picker-chips quick-rate');for(const r of QUICK_RATES){const b=button(String(r).replace('.',',')+'×',safe(()=>changeRate(r)),'chip');b.dataset.rate=r;rates.append(b)}rates.append(button(L('BPM…','BPM…'),speedDialog,'chip'));row(L('Velocidad','Speed'),rates);
 const tools=el('div','picker-chips');tools.append(button(L('Ecualizador','Equalizer'),eqDialog,'chip'),button(L('Modos de escucha','Listening modes'),modeDialog,'chip'),button(L('Cola','Queue'),()=>$('queuePanel').classList.toggle('open'),'chip'));row(L('Herramientas','Tools'),tools);syncProBar()}
function syncProBar(){syncQuickMix();document.querySelectorAll('.quick-rate [data-rate]').forEach(b=>b.classList.toggle('selected',Math.abs(Number(b.dataset.rate)-S.playbackRate)<.001))}
function updateMixUI(detail=mixDetail){
  syncQuickMix();mixDetail=detail;$('mixOpen').textContent=detail?tr('♫ Mezclando'):('♫ '+mixText());
  $('mixOpen').classList.toggle('active',S.mix.mode!=='normal'||S.mix.trimSilence);
  $('mixInfo').hidden=!detail;
  if(detail)$('mixInfo').textContent=detail.from.title+' → '+detail.to.title;
}
function refreshPrepare(){
  if(rustHost){syncRustQueue().catch(fail);return}
  if(S.loading||E.mode!=='web'||!S.current||S.mix.mode==='normal')return;
  const i=nextIndex(S.queue,S.cursor,1,S.repeat);
  if(i>=0){const next=byId(S.queue[i]);if(next)E.prepareNext(next,i).catch(fail)}
  else E.invalidatePrepared();
}
function onMixedTrack(track,token){
  let i=Number.isInteger(token)&&S.queue[token]===track.id?token:S.queue.indexOf(track.id);
  if(i<0){i=S.queue.length;S.queue.push(track.id)}
  S.cursor=i;S.current=track.id;S.position=E.audio.currentTime||0;S.duration=E.audio.duration||track.duration||0;
  updateTime();now().catch(fail);save();refreshPrepare();
}
function setRepeat(mode){if(!idlePlayback()||!['off','all','one'].includes(mode))return;S.repeat=mode;E.invalidatePrepared();updateTransport();save();refreshPrepare()}
function setShuffle(on){if(!idlePlayback())return;on=!!on;if(on===S.shuffle)return;S.shuffle=on;if(S.shuffle&&S.current){S.queue=[S.current,...shuffle(S.queue.filter(x=>x!==S.current))];S.cursor=0}E.invalidatePrepared();updateTransport();renderQueue();save();refreshPrepare()}
function orderText(){return (S.shuffle?L('⇄ Aleatorio','⇄ Shuffle'):L('→ En orden','→ In order'))+' · '+({off:L('Sin repetir','No repeat'),all:L('↻ Repetir todo','↻ Repeat all'),one:L('↻1 Repetir una','↻1 Repeat one')}[S.repeat]||'')}
function orderDialog(){const n=dialog(L('Orden de escucha','Playback order'));const draw=()=>{n.replaceChildren();n.append(el('p','',L('Elige cómo avanza la música. El estado se ve siempre bajo la canción, en la cola y en Visualización.','Choose how music advances. The state is always shown under the track, in the queue and in Visualization.')));const g1=el('div','segmented');g1.setAttribute('role','group');g1.setAttribute('aria-label',L('Orden','Order'));for(const [v,label] of [[false,L('→ En orden','→ In order')],[true,L('⇄ Aleatorio','⇄ Shuffle')]]){const b=button(label,()=>{setShuffle(v);draw()},S.shuffle===v?'selected':'');b.setAttribute('aria-pressed',String(S.shuffle===v));g1.append(b)}const g2=el('div','segmented');g2.setAttribute('role','group');g2.setAttribute('aria-label',L('Repetición','Repeat'));for(const [v,label] of [['off',L('Sin repetir','No repeat')],['all',L('↻ Todo','↻ All')],['one',L('↻1 Una','↻1 One')]]){const b=button(label,()=>{setRepeat(v);draw()},S.repeat===v?'selected':'');b.setAttribute('aria-pressed',String(S.repeat===v));g2.append(b)}n.append(el('h3','',L('Orden','Order')),g1,el('h3','',L('Repetición','Repeat')),g2,button(L('Listo','Done'),closeDialog,'primary'))};draw()}
function updateTransport(){syncWake();skinMini?.refresh();skinStage?.refresh();updateSpeedUI();const b=$('play');b.textContent=S.loading?'■':S.playing?'Ⅱ':'▶';b.setAttribute('aria-label',S.loading?(rustHost||!loadController?L('Preparando audio','Preparing audio'):L('Cancelar carga','Cancel load')):S.playing?tr('Pausar'):tr('Reproducir'));b.title=S.loading?(rustHost||!loadController?L('Preparando audio','Preparing audio'):L('Cancelar carga','Cancel load')):'';$('shuffle').classList.toggle('active',S.shuffle);$('repeat').classList.toggle('active',S.repeat!=='off');$('repeat').textContent=S.repeat==='one'?'↻1':'↻';$('repeat').title=tr('Repetición: ')+({off:L('Desactivada','Off'),all:L('Toda la cola','Entire queue'),one:L('Una canción','One track')}[S.repeat]||S.repeat);const ot=orderText();for(const id of ['orderState','queueOrder','visualOrder']){const e=$(id);if(e){e.textContent=ot;e.classList.toggle('on',S.shuffle||S.repeat!=='off');if(e.tagName==='BUTTON')e.setAttribute('aria-label',L('Orden de escucha: ','Playback order: ')+ot)}}$('volume').value=S.volume;$('mute').textContent=S.volume?'◖))':'◖×';if('mediaSession'in navigator){navigator.mediaSession.playbackState=S.playing?'playing':'paused'}mediaSync()}
let liveTick=0;
function markHeard(){if(!S.current||!S.playing)return;const need=Math.min(30,(S.duration||0)/2||30);if(S.position>=need){if(!(S.heard instanceof Set))S.heard=new Set();if(!S.heard.has(S.current)){S.heard.add(S.current);syncVisualTrack()}}}
// Información de la cola para Visualización: carpeta, posición y canciones escuchadas.
function queueInfo(){const t=byId(S.current);if(!t)return null;const base=folderBase(S.tracks),heard=S.heard instanceof Set?S.heard.size:0,src=S.source?.kind==='folders'?S.source:null;
 return {folder:folderLabel(t,base)||'—',from:src?(src.names.length===1?src.names[0]:countLabel(src.names.length,'folders')+': '+src.names.slice(0,3).join(', ')+(src.names.length>3?'…':'')):'',position:S.cursor>=0?S.cursor+1:1,total:S.queue.length||1,heard}}
function updateTime(){markHeard();if(visualView&&prefs.uiMode==='advanced'&&Date.now()-liveTick>900){liveTick=Date.now();visualView.sync()}$('elapsed').textContent=formatTime(S.position);$('duration').textContent=formatTime(S.duration);if(document.activeElement!==$('seek'))$('seek').value=S.duration?S.position/S.duration*1000:0;if('mediaSession'in navigator&&S.duration>0){try{navigator.mediaSession.setPositionState({duration:S.duration,position:Math.min(S.position,S.duration),playbackRate:S.playbackRate})}catch{}}mediaSync()}
async function now(){
 const t=byId(S.current);
 if(S.bpmTrack!==(t?.id??null)){const rev=++bpmRevision;S.bpmTrack=t?.id??null;S.bpm=null;if(t)deadline(db.get('settings','bpm:'+t.id),6000,'BPM no disponible').then(r=>{if(rev===bpmRevision&&S.current===t.id&&S.bpmTrack===t.id){S.bpm=bpmValue(r?.bpm);updateSpeedUI()}}).catch(()=>{})}
 $('nowTitle').textContent=t?.title||tr('Nada en reproducción');$('nowArtist').textContent=t?.artist===unknown.artist?tr(unknown.artist):(t?.artist||tr('Importa canciones para empezar'));
 $('miniTitle').textContent=t?.title||tr('Sin canción');$('miniArtist').textContent=t?.artist===unknown.artist?tr(unknown.artist):(t?.artist||'Maxound');$('favNow').textContent=t?.favorite?'♥':'♡';$('favNow').classList.toggle('active',!!t?.favorite);
 for(const n of [$('nowArt'),$('miniArt')])paintArt(n,t).catch(console.warn);
 if('mediaSession'in navigator){try{navigator.mediaSession.metadata=t&&window.MediaMetadata?new MediaMetadata({title:t.title,artist:t.artist||'',album:t.album||''}):null}catch{}}
 updateTime();updateTransport();syncVisualTrack();renderQueue();document.querySelectorAll('.trackrow').forEach(row=>row.classList.toggle('current',row.dataset.trackId===S.current))
}
async function playTrack(id,ids){if(!available()||!idlePlayback())return;S.source=null;S.heard=new Set();S.queue=ids?.length?[...ids]:[id];if(S.shuffle)S.queue=[id,...shuffle(S.queue.filter(x=>x!==id))];await playIndex(S.queue.indexOf(id),true)}
async function playIndex(index,autoplay=false){if(sleep?.kind==='track'&&S.queue[index])sleep.trackId=S.queue[index];return playIndexNow(index,autoplay)}
async function playIndexNow(index,autoplay=false){
 if(!ready||!idlePlayback())return;const id=S.queue[index],t=byId(id);if(!t)return;
 const controller=new AbortController();loadController=controller;S.loading=true;S.playing=false;updateTransport();
 try{
  S.cursor=index;S.current=id;S.position=0;S.duration=t.duration||0;await now();
  if(rustHost){await rustLoad(index,autoplay);await now()}
  else{
   await deadline(E.load(t),35000,L('Carga demasiado larga. Intenta nuevamente.','Loading took too long. Try again.'),{signal:controller.signal});
   if(autoplay){await deadline(E.play(),30000,L('La reproducción no respondió.','Playback did not respond.'),{signal:controller.signal});if(E.mode==='web'&&(S.eq.some(Boolean)||E.crossfeed>0))await E.setEQ(S.eq)}
  }
  save()
 }catch(e){
  S.playing=false;if(!rustHost)await E.stop().catch(()=>{});else{rustQueue=[];await rustInvoke('rust_stop').catch(()=>{})}
  await now();save();if(e?.name==='AbortError')status(L('Carga cancelada. Puedes elegir otra canción.','Load cancelled. Choose another track.'));else throw e
 }finally{if(loadController===controller){loadController=null;S.loading=false;updateTransport();refreshPrepare()}}
}
async function toggle(){
 if(!available())return;
 if(S.loading){if(!rustHost&&loadController){loadController.abort();status(L('Cancelando carga…','Cancelling load…'))}else status(L('El motor está preparando el audio.','The engine is preparing audio.'));return}
 if(!S.current){if(S.queue.length){await playIndex(0,true);return}const ts=visibleTracks(),id=ts[0]?.id||S.tracks[0]?.id;if(id)await playTrack(id,ts.some(t=>t.id===id)?ts.map(t=>t.id):[id]);return}
 if(rustHost){if(S.playing)await transportPause();else await transportPlay();return}
 if(S.playing)await E.pause();else{if(E.mode==='web'&&(!E.audio.src||E.audio.error)){await playIndex(Math.max(0,S.cursor),true)}else {await E.play();if(E.mode==='web'&&(S.eq.some(Boolean)||E.crossfeed>0))await E.setEQ(S.eq)}}
}
async function advance(direction,automatic=false){if(!available()||!idlePlayback())return;if(direction<0&&S.position>3){await transportSeek(0);return}let i=nextIndex(S.queue,S.cursor,direction,automatic?S.repeat:S.repeat==='one'?'off':S.repeat);if(i<0){await transportPause();return}await playIndex(i,true)}
async function removeQueue(i){if(!idlePlayback())return;if(i===S.cursor){S.queue.splice(i,1);if(S.queue.length)await playIndex(Math.min(i,S.queue.length-1),S.playing);else await clearQueue()}else{S.queue.splice(i,1);if(i<S.cursor)S.cursor--;E.invalidatePrepared();renderQueue();save();refreshPrepare()}}
async function clearQueue(){if(!idlePlayback())return;if(rustHost){rustRevision++;await rustInvoke('rust_stop');rustQueue=[];rustAudible=false;updateMixUI(null)}else await E.stop().catch(fail);sessionPlayback(false);S.queue=[];S.cursor=-1;S.current=null;S.playing=false;S.position=0;S.duration=0;await now();save()}
async function toggleFav(id){const t=byId(id);if(!t)return;t.favorite=!t.favorite;await db.put('tracks',t);render();await now()}
function dialog(name){$('dialogError').hidden=true;$('dialogError').textContent='';$('dialogTitle').textContent=name;const n=el('div','dialog-body');$('dialogContent').replaceChildren(n);if(!$('dialog').open)$('dialog').showModal();$('dialogContent').scrollTop=0;return n}
function closeDialog(){if($('dialog').open)$('dialog').close()}
$('dialog').querySelector('[value=cancel]').onclick=closeDialog;
document.addEventListener('fullscreenchange',()=>{const b=$('visualFullscreen');if(b)b.textContent=document.fullscreenElement?L('Salir de pantalla completa','Exit fullscreen'):L('Pantalla completa','Fullscreen')});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('dialog').open)$('queuePanel').classList.remove('open')});
function promptName(name,value,onSave){let n=dialog(name),input=el('input');input.value=value;input.placeholder=tr('Nombre');input.setAttribute('aria-label',tr('Nombre'));input.maxLength=100;let saveBtn=button(tr('Guardar'),async()=>{let v=input.value.trim();if(!v){input.focus();throw new Error(L('Ingresa un nombre.','Enter a name.'))}await onSave(v);closeDialog();render()},'primary');n.append(input,saveBtn);input.focus();input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();saveBtn.click()}}}
function newPlaylist(track=null){if(!available())return;promptName(tr('Nueva lista'),'',async name=>{let p={id:crypto.randomUUID(),name,tracks:track?[track.id]:[]};await db.put('playlists',p);S.playlists.push(p)})}
function addToPlaylistDialog(p){const n=dialog(L('Añadir canciones','Add tracks'));const search=el('input');search.type='search';search.placeholder=L('Buscar canciones','Search tracks');search.setAttribute('aria-label',search.placeholder);const results=el('div','playlist-add-results'),note=el('p','playlist-add-note');note.setAttribute('aria-live','polite');let page=1,added=0,chain=Promise.resolve();
 // Taps are queued in order (a fast series of taps is never lost) and each track disappears from the list at once.
 function add(t,b){b.disabled=true;b.hidden=true;chain=chain.then(async()=>{if(p.tracks.includes(t.id))return;const next={...p,tracks:[...p.tracks,t.id]};await db.put('playlists',next);p.tracks=next.tracks;added++;note.textContent=L('Añadidas: ','Added: ')+countLabel(added,'tracks');render()}).catch(e=>{b.hidden=false;b.disabled=false;fail(e)})}
 function draw(){results.replaceChildren();const list=filterTracks(S.tracks,search.value).filter(t=>!p.tracks.includes(t.id));for(const t of list.slice(0,page*50)){const b=button('',()=>add(t,b));b.append(el('strong','',t.title),el('small','',t.artist||tr(unknown.artist)));results.append(b)}if(!list.length)results.append(el('p','',L('No hay más canciones disponibles.','No more tracks available.')));if(list.length>page*50)results.append(button(tr('Ver más'),()=>{page++;draw()}))}
 search.oninput=()=>{page=1;draw()};n.append(search,note,results,button(L('Terminar','Done'),closeDialog,'primary'));draw()}
function renamePlaylist(p){if(!p)return;promptName(tr('Renombrar lista'),p.name,async name=>{p.name=name;await db.put('playlists',p)})}
function removePlaylist(p){if(!p)return;let n=dialog(tr('Eliminar lista'));n.append(el('p','',tr('Se elimina la lista, no las canciones.')),button(tr('Eliminar'),async()=>{await db.remove('playlists',p.id);S.playlists=S.playlists.filter(x=>x!==p);S.group=null;closeDialog();render()}))}
function trackMenu(t){let n=dialog(t.title);n.append(button(tr('Reproducir ahora'),async()=>{closeDialog();await playTrack(t.id,[t.id])}),button(tr('Añadir a la cola'),()=>{if(!idlePlayback())return;S.queue.push(t.id);E.invalidatePrepared();renderQueue();save();refreshPrepare();closeDialog()}),button(tr('Agregar a una lista'),()=>{let n=dialog(tr('Agregar a lista'));if(!S.playlists.length)n.append(button(tr('Crear lista'),()=>newPlaylist(t)));for(const p of S.playlists)n.append(button(p.name,async()=>{if(!p.tracks.includes(t.id)){p.tracks.push(t.id);await db.put('playlists',p)}closeDialog();render()}))}),button(tr('Editar metadatos'),()=>editTrack(t)));if(S.view==='playlists'&&S.group){let p=S.playlists.find(x=>x.id===S.group);if(p)n.append(button(tr('Quitar de esta lista'),async()=>{p.tracks=p.tracks.filter(id=>id!==t.id);await db.put('playlists',p);closeDialog();render()}))}n.append(button(tr('Quitar de la biblioteca'),()=>{let n=dialog(tr('Quitar canción'));n.append(el('p','',tr('Solo se retira de Maxound. No se elimina el archivo original del teléfono o computador.')),button(tr('Confirmar'),async()=>{if(!idlePlayback())return;if(S.current===t.id)await clearQueue();await db.deleteTrack(t.id);S.tracks=S.tracks.filter(x=>x.id!==t.id);S.queue=reconcileQueue(S.queue,S.tracks.map(x=>x.id));S.cursor=S.queue.indexOf(S.current);for(const p of S.playlists){p.tracks=p.tracks.filter(id=>id!==t.id);await db.put('playlists',p)}closeDialog();render();renderQueue();save();refreshPrepare()}))}))}
function editTrack(t){let n=dialog(tr('Editar metadatos'));let fields={};for(const [key,label] of Object.entries({title:tr('Título'),artist:tr('Artista'),album:tr('Álbum'),albumArtist:tr('Artista del álbum'),folder:tr('Carpeta'),track:tr('Pista'),disc:tr('Disco'),genre:tr('Género'),year:tr('Año')})){const i=el('input');i.value=t[key]||'';i.setAttribute('aria-label',label);n.append(el('label','',label),i);fields[key]=i}n.append(button(tr('Guardar'),async()=>{for(const [k,i] of Object.entries(fields))t[k]=['track','disc'].includes(k)?Number.parseInt(i.value)||0:i.value.trim();t.title||=tr('Sin título');t.edited=true;await db.put('tracks',t);closeDialog();render();await now()},'primary'))}
async function openImport(){if(!available()||job)return;if(rustHost){const n=dialog(tr('Importar música'));n.append(el('p','',tr('Los archivos permanecen en sus carpetas; Maxound guarda solo el catálogo local.')),button(tr('Elegir archivos'),async()=>{closeDialog();await importRust(false)},'primary'),button(tr('Elegir carpeta'),async()=>{closeDialog();await importRust(true)}));return}if(platform==='ios'&&native){await importNative();return}const n=dialog(tr('Importar música'));n.append(el('p','',tr('Selecciona archivos de audio o una carpeta local. Maxound guardará una copia para reproducción offline.')),button(tr('Elegir archivos'),()=>{closeDialog();$('fileInput').removeAttribute('webkitdirectory');$('fileInput').click()},'primary'),button(tr('Elegir carpeta'),()=>{closeDialog();$('fileInput').setAttribute('webkitdirectory','');$('fileInput').click()}));if(canScan)n.append(button(tr('Escanear música del teléfono'),async()=>{closeDialog();await startScan()}))}
async function importFiles(files){
 if(!available()){ $('fileInput').value='';return }if(job){$('fileInput').value='';status(tr('Ya hay una operación en curso.'));return}
 job=1;const controller=new AbortController();importController=controller;$('cancelImport').hidden=false;$('cancelImport').disabled=false;let added=0,skipped=0,errors=0,firstError='';
 try{const known=new Set(S.tracks.map(t=>t.id));let n=0;for(const f of files){if(controller.signal.aborted)break;n++;status(tr('Importando ')+n+tr(' de ')+files.length+' · '+f.name);if(!isAudioCandidate(f)){skipped++;continue}
 try{const id=await deadline(fingerprint(f),15000,'No se pudo leer el archivo.',{signal:controller.signal});if(known.has(id)){skipped++;continue}
 const {tags,image}=await deadline(fileMetadata(f),15000,'No se pudo leer la etiqueta',{signal:controller.signal});
 const probe=await probeAudioFile(f,{signal:controller.signal});if(probe.supported===false)throw Error(L('Códec no compatible: ','Codec unsupported: ')+f.name);
 if(controller.signal.aborted)break;const track={id,source:'web',...tags,artist:tags.artist||unknown.artist,album:tags.album||unknown.album,duration:probe.duration,added:Date.now(),cover:!!image,size:f.size,favorite:false};{const rg=fromReplayGain(tags);delete track.rgTrackGain;delete track.rgTrackPeak;if(rg)track.loudness=rg}await db.saveTrack(track,f,image);S.tracks.push(track);known.add(id);added++;if(added%10===0)render()
 }catch(e){if(controller.signal.aborted)break;errors++;firstError||=e.message||String(e);console.error(e)}}
 render();status((controller.signal.aborted?L('Importación cancelada. ','Import cancelled. '):'')+tr('Importadas: ')+added+tr(' · Omitidas: ')+skipped+tr(' · Errores: ')+errors+(firstError?' · '+firstError:''))
 }finally{job=0;importController=null;scheduleLoudness();$('cancelImport').hidden=true;$('fileInput').value=''}
}
$('cancelImport').onclick=()=>{if(importController){importController.abort();$('cancelImport').disabled=true;status(L('Cancelando importación; se conservan los archivos ya importados.','Cancelling import; completed files are retained.'))}};
async function syncNative(snapshot,complete){if(!Array.isArray(snapshot))return;setTimeout(()=>{refreshAlbums();scheduleLoudness()},0);const ids=new Set();for(const raw of snapshot){ids.add(raw.id);let old=byId(raw.id);const t={...raw,source:'native',...(old?.loudness&&old.modified===raw.modified&&old.size===raw.size?{loudness:old.loudness}:{}),favorite:old?.favorite||false,added:old?.added||Date.now(),cover:!!old?.cover,noArtwork:old?.modified===raw.modified?!!old?.noArtwork:false};if(old?.edited)for(const key of ['title','artist','album','albumArtist','folder','track','disc','genre','year','edited'])t[key]=old[key];if(raw.coverBase64){try{const a=Uint8Array.from(atob(raw.coverBase64),c=>c.charCodeAt(0));let blob=new Blob([a],{type:raw.coverMime||'image/jpeg'});t.cover=true;delete t.coverBase64;await db.saveTrack(t,null,blob)}catch{await db.put('tracks',t)}}else await db.put('tracks',t);if(old)S.tracks[S.tracks.indexOf(old)]=t;else S.tracks.push(t)}
 if(complete){for(const t of S.tracks.filter(t=>t.source==='native'&&!ids.has(t.id))){if(S.current===t.id)await clearQueue();await db.deleteTrack(t.id);S.tracks=S.tracks.filter(x=>x!==t)}S.queue=reconcileQueue(S.queue,S.tracks.map(t=>t.id));S.cursor=S.queue.indexOf(S.current);for(const p of S.playlists){p.tracks=reconcileQueue(p.tracks,S.tracks.map(t=>t.id));await db.put('playlists',p)}}
 render();renderQueue();save()}
async function startScan(){if(!canScan)return;status(tr('Solicitando permiso para biblioteca musical…'));await native.scan();status(tr('Escaneando música del dispositivo…'))}
async function importNative(){status(tr('Importando desde Archivos…'));const r=await native.importFiles();await syncNative(r.tracks,false);status(tr('Archivos importados: ')+(r.tracks?.length||0)+tr(' · Errores: ')+(r.errors?.length||0))}
function mixDialog(){
  const n=dialog(tr('Transiciones musicales'));
  const draft={...S.mix};
  const mode=el('select');
  for(const [k,v] of [['normal',tr('Normal · sin superposición')],['gapless',tr('Sin pausa · precarga de pista')],['crossfade',tr('Crossfade · escuchar dos pistas')]]){const o=el('option','',v);o.value=k;mode.append(o)}
  mode.value=draft.mode;mode.setAttribute('aria-label',tr('Modo de reproducción'));
  const lab=el('label','',tr('Duración de la mezcla'));lab.htmlFor='mixSeconds';
  const duration=el('input');duration.id='mixSeconds';duration.type='range';duration.min=1;duration.max=20;duration.step=1;duration.value=draft.seconds;duration.setAttribute('aria-label',tr('Segundos de mezcla'));
  const secs=el('strong','',draft.seconds+tr(' segundos'));
  duration.oninput=()=>{draft.seconds=Number(duration.value);secs.textContent=draft.seconds+tr(' segundos')};
  const curve=el('select');for(const [k,v] of [['linear',tr('Fundido lineal')],['smooth',tr('Fundido suave')]]){const o=el('option','',v);o.value=k;curve.append(o)}curve.value=draft.curve;curve.setAttribute('aria-label',tr('Curva de transición'));
  curve.onchange=()=>{draft.curve=curve.value};
  const trimRow=el('label','mix-choice');const trim=el('input');trim.type='checkbox';trim.checked=draft.trimSilence;trimRow.append(trim,document.createTextNode(tr('Omitir silencios al principio y al final')));
  const threshold=el('select');for(const v of [-65,-60,-55,-50,-45,-40]){const o=el('option','',v+' dBFS');o.value=v;threshold.append(o)}threshold.value=String(draft.thresholdDb);threshold.setAttribute('aria-label',tr('Umbral de silencio'));
  const min=el('select');for(const v of [.2,.3,.5,1,2]){const o=el('option','',v+' s');o.value=v;min.append(o)}min.value=String(draft.minSilence);min.setAttribute('aria-label',tr('Duración mínima de silencio'));
  const fadeControls=el('div','dialog-body');fadeControls.append(lab,duration,secs,curve);
  const trimControls=el('div','dialog-body');trimControls.append(el('label','',tr('Umbral de silencio (dBFS)')),threshold,el('label','',tr('Silencio mínimo')),min,el('p','',rustHost?tr('Se analizan como máximo los segundos indicados en «Máximo análisis por extremo» (10 s por defecto) al principio y al final de cada pista, incluso en mezclas largas. No altera el archivo original.'):tr('El análisis es opcional y no altera el archivo original. Pistas de hasta 10 min y 24 MB; en mezclas largas el fundido sigue funcionando sin análisis de silencio.')));
  function reflect(){draft.mode=mode.value;draft.trimSilence=trim.checked;fadeControls.hidden=mode.value!=='crossfade';trimControls.hidden=!trim.checked}
  mode.onchange=reflect;trim.onchange=reflect;threshold.onchange=()=>{draft.thresholdDb=Number(threshold.value)};min.onchange=()=>{draft.minSilence=Number(min.value)};
  n.append(el('label','',tr('Modo de reproducción')),mode,fadeControls,trimRow,trimControls);
  if(!rustHost&&platform!=='web')n.append(el('p','',tr('La mezcla usa el motor WebAudio. En pantalla bloqueada o con la aplicación suspendida puede depender del sistema operativo; el modo Normal conserva el motor nativo.')));
  n.append(button(tr('Aplicar'),async()=>{S.mix=mixSettings(draft);if(rustHost)await rustOptions();else E.setMix(S.mix);if(!rustHost&&S.mix.mode==='crossfade'&&E.mode==='web'&&S.playing)try{await E.graph()}catch{}updateMixUI();save();refreshPrepare();closeDialog();status(tr('Transición: ')+mixText()+(rustHost?tr('. Motor Rust; el recorte de bordes se aplica al cargar pistas.'):tr('. Se aplica a partir de la próxima pista; si el motor nativo estaba activo, vuelve a seleccionar la pista para activar la mezcla.')))},'primary'));
  reflect();
}
function eqDialog(){const n=dialog(L('Ecualizador y audífonos','Equalizer and headphones')),off=!rustHost&&E.mode==='native';
 n.append(el('p','',off?tr('La reproducción nativa no dispone de este ecualizador.'):L('Ecualizador gráfico de 7, 10 o 18 bandas. Al subir bandas, Maxound baja el volumen general lo justo para que nunca sature.','Graphic equalizer with 7, 10 or 18 bands. When you boost bands, Maxound lowers the overall level just enough so it never clips.')));
 const head=el('div','eq-head'),count=el('select'),presets=el('select'),grid=el('div','eq-bands');
 count.setAttribute('aria-label',L('Número de bandas','Number of bands'));for(const c of EQ_COUNTS){const o=el('option','',c+L(' bandas',' bands'));o.value=c;count.append(o)}count.value=S.eq.length;
 presets.setAttribute('aria-label',L('Preajustes del ecualizador','Equalizer presets'));presets.append(Object.assign(el('option','',L('Preajuste…','Preset…')),{value:''}));for(const k of Object.keys(EQ_PRESETS)){const o=el('option','',tr(k));o.value=k;presets.append(o)}
 const draw=()=>{grid.replaceChildren();grid.dataset.count=S.eq.length;const fs=EQ_LAYOUTS[S.eq.length].bands;S.eq.forEach((g,i)=>{const r=el('div','band'),slider=el('input'),hz=formatHz(fs[i],prefs.language),gain=el('span','',g+' dB');slider.type='range';slider.min=-12;slider.max=12;slider.step=1;slider.value=g;slider.disabled=off;slider.setAttribute('aria-label',hz);slider.oninput=safe(async()=>{S.eq[i]=Number(slider.value);gain.textContent=S.eq[i]+' dB';presets.value='';await setEQ();save()});r.append(el('span','',hz),slider,gain);grid.append(r)})};
 count.onchange=safe(async()=>{S.eq=resampleEq(S.eq,Number(count.value));draw();await setEQ();save()});
 presets.onchange=safe(async()=>{if(!presets.value)return;S.eq=eqPreset(presets.value,S.eq.length);draw();await setEQ();save()});
 count.disabled=presets.disabled=off;const pair=(text,ctl)=>{const s=el('span','eq-pair');s.append(el('label','',text),ctl);return s};head.append(pair(L('Bandas','Bands'),count),pair(L('Preajuste','Preset'),presets));draw();n.append(head,grid);
 const xf=el('select');xf.setAttribute('aria-label','Crossfeed');for(const [v,label] of [['off',L('Desactivado','Off')],['soft',L('Suave','Soft')],['medium',L('Medio','Medium')],['strong',L('Fuerte','Strong')]]){const o=el('option','',label);o.value=v;xf.append(o)}xf.value=prefs.crossfeed;xf.disabled=off;
 xf.onchange=safe(async()=>{prefs=preferences({...prefs,crossfeed:xf.value});await db.put('settings',prefs);await applyCrossfeed();status(xf.value==='off'?L('Crossfeed desactivado.','Crossfeed off.'):L('Crossfeed activado para audífonos.','Headphone crossfeed on.'))});
 const xrow=el('div','eq-head');xrow.append(pair('Crossfeed',xf));
 n.append(el('h3','eq-subtitle',L('Audífonos','Headphones')),el('p','',L('El crossfeed lleva un poco de cada lado al otro, como pasa con parlantes: el sonido deja de sentirse «dentro de la cabeza» y cansa menos en sesiones largas. Úsalo solo con audífonos.','Crossfeed sends a little of each side to the other, as happens with speakers: the sound stops feeling “inside your head” and is less tiring over long sessions. Use it with headphones only.')),xrow);
}
function backupDialog(){const n=dialog(tr('Biblioteca local'));n.append(button(tr('Transiciones musicales'),mixDialog),button(tr('Ecualizador'),eqDialog),button(tr('Exportar índice y listas (JSON)'),async()=>{const payload={version:1,tracks:S.tracks.map(({id,title,artist,album,albumArtist,folder,track,disc,genre,year,favorite})=>({id,title,artist,album,albumArtist,folder,track,disc,genre,year,favorite})),playlists:S.playlists};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));let link=el('a');link.href=url;link.download='maxound-biblioteca.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}),button(tr('Restaurar índice y listas (JSON)'),()=>{let i=el('input');i.type='file';i.accept='.json,application/json';i.onchange=safe(async()=>{const o=JSON.parse(await i.files[0].text());if(o.version!==1||!Array.isArray(o.tracks)||!Array.isArray(o.playlists))throw new Error(tr('Respaldo inválido'));for(const x of o.tracks){const t=byId(x.id);if(t){for(const k of ['title','artist','album','albumArtist','folder','genre','year'])if(typeof x[k]==='string')t[k]=x[k].slice(0,500);for(const k of ['track','disc'])if(Number.isFinite(x[k]))t[k]=x[k];t.favorite=!!x.favorite;await db.put('tracks',t)}}for(const p of o.playlists){if(typeof p.name!=='string'||!Array.isArray(p.tracks))continue;const q={id:crypto.randomUUID(),name:p.name.slice(0,100),tracks:p.tracks.filter(id=>byId(id))};await db.put('playlists',q);S.playlists.push(q)}closeDialog();render();status(tr('Índice y listas restaurados para archivos ya importados.'))} );i.click()}),el('p','',tr('El JSON no incluye archivos de audio. Para recuperar una biblioteca completa, conserva tus MP3 originales.')));if(navigator.storage?.persist)n.append(button(tr('Solicitar almacenamiento persistente'),async()=>status(await navigator.storage.persist()?tr('Almacenamiento persistente concedido.'):tr('El navegador no concedió almacenamiento persistente.'))))}
for(const b of document.querySelectorAll('#nav button'))b.onclick=()=>navigate(b.dataset.view);
$('search').oninput=()=>{S.q=$('search').value;S.page=1;render()};
$('sort').onchange=()=>{S.sort=$('sort').value;S.page=1;render();save()};
$('back').onclick=()=>{S.group=null;S.page=1;render()};
$('speedOpen').onclick=speedDialog;$('modeOpen').onclick=modeDialog;$('mixOpen').onclick=mixDialog;$('newPlaylist').onclick=()=>newPlaylist();$('importBtn').onclick=safe(openImport);$('scan').hidden=!canScan;$('scan').onclick=safe(startScan);$('fileInput').onchange=safe(e=>importFiles([...e.target.files]));$('eqOpen').onclick=eqDialog;$('backupOpen').onclick=backupDialog;$('mobileSettings').onclick=()=>navigate('settings');$('queueToggle').onclick=()=>{$('queuePanel').classList.toggle('open');};$('closeQueue').onclick=()=>$('queuePanel').classList.remove('open');$('clearQueue').onclick=safe(clearQueue);$('favNow').onclick=safe(()=>toggleFav(S.current));$('play').onclick=safe(toggle);$('next').onclick=safe(()=>advance(1));$('prev').onclick=safe(()=>advance(-1));$('repeat').onclick=()=>setRepeat({off:'all',all:'one',one:'off'}[S.repeat]);$('shuffle').onclick=()=>setShuffle(!S.shuffle);$('orderState').onclick=orderDialog;$('queueOrder').onclick=orderDialog;$('albumShuffle').onclick=safe(async()=>{if(!idlePlayback())return;let q=albumShuffle(visibleTracks());if(q.length){S.queue=q;S.shuffle=false;await playIndex(0,true)}});$('volume').oninput=safe(async()=>{S.volume=Number($('volume').value);await setVolume();updateTransport();save()});$('mute').onclick=safe(async()=>{S.volume=S.volume?0:.8;await setVolume();updateTransport();save()});$('seek').onchange=safe(async()=>{await transportSeek(Number($('seek').value)/1000*S.duration);save()});
if('mediaSession'in navigator)for(const [name,handler] of Object.entries({play:transportPlay,pause:transportPause,previoustrack:()=>advance(-1),nexttrack:()=>advance(1),seekto:e=>transportSeek(e.seekTime),seekbackward:e=>transportSeek(S.position-(e.seekOffset||10)),seekforward:e=>transportSeek(S.position+(e.seekOffset||10))})){try{navigator.mediaSession.setActionHandler(name,safe(handler))}catch{}}
if(native&&canScan){native.addListener('libraryChanged',()=>status(tr('Cambios en la música del teléfono. Pulsa Escanear para actualizar el índice.')));native.addListener('scanProgress',s=>status(tr('Escaneando · ')+(s.count||0)+tr(' archivos')));native.addListener('scanComplete',safe(async()=>{const r=await native.getIndex();await syncNative(r.tracks,true);status(tr('Escaneo completado: ')+countLabel(r.tracks.length,'tracks'))}));native.addListener('scanError',s=>status(s.message||tr('Escaneo fallido')))}
// Volume normalization (web and Android): one fixed gain per track, measured once in
// the background and stored with the track. Desktop measures and applies it in Rust.
const LOUD={running:false,albums:new Map(),timer:0};
const refreshAlbums=()=>{LOUD.albums=albumLevels(S.tracks)};
E.gainFor=t=>rustHost?1:trackGain(t,S.mix,LOUD.albums);
async function loudnessBlob(t){
 if(t.source==='native'){const convert=globalThis.Capacitor?.convertFileSrc;if(!convert||!t.uri||platform==='ios')return null;const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),30000);try{const r=await fetch(convert(t.uri),{signal:ac.signal});return r.ok?await r.blob():null}finally{clearTimeout(timer)}}
 const m=await db.get('media',t.id);return m?.blob||null;
}
function nextUnmeasured(){
 const pending=t=>t&&!('loudness' in t)&&(t.source==='web'||t.source==='native');
 // Upcoming tracks first, so the next song is usually ready when it starts.
 for(let i=Math.max(0,S.cursor+1);i<S.queue.length&&i<S.cursor+6;i++){const t=byId(S.queue[i]);if(pending(t))return t}
 return S.tracks.find(pending);
}
function scheduleLoudness(delay=4000){if(rustHost||LOUD.running)return;clearTimeout(LOUD.timer);LOUD.timer=setTimeout(()=>scanLoudness().catch(e=>console.warn('Sonoridad:',e)),delay)}
async function scanLoudness(){
 if(rustHost||LOUD.running||S.mix.normalize==='off')return;LOUD.running=true;
 try{for(let t=nextUnmeasured();t;t=nextUnmeasured()){
  if(job||S.mix.normalize==='off')break;
  let value={lufs:null,source:'scan'};
  try{if(canMeasure(t)){const blob=await loudnessBlob(t);if(blob)value=await analyzeLoudness(blob,t)||value}}catch(e){console.warn('Sonoridad:',t.title,e)}
  if(!byId(t.id))continue;t.loudness=value;await db.put('tracks',t).catch(()=>{});refreshAlbums();
  // Leave the CPU to playback and the interface between tracks.
  await new Promise(r=>setTimeout(r,S.playing?2500:600));
 }}finally{LOUD.running=false}
}
async function loudnessProgress(){
 if(rustHost)return rustInvoke('rust_loudness_progress');
 const list=S.tracks.filter(t=>t.source==='web'||t.source==='native');
 return {measured:list.filter(t=>'loudness' in t).length,total:list.length};
}
setInterval(()=>scheduleLoudness(0),120000);
async function init(){prefs=preferences(await deadline(db.get('settings','preferences'),15000,L('No respondió la configuración.','Settings did not respond.')));H.setEnabled(prefs.recordHistory);if(rustHost)await rustInvoke('rust_history_enabled',{enabled:prefs.recordHistory});applyPreferences();S.customProfiles=restoreProfiles((await db.get('settings','profiles'))?.entries);S.tracks=await deadline(db.all('tracks'),30000,L('No respondió la biblioteca.','Library did not respond.'));S.playlists=await deadline(db.all('playlists'),15000,L('No respondieron las listas.','Playlists did not respond.'));const state=await db.get('settings','state');ready=true;if(state){S.playbackRate=playbackSpeed(state.playbackRate);S.preservePitch=state.preservePitch!==false;S.activeProfileId=state.activeProfileId||'custom';S.source=state.source?.kind==='folders'&&Array.isArray(state.source.names)?{kind:'folders',names:state.source.names.slice(0,200).map(String),tracks:Number(state.source.tracks)||0}:null;E.setRate(S.playbackRate,S.preservePitch);S.mix=mixSettings(state.mix);E.setMix(S.mix);const restored=captureProfile(state,prefs);for(const k of ['repeat','shuffle','volume','eq','sort'])S[k]=restored[k];S.queue=reconcileQueue(Array.isArray(state.queue)?state.queue:[],S.tracks.map(t=>t.id));S.cursor=S.queue.indexOf(state.current);if(!prefs.rememberPosition){S.cursor=-1;S.current=null;S.position=0}if(S.cursor>=0){if(rustHost){S.current=S.queue[S.cursor];S.position=state.position||0;S.duration=byId(S.current)?.duration||0;await now()}else{try{await playIndex(S.cursor,false)}catch(e){fail(e)}if(E.audio.src&&state.position>0){if(E.mode==='native')await E.seek(state.position);else if(E.audio.readyState>=1)await E.seek(state.position);else E.audio.addEventListener('loadedmetadata',()=>E.seek(state.position).catch(console.warn),{once:true})}}}}await setVolume();$('sort').value=S.sort;updateMixUI();render();await now();if(canScan){try{const r=await deadline(native.getIndex(),12000,L('No respondió el índice móvil.','Mobile index did not respond.'));if(r.ready)await syncNative(r.tracks,true)}catch(e){fail(e)}}if(rustHost){await pollRust();setInterval(pollRust,200);$('importBtn').title=tr('Importar archivos locales · motor Rust')}}
setInterval(()=>{if(S.playing)save()},10000);
window.addEventListener('pagehide',()=>{persistState().catch(()=>{})});
if(!rustHost&&'serviceWorker'in navigator&&platform==='web')navigator.serviceWorker.register('sw.js').catch(e=>console.warn('PWA:',e));
if(!rustHost)loadRustCurves();
/* Layout and back navigation. The player's real height (it grows with large system fonts) drives the
   content padding, and the system back button/gesture closes the top window before leaving the app. */
const playerBar=document.querySelector('.player'),queueIsOpen=()=>$('queuePanel').classList.contains('open');
if(playerBar&&'ResizeObserver'in globalThis)new ResizeObserver(()=>document.documentElement.style.setProperty('--bar',Math.ceil(playerBar.getBoundingClientRect().height)+'px')).observe(playerBar);
$('dialog').addEventListener('click',e=>{if(e.target===$('dialog'))closeDialog()});
new MutationObserver(()=>document.querySelector('#nav button.selected')?.scrollIntoView({block:'nearest',inline:'nearest'})).observe($('nav'),{subtree:true,attributes:true,attributeFilter:['class']});
const layerOpen=()=>$('dialog').open||queueIsOpen();
function closeLayer(){
 if($('dialog').open){closeDialog();return true}
 if(queueIsOpen()){$('queuePanel').classList.remove('open');return true}
 if(document.fullscreenElement){document.exitFullscreen().catch(()=>{});return true}
 return false;
}
// Android back: close the open window, then return to the library, then send the app to the background
// (playback continues) instead of closing it.
function closeTopLayer(){
 if(closeLayer())return true;
 if(S.group){S.group=null;S.page=1;render();return true}
 if(S.view!=='tracks'){navigate('tracks');return true}
 return false;
}
const nativeBack=platform==='android'&&Boolean(native);
if(nativeBack)native.addListener('backButton',()=>{if(!closeTopLayer())native.minimize?.().catch(()=>{})});
else{
 // Browser/PWA: one guard entry in the history while a window is open, so "back" closes it instead of
 // leaving the app. `expected` absorbs the popstate caused by our own history.back() when the window
 // was closed with its button.
 let guard=false,expected=0;
 const arm=()=>{if(!guard){history.pushState({maxound:'layer'},'');guard=true}};
 const sync=()=>{if(layerOpen())arm();else if(guard){guard=false;expected++;history.back()}};
 window.addEventListener('popstate',()=>{
  if(expected){expected--;if(layerOpen()){guard=false;arm()}return}
  if(!guard)return;guard=false;closeLayer();if(layerOpen())arm();
 });
 new MutationObserver(sync).observe($('dialog'),{attributes:true,attributeFilter:['open']});
 new MutationObserver(sync).observe($('queuePanel'),{attributes:true,attributeFilter:['class']});
}
// First-launch tour: a few short screens, skippable, shown again from the manual or Settings.
const WELCOME_KEY='maxound-welcome-0.6';
function maybeWelcome(){let seen=false;try{seen=localStorage.getItem(WELCOME_KEY)==='1'}catch{}if(!seen&&!$('dialog').open)welcome()}
function welcome(){const steps=[
 ['♫',L('Te damos la bienvenida a Maxound','Welcome to Maxound'),L('Tu música local: sin cuentas, sin internet y sin publicidad. Todo queda en tu equipo.','Your local music: no accounts, no internet, no ads. Everything stays on your device.'),canScan?L('Para empezar pulsa Escanear: Maxound lee la música del teléfono. También puedes usar Importar.','To start, tap Scan: Maxound reads the music on your phone. You can also use Import.'):L('Para empezar pulsa Importar música y elige tus archivos o una carpeta.','To start, tap Import music and choose your files or a folder.')],
 ['▱',L('Carpetas por niveles','Folders by level'),L('En Carpetas eliges un nivel con un toque. El nivel 1 es la carpeta principal con todas las canciones; el nivel 2 son sus subcarpetas, el 3 las siguientes, y así.','In Folders pick a level with one tap. Level 1 is the main folder with every track; level 2 its subfolders, level 3 the next ones, and so on.'),L('Cada carpeta muestra su nombre completo, su ruta, cuántas canciones tiene y cuánto duran en total. Escúchala en orden ▶ o en aleatorio ⇄.','Each folder shows its full name, path, track count and total duration. Play it in order ▶ or shuffled ⇄.')],
 ['⇄',L('En orden o aleatorio','In order or shuffled'),L('Bajo la canción que suena siempre ves cómo avanza la música, por ejemplo «⇄ Aleatorio · ↻ Repetir todo».','Under the current track you always see how music advances, e.g. "⇄ Shuffle · ↻ Repeat all".'),L('Tócalo para cambiarlo. También aparece en la cola y en Visualización.','Tap it to change it. It also appears in the queue and in Visualization.')],
 ['▦',L('Tres vistas','Three views'),L('Arriba eliges cuánto muestra toda la app: Sencilla (un reproductor clásico, solo lo esencial), Completa (todas las funciones) o Avanzada (todos los controles en pantalla).','At the top choose how much the whole app shows: Simple (a classic player, essentials only), Full (every feature) or Advanced (every control on screen).'),L('También está en Configuración → Apariencia e idioma. Cambiar de vista no borra nada.','It is also in Settings → Appearance and language. Switching views deletes nothing.')],
 ['◧',L('Skins: viste el reproductor','Skins: dress up the player'),L('Hi-Fi 80, Tocadiscos, Casete o Radio de válvulas: cada skin trae su paleta de colores y se mueve con la canción. Pulsa ◧ (en la barra del reproductor o, en el teléfono, junto a las vistas) y cambia con un toque, suene música o no.','Hi-Fi 80, Turntable, Cassette or Valve radio: each skin brings its own colour palette and moves with the song. Tap ◧ (on the player bar or, on phones, next to the views) and switch with one tap, with or without music.'),L('Por defecto no hay skin: «Ninguna» deja Maxound como siempre. En el computador, Sencilla lo muestra en grande, Completa en la barra y Avanzada en ambos sitios; en el teléfono se ve sobre la lista. No aparece en Configuración, Historial ni Visualización.','By default there is no skin: "None" keeps Maxound as always. On computers, Simple shows it large, Full on the bar and Advanced in both; on phones it sits above the list. It is not shown in Settings, History or Visual display.')],
 ['◉',L('Visualización con un toque','One-tap visualization'),L('En Visualización eliges con un toque el estilo, su modo (principal o más llamativo), sus colores y la transición entre canciones. Se guarda al instante.','In Visualization pick with one tap the style, its mode (main or more striking), its colours and the transition between songs. It is saved at once.'),L('Para salir de cualquier ventana: ×, tocar fuera o el botón Atrás del teléfono.','To leave any window: ×, tap outside or the phone Back button.')],
 ['≈',L('Volumen uniforme','Even volume'),L('Todas las canciones suenan a un volumen parejo, sin saltos entre una muy fuerte y una muy suave. Maxound mide cada canción una sola vez, en segundo plano.','Every song plays at an even volume, with no jumps between a loud one and a quiet one. Maxound measures each song once, in the background.'),L('Viene activado «Por canción». En Configuración → Escucha y reproducción → Volumen uniforme puedes elegir «Por álbum» o desactivarlo.','It comes on "Per track". In Settings → Listening and playback → Even volume you can choose "Per album" or turn it off.')],
 ['♫',L('Transiciones entre canciones','Transitions between songs'),L('Elige cómo pasa una canción a la siguiente: normal, sin pausa o con fundido cruzado (crossfade) de 1 a 20 segundos, y si se recortan los silencios.','Choose how one song flows into the next: normal, gapless or crossfade from 1 to 20 seconds, and whether silences are trimmed.'),L('En las vistas Completa y Avanzada está en el botón ♫ sobre la lista; los modos de escucha guardan estos ajustes con un nombre.','In the Full and Advanced views it is the ♫ button above the list; listening modes save these settings under a name.')],
 ['⏱',L('Velocidad y ejercicio','Speed and exercise'),L('El botón 1× cambia la velocidad sin alterar el tono y muestra los BPM. Sirve para entrenar o estudiar a tu ritmo.','The 1× button changes speed without altering pitch and shows the BPM. Great for training or studying at your own pace.'),L('El tiempo de ejercicio suma solo lo que realmente suena; ↺ lo vuelve a cero. El botón ⏾ detiene la música tras unos minutos o al terminar la canción, bajándola con suavidad.','The exercise timer counts only what actually plays; ↺ sets it back to zero. The ⏾ button stops the music after some minutes or when the song ends, fading it out gently.')],
 ['≋',L('Ecualizador e historial','Equalizer and history'),L('El ecualizador (≋) tiene 7, 10 o 18 bandas y nunca satura. Con audífonos, el crossfeed hace que la música se sienta menos «dentro de la cabeza».','The equalizer (≋) has 7, 10 or 18 bands and never clips. With headphones, crossfeed makes music feel less “inside your head”.'),L('Historial muestra lo que escuchaste de verdad: cuántas veces y cuánto tiempo. Puedes pausarlo o borrarlo en Configuración.','History shows what you really listened to: how many times and for how long. You can pause or clear it in Settings.')],
 ['◈',L('Privado y con respaldo','Private and backed up'),L('Tu música, tus listas y tu historial no salen de tu equipo: sin cuentas, sin anuncios y sin telemetría.','Your music, playlists and history never leave your device: no accounts, no ads and no telemetry.'),L('Exporta tu índice y tus listas desde ↥ Biblioteca. El Manual de usuario (?) explica todo y esta bienvenida se repite desde Configuración → Apariencia e idioma.','Export your index and playlists from ↥ Library. The User manual (?) explains everything, and this welcome can be replayed from Settings → Appearance and language.')]];
 let i=0;const done=()=>{try{localStorage.setItem(WELCOME_KEY,'1')}catch{}closeDialog()};
 const draw=()=>{const [mark,title,a,b]=steps[i];const n=dialog(L('Bienvenida','Welcome')+' · '+(i+1)+'/'+steps.length);const box=el('div','welcome');box.append(el('div','welcome-mark',mark),el('h2','',title),el('p','',a),el('p','',b));const dots=el('div','welcome-dots');steps.forEach((_,k)=>dots.append(el('span',k===i?'on':'')));const nav=el('div','welcome-nav');nav.append(button(L('Saltar','Skip'),done),i?button(L('Anterior','Back'),()=>{i--;draw()}):el('span'),button(i===steps.length-1?L('Empezar','Start'):L('Siguiente','Next'),()=>{if(i===steps.length-1){done();if(!S.tracks.length)(canScan?$('scan'):$('importBtn'))?.focus()}else{i++;draw()}},'primary'));n.append(box,dots,nav)};
 draw();$('dialog').addEventListener('close',()=>{try{localStorage.setItem(WELCOME_KEY,'1')}catch{}},{once:true})}
async function start(){try{await init();$('startupRetry').hidden=true;maybeWelcome();refreshAlbums();scheduleLoudness(8000)}catch(e){ready=false;fail(e);$('startupRetry').hidden=false}}
$('startupRetry').onclick=()=>{ $('startupRetry').hidden=true;start() };start();
