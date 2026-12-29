import {deadline,CancelledError} from './async-control.js';
import {playbackSpeed} from './profiles.js';
import {native,platform} from './native.js';
import {get} from './db.js';
import {EQ_LAYOUTS,eqCount,eqGains,eqPeakDb,filterType} from './eq.js';
import {mixSettings,overlapSeconds,fadeGains,gainCurves,analyzeSilence,canAnalyze} from './mixing.js';
export const bands=EQ_LAYOUTS[7].bands;
const overlapEnded=(d,end)=>d.audio.ended||d.audio.paused||d.audio.currentTime>=end-.03;

/**
 * Two-deck playback for WebAudio. One media element is active, one is prepared.
 * On overlap, only the active incoming deck owns the track timer. Audible
 * state is the OR of both decks so the exercise clock never doubles.
 */
export class Engine{
 constructor(audio,events,options={}){
  this.events=events;this.mode='web';this.volume=.8;this.filters=[];this.eq=Array(7).fill(0);this.crossfeed=0;this.xf=null;
  // Volume normalization: the app supplies one fixed linear gain per track (1 = original level).
  this.gainFor=()=>1;
  this.settings=mixSettings();this.visualEnabled=false;this.forceVisualWeb=false;this.analyser=null;this.playbackRate=1;this.preservePitch=true;this.makeAudio=options.makeAudio||(()=>new Audio());
  this.mediaGet=options.mediaGet||((id)=>get('media',id));
  this.makeUrl=options.makeUrl||((blob)=>URL.createObjectURL(blob));
  this.revokeUrl=options.revokeUrl||((url)=>URL.revokeObjectURL(url));
  this.analyze=options.analyze||analyzeSilence;
  this.decks=[this.makeDeck(audio)];this.active=0;this.prepared=null;this.pendingPrepare=null;this.failedToken=null;this.fade=null;
  this.generation=0;this.prepareGeneration=0;this.pendingTransition=null;this.timeout=options.timeout||12000;this.transitioning=false;this.wantsPlay=false;
  this.preloadCache=new Map();this.playTicker=null;this.nativeType=null;this.playAttempt=0;
  this.endedSent=false;this.historySequence=0;this.nativeHistory=null;audio.volume=this.volume;
  if(native){
   native.addListener('playback',s=>{if(this.mode==='native'){this.nativeHistorySample(s.position||0,!!s.playing);events.time(s.position||0,s.duration||0);events.playing(!!s.playing);events.audible?.(!!s.playing)}});
   native.addListener('ended',()=>{if(this.mode==='native'){this.nativeHistorySample(this.nativeHistory?.position||0,false,true);events.audible?.(false);events.playing(false);events.ended()}});
   native.addListener('command',s=>events.command?.(s.action));
   native.addListener('playbackError',s=>{if(this.mode==='native'){this.nativeHistorySample(this.nativeHistory?.position||0,false,true);events.audible?.(false);events.playing(false)}events.error(s.message||'Error de audio nativo')});
  }
 }
 get audio(){return this.decks[this.active].audio}
 makeDeck(audio){
  const d={audio,url:null,track:null,token:null,bounds:null,gain:1,node:null,audible:false,clearing:false};
  const active=()=>this.mode==='web'&&this.decks[this.active]===d&&!d.clearing&&!!d.track;
  const loaded=()=>this.mode==='web'&&!d.clearing&&!!d.track;
  audio.preload='auto';this.configureRate(audio);
  audio.addEventListener('loadedmetadata',()=>{if(loaded()&&d.bounds?.start>0&&audio.currentTime<d.bounds.start)this.seekDeck(d,d.bounds.start)});
  audio.addEventListener('timeupdate',()=>{if(loaded())this.historySample(d);if(active()){this.events.time(audio.currentTime,audio.duration);this.tick()}});
  audio.addEventListener('play',()=>{if(active())this.events.playing(true)});
  audio.addEventListener('playing',()=>{if(loaded()){d.audible=true;this.publishAudible();if(active())this.events.playing(true)}});
  for(const event of ['waiting','seeking','stalled','emptied'])audio.addEventListener(event,()=>{
   if(loaded()&&(event!=='stalled'||audio.readyState<3)){d.audible=false;this.historySample(d,event==='seeking');this.publishAudible()}
  });
  audio.addEventListener('seeked',()=>{if(loaded()&&!audio.paused&&!audio.ended&&audio.readyState>=3){d.audible=true;this.publishAudible()}});
  audio.addEventListener('pause',()=>{if(loaded()){
   d.audible=false;this.publishAudible();
   if(active()&&!this.transitioning){
    // A pause from OS/browser controls also stops the other deck.
    if(this.wantsPlay&&!audio.ended){this.wantsPlay=false;this.freezeFade();for(const other of this.decks)if(other!==d)other.audio.pause();this.stopTicker()}
    this.events.playing(false);
   }
  }});
  audio.addEventListener('ended',()=>{if(loaded()){
   d.audible=false;this.publishAudible();
   if(this.fade?.out===d){this.finishFade();this.publishAudible();return}
   if(active()){if(this.fade?.in===d){if(this.recoverOutgoing(d))return;this.finishFade()}this.onTrackEnd();return}
   this.publishAudible();
  }});
  audio.addEventListener('error',()=>{if(loaded()){
   d.audible=false;this.publishAudible();
   if(this.fade?.out===d){this.finishFade();return}
   if(this.fade?.in===d&&this.recoverOutgoing(d)){this.events.mixStatus?.('La pista entrante falló; continúa la anterior.');return}
   if(this.prepared?.deck===d){this.failedToken=this.prepared.token;this.prepared=null;this.clearDeck(d);return}
   if(active()&&d.track&&(audio.currentSrc||audio.src)){this.wantsPlay=false;this.stopTicker();this.cancelTransition();this.events.playing(false);this.events.error('No se pudo decodificar el audio. Selecciona otra pista o vuelve a intentar.');}
  }});
  return d;
 }
 publishAudible(){
  if(this.mode!=='web')return;
  for(const d of this.decks)this.historySample(d);
  this.events.audible?.(this.decks.some(d=>d.audible&&!d.clearing));
 }
 historySample(d,discontinuity=false,finished=false){
  if(d?.historyKey&&d.track)this.events.history?.({key:d.historyKey,track:d.track,position:Number(d.audio.currentTime)||0,playing:d.audible&&!d.clearing,discontinuity,finished,source:'web',rate:d.audio.playbackRate||this.playbackRate});
 }
 nativeHistorySample(position,playing,finished=false,discontinuity=false){
  const h=this.nativeHistory;if(!h)return;h.position=position;
  this.events.history?.({key:h.key,track:h.track,position,playing,finished,discontinuity,source:'native',rate:1});
  if(finished)this.nativeHistory=null;
 }
 configureRate(audio){
  if('preservesPitch' in audio)audio.preservesPitch=this.preservePitch;
  if('webkitPreservesPitch' in audio)audio.webkitPreservesPitch=this.preservePitch;
  audio.defaultPlaybackRate=this.playbackRate;audio.playbackRate=this.playbackRate;
 }
 setRate(value,preserve=true){
  const next=playbackSpeed(value);const previous=this.playbackRate;
  if(next===previous&&this.preservePitch===!!preserve)return;
  if(this.fade)this.freezeFade();
  for(const d of this.decks)this.historySample(d);
  this.playbackRate=next;this.preservePitch=!!preserve;
  for(const d of this.decks){this.configureRate(d.audio);this.historySample(d)}
  if(this.fade){
   const f=this.fade,p=f.progress,remain=Math.min(f.duration*(1-p)/previous,(this.effectiveEnd(f.out)-f.out.audio.currentTime)/next);
   if(remain<=.025)this.finishFade();
   else{f.duration=remain*next/Math.max(.001,1-p);f.startAt=f.out.audio.currentTime-p*f.duration;f.inStartAt=f.in.audio.currentTime-p*f.duration;if(this.wantsPlay)this.scheduleFade()}
  }
 }
 ensureSecond(){
  if(this.decks.length===1){const d=this.makeDeck(this.makeAudio());this.decks.push(d);d.audio.volume=this.volume;if(this.ctx)this.connectDeck(d)}
  return this.decks[1-this.active];
 }
 connectDeck(d){
  if(d.node)return;
  d.source=this.ctx.createMediaElementSource(d.audio);
  d.node=this.ctx.createGain();d.node.gain.value=d.gain*(d.norm||1);
  d.audio.volume=1;
  d.source.connect(d.node);d.node.connect(this.bus);
 }
 async graph(){
  if(this.ctx){await deadline(this.ctx.resume(),this.timeout,'WebAudio no respondió.');return true}
  const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!Context)return false;
  this.ctx=new Context();this.bus=this.ctx.createGain();
  for(const d of this.decks)this.connectDeck(d);
  this.preamp=this.ctx.createGain();this.master=this.ctx.createGain();
  this.master.gain.value=this.volume;this.buildEQ(this.eq.length);this.applyEQ();this.routeCrossfeed();this.master.connect(this.ctx.destination);
  if(this.visualEnabled)this.attachAnalyser();
  await deadline(this.ctx.resume(),this.timeout,'WebAudio no respondió.');return true;
 }
 attachAnalyser(){
  if(!this.ctx||!this.master||this.analyser||!this.ctx.createAnalyser)return;
  try{this.analyser=this.ctx.createAnalyser();this.analyser.fftSize=2048;this.analyser.smoothingTimeConstant=.72;this.analyser.minDecibels=-85;this.analyser.maxDecibels=-12;this.master.connect(this.analyser)}catch{this.analyser=null}
 }
 setVisual(enabled,forceWeb=false){
  this.visualEnabled=!!enabled;this.forceVisualWeb=!!forceWeb;
  if(!enabled&&this.analyser){try{this.master.disconnect(this.analyser)}catch{}this.analyser=null}
  if(enabled){if(this.ctx)this.attachAnalyser();else if(this.mode==='web'&&this.wantsPlay)this.graph().catch(()=>{})}
 }
 normFor(track){try{const g=Number(this.gainFor(track));return Number.isFinite(g)&&g>0?Math.min(2,g):1}catch{return 1}}
 setGain(d,value){
  d.gain=value;const g=value*(d.norm||1);
  if(d.node){const p=d.node.gain;p.cancelScheduledValues(0);p.setValueAtTime(g,this.ctx.currentTime)}
  // Without WebAudio an element can only attenuate; boosting needs the graph (see play()).
  else d.audio.volume=Math.min(1,this.volume*g);
 }
 seekDeck(d,seconds){this.historySample(d);try{d.audio.currentTime=Math.max(0,Number(seconds)||0)}catch{}this.historySample(d,true)}
 clearDeck(d){
  if(!d)return;
  this.historySample(d,false,true);d.historyKey=null;
  d.clearing=true;d.audible=false;
  d.audio.pause();d.audio.removeAttribute('src');d.audio.load();
  if(d.url){this.revokeUrl(d.url);d.url=null}
  d.track=null;d.token=null;d.bounds=null;d.norm=1;this.setGain(d,1);
  d.clearing=false;
 }
 async webAsset(track){
  if(track.source==='native'&&native){
   const convert=globalThis.Capacitor?.convertFileSrc;
   if(!convert)throw new Error('El modo de mezcla necesita una fuente WebAudio compatible.');
   let uri=track.uri;
   if(platform==='ios'){const response=await deadline(native.playablePath({uri}),this.timeout,'La fuente móvil no respondió.');uri=response.uri}
   const src=convert(uri);
   if(this.settings.trimSilence&&canAnalyze(track)){
    try{const ac=new AbortController();const timer=setTimeout(()=>ac.abort(),this.timeout);try{const r=await fetch(src,{signal:ac.signal});if(r.ok){const blob=await r.blob();if(canAnalyze(track,blob.size))return {src,blob,owned:false}}}finally{clearTimeout(timer)}}catch{}
   }
   return {src,blob:null,owned:false};
  }
  const m=await this.mediaGet(track.id);
  if(!m?.blob)throw new Error('Archivo de audio no disponible: '+track.title);
  return {src:this.makeUrl(m.blob),blob:m.blob,owned:true};
 }
 async loadDeck(d,track,token,valid=()=>true){
  let asset=await deadline(this.webAsset(track),this.timeout,'La carga del archivo no respondió.',{onLateResolve:a=>{if(a?.owned)this.revokeUrl(a.src)}});
  try{
   const key=[track.id,track.size,track.modified,this.settings.thresholdDb,this.settings.minSilence,this.settings.maxTrim].join(':');
   let bounds=null;
   if(this.settings.trimSilence&&asset.blob){
    if(this.preloadCache.has(key))bounds=this.preloadCache.get(key);
    else{
     // Only one low-rate analysis at a time; do not delay or compete with other loads.
     if(!this.analyzing){this.analyzing=true;const work=Promise.resolve().then(()=>this.analyze(asset.blob,track,this.settings)).finally(()=>this.analyzing=false);try{bounds=await deadline(work,this.timeout,'El análisis de silencio no respondió.');this.preloadCache.set(key,bounds);if(this.preloadCache.size>32)this.preloadCache.delete(this.preloadCache.keys().next().value)}catch{bounds=null;this.events.mixStatus?.('No se pudo analizar el silencio; se reproducirá el archivo original.')}}
    }
   }
   if(!valid()){if(asset.owned)this.revokeUrl(asset.src);return false}
   this.clearDeck(d);d.track=track;d.historyKey='web-'+(++this.historySequence);d.token=token;d.bounds=bounds;d.norm=this.normFor(track);this.setGain(d,d.gain);
   if(d.norm>1&&!this.ctx&&this.wantsPlay)this.graph().catch(()=>{});
   if(asset.owned)d.url=asset.src;
   d.audio.src=asset.src;this.configureRate(d.audio);d.audio.load();
   if(bounds?.start>0)this.seekDeck(d,bounds.start);
   return true;
  }catch(e){if(asset.owned&&d.url!==asset.src)this.revokeUrl(asset.src);throw e}
 }
 setMix(settings){
  this.settings=mixSettings(settings);
  this.invalidatePrepared();
  if(this.fade&&this.settings.mode!=='crossfade')this.finishFade();
 }
 invalidatePrepared(){
  this.prepareGeneration++;this.pendingPrepare=null;this.failedToken=null;this.cancelTransition();
  if(this.prepared&&!this.transitioning){this.clearDeck(this.prepared.deck);this.prepared=null}
 }
 async prepareNext(track,token){
  if(this.mode!=='web'||!track||this.settings.mode==='normal'||this.fade||this.transitioning||this.failedToken===token)return;
  const existing=this.prepared;if(existing?.token===token&&existing?.track.id===track.id)return;
  if(this.pendingPrepare?.token===token&&this.pendingPrepare?.id===track.id)return;
  this.invalidatePrepared();const g=this.prepareGeneration;const d=this.ensureSecond();this.pendingPrepare={id:track.id,token,g};
  try{
   if(await this.loadDeck(d,track,token,()=>g===this.prepareGeneration&&!this.fade&&!this.transitioning)){
    this.setGain(d,0);
    this.prepared={deck:d,track,token};
   }
  }catch(e){if(g===this.prepareGeneration)this.failedToken=token;this.events.mixStatus?.('No se pudo precargar la siguiente pista; se usará la transición normal.')}finally{if(this.pendingPrepare?.g===g)this.pendingPrepare=null}
 }
 async load(track){
  const g=++this.generation;await this.pause();if(g!==this.generation)throw new CancelledError();this.nativeHistorySample(this.nativeHistory?.position||0,false,true);this.transitioning=false;this.invalidatePrepared();
  this.fade=null;this.events.mix?.(null);for(const d of this.decks)this.clearDeck(d);this.active=0;this.endedSent=false;
  const useNative=track.source==='native'&&native&&this.settings.mode==='normal'&&!this.settings.trimSilence&&this.playbackRate===1&&!this.forceVisualWeb;
  if(useNative){this.mode='native';this.nativeHistory={key:'native-'+(++this.historySequence),track,position:0};await deadline(native.load({uri:track.uri,id:track.id,title:track.title,artist:track.artist||'',album:track.album||'',gain:this.normFor(track)}),this.timeout,'La carga móvil no respondió.');if(g!==this.generation)throw new CancelledError();await deadline(native.setVolume({volume:this.volume}),this.timeout,'El volumen móvil no respondió.');return}
  if(native)await deadline(native.stop(),this.timeout,'El motor móvil no respondió.').catch(()=>{});
  if(g!==this.generation)throw new CancelledError();this.mode='web';
  if(!await this.loadDeck(this.decks[0],track,null,()=>g===this.generation))throw new CancelledError();
 }
 async play(){
  if(this.mode==='native')return deadline(native.play(),this.timeout,'La reproducción móvil no respondió.');
  if(!this.audio.src||!this.decks[this.active].track)throw new Error('No hay audio cargado. Vuelve a seleccionar una canción.');
  const g=this.generation,attempt=++this.playAttempt;
  this.wantsPlay=true;this.endedSent=false;for(const d of this.decks)this.configureRate(d.audio);
  try{
   if(this.settings.mode==='crossfade'||this.ctx||this.visualEnabled||this.decks.some(d=>(d.norm||1)>1)){
    try{if(await this.graph()===false&&this.settings.mode==='crossfade')this.events.mixStatus?.('WebAudio no está disponible. Se usará una transición sin mezcla.')}catch(e){this.events.mixStatus?.('WebAudio no está disponible.');if(this.ctx?.state==='suspended')throw e}
   }
   if(g!==this.generation||attempt!==this.playAttempt||!this.wantsPlay)throw new CancelledError();
   const start=d=>deadline(d.audio.play(),this.timeout,'La reproducción no respondió. Intenta otra pista.',{onLateResolve:()=>{if(g===this.generation&&attempt===this.playAttempt&&!this.wantsPlay)d.audio.pause()}});
   if(this.fade){await Promise.all([start(this.fade.out),start(this.fade.in)]);if(g!==this.generation||attempt!==this.playAttempt)throw new CancelledError();this.scheduleFade()}
   else await start(this.decks[this.active]);
   if(g!==this.generation||attempt!==this.playAttempt||!this.wantsPlay)throw new CancelledError();
   this.startTicker()
  }catch(e){if(g===this.generation&&attempt===this.playAttempt){this.wantsPlay=false;this.freezeFade();for(const d of this.decks){d.audible=false;d.audio.pause()}this.stopTicker();this.publishAudible();this.events.playing(false)}throw e}
 }
 cancelTransition(){
  const pending=this.pendingTransition;if(!pending)return;
  this.pendingTransition=null;this.transitioning=false;
  if(pending.incoming.track===pending.next.track&&pending.incoming.token===pending.next.token)this.clearDeck(pending.incoming);
  this.setGain(pending.old,1)
 }
 recoverOutgoing(incoming){
  const f=this.fade;if(!f||f.in!==incoming||f.out.audio.ended||f.out.audio.paused)return false;
  this.fade=null;this.active=this.decks.indexOf(f.out);this.failedToken=incoming.token;this.clearDeck(incoming);this.setGain(f.out,1);this.events.mix?.(null);
  this.events.time(f.out.audio.currentTime,f.out.audio.duration);this.events.transition?.(f.out.track,f.out.token);this.events.playing(true);this.publishAudible();return true
 }
 async pause(){
  this.playAttempt++;this.wantsPlay=false;this.cancelTransition();
  if(this.mode==='native'){await deadline(native.pause(),this.timeout,'La pausa móvil no respondió.');this.nativeHistorySample(this.nativeHistory?.position||0,false);this.events.audible?.(false);this.events.playing(false);return}
  this.freezeFade();
  for(const d of this.decks){d.audible=false;d.audio.pause()}
  this.publishAudible();this.events.playing(false);this.stopTicker();
 }
 async stop(){
  const g=++this.generation;
  try{await this.pause()}catch(e){this.events.mixStatus?.(e.message)}finally{
   if(g===this.generation){this.transitioning=false;this.invalidatePrepared();this.fade=null;for(const d of this.decks)this.clearDeck(d);this.events.mix?.(null);this.publishAudible()}
  }
  if(g===this.generation&&this.mode==='native'){this.nativeHistorySample(this.nativeHistory?.position||0,false,true);await deadline(native.stop(),this.timeout,'El motor móvil no respondió.');if(g===this.generation)this.mode='web'}
 }
 async seek(seconds){
  if(this.mode==='native'){this.nativeHistorySample(seconds,false,false,true);return native.seek({seconds})}
  if(this.fade)this.finishFade();
  if(Number.isFinite(this.audio.duration)){this.seekDeck(this.decks[this.active],Math.min(Math.max(0,seconds),this.audio.duration));this.endedSent=false}
 }
 async setVolume(v){
  this.volume=v;
  if(this.master)this.master.gain.value=v;
  else for(const d of this.decks)d.audio.volume=Math.min(1,v*d.gain*(d.norm||1));
  if(this.mode==='native')await native.setVolume({volume:v});
 }
 async setEQ(gains){
  if(this.mode==='native')throw new Error('El ecualizador de WebAudio se aplica únicamente a la reproducción web.');
  this.eq=eqGains(gains);
  await this.graph();
  if(this.filters.length!==this.eq.length)this.buildEQ(this.eq.length);
  this.applyEQ();
 }
 // bus → N filtros (7, 10 o 18) → preamp. Se reconstruye solo si cambia el número de bandas.
 buildEQ(count){
  const {bands:fs,q}=EQ_LAYOUTS[eqCount(count)];
  try{this.bus.disconnect()}catch{}
  for(const f of this.filters){try{f.disconnect()}catch{}}
  this.filters=[];let n=this.bus;
  fs.forEach((f,i)=>{const b=this.ctx.createBiquadFilter();b.type=filterType(i,fs.length);b.frequency.value=Math.min(f,this.ctx.sampleRate*.45);b.Q.value=q;b.gain.value=0;n.connect(b);n=b;this.filters.push(b)});
  n.connect(this.preamp);
 }
 applyEQ(){
  this.filters.forEach((f,i)=>f.gain.value=Number(this.eq[i]||0));
  // Baja el volumen general según el pico real de la curva, para que nunca sature.
  if(this.preamp)this.preamp.gain.value=10**(-eqPeakDb(this.eq,this.ctx?.sampleRate||48000)/20);
 }
 // Crossfeed para audífonos entre preamp y master; desactivado, queda fuera del camino.
 async setCrossfeed(level){
  const k=Number(level);this.crossfeed=Number.isFinite(k)?Math.min(.8,Math.max(0,k)):0;
  if(this.mode==='native')return;
  if(this.ctx)this.routeCrossfeed();else if(this.crossfeed>0)await this.graph();
 }
 routeCrossfeed(){
  const k=this.crossfeed,c=this.ctx;
  if(k>0&&!this.xf){
   const input=c.createGain();input.channelCount=2;input.channelCountMode='explicit';input.channelInterpretation='speakers';
   const split=c.createChannelSplitter(2),merge=c.createChannelMerger(2),pole=Math.exp(-2*Math.PI*700/c.sampleRate);
   const lowpass=()=>{if(c.createIIRFilter)return c.createIIRFilter([1-pole],[1,-pole]);const b=c.createBiquadFilter();b.type='lowpass';b.frequency.value=700;b.Q.value=.5;return b};
   const direct=[c.createGain(),c.createGain()],cross=[c.createGain(),c.createGain()];input.connect(split);
   for(const ch of [0,1]){split.connect(direct[ch],ch);direct[ch].connect(merge,0,ch);const lp=lowpass(),d=c.createDelay(.01);d.delayTime.value=.0003;split.connect(lp,ch);lp.connect(d);d.connect(cross[ch]);cross[ch].connect(merge,0,1-ch)}
   merge.connect(this.master);this.xf={input,direct,cross};
  }
  try{this.preamp.disconnect()}catch{}
  if(k>0){for(const g of this.xf.direct)g.gain.value=1/(1+k);for(const g of this.xf.cross)g.gain.value=k/(1+k);this.preamp.connect(this.xf.input)}
  else this.preamp.connect(this.master);
 }
 startTicker(){if(!this.playTicker)this.playTicker=setInterval(()=>this.tick(),80)}
 stopTicker(){if(this.playTicker){clearInterval(this.playTicker);this.playTicker=null}}
 effectiveEnd(d){
  const duration=Number.isFinite(d.audio.duration)?d.audio.duration:d.track?.duration;
  if(!Number.isFinite(duration)||duration<=0)return Infinity;
  return d.bounds?Math.min(duration,d.bounds.end):duration;
 }
 effectiveDuration(d){return this.effectiveEnd(d)-(d.bounds?.start||0)}
 tick(){
  if(this.mode!=='web'||!this.wantsPlay||this.transitioning)return;
  if(this.fade){
   const p=this.fadeProgress();if(p>=.999||this.fade.out.audio.ended||this.fade.out.audio.paused)this.finishFade();
   else if(!this.fade.out.node||!this.fade.in.node){const [a,b]=fadeGains(p,this.fade.curve);this.setGain(this.fade.out,a);this.setGain(this.fade.in,b)}
   return;
  }
  const d=this.decks[this.active],end=this.effectiveEnd(d);
  if(!d.track||!Number.isFinite(end))return;
  if(this.prepared&&this.settings.mode!=='normal'){
   const p=this.prepared.deck,available=p.audio.readyState>=2;
   const rate=this.playbackRate;const overlap=this.ctx&&available?overlapSeconds(this.settings,this.effectiveDuration(d)/rate,this.effectiveDuration(p)/rate):0;
   if(overlap>0&&(end-d.audio.currentTime)/rate<=overlap&&(end-d.audio.currentTime)/rate>.06&&!d.audio.paused){
    this.beginTransition(Math.max(.06,(end-d.audio.currentTime)/rate));return;
   }
  }
  if(d.bounds&&d.audio.currentTime>=end-.025&&!d.audio.paused)this.onTrackEnd();
 }
 onTrackEnd(){
  if(this.endedSent||this.transitioning)return;
  if(this.prepared&&this.settings.mode!=='normal'&&this.wantsPlay){this.beginTransition(0);return}
  const d=this.decks[this.active];d.audible=false;if(!d.audio.paused)d.audio.pause();this.publishAudible();
  this.endedSent=true;this.wantsPlay=false;this.stopTicker();this.events.playing(false);this.events.ended();
 }
 async beginTransition(seconds){
  if(this.transitioning||!this.prepared||!this.wantsPlay)return;
  const next=this.prepared,old=this.decks[this.active],incoming=next.deck,g=this.generation,pg=this.prepareGeneration;
  this.transitioning=true;this.prepared=null;const attempt={next,old,incoming};this.pendingTransition=attempt;
  try{
   const overlap=Math.max(0,seconds);
   this.setGain(incoming,overlap>0?0:1);
   
   const start=incoming.bounds?.start||0;if(Math.abs(incoming.audio.currentTime-start)>.05)this.seekDeck(incoming,start);
   await deadline(incoming.audio.play(),this.timeout,'La pista precargada no respondió.');
   if(this.pendingTransition!==attempt)return;
   if(g!==this.generation||pg!==this.prepareGeneration||!this.wantsPlay){
    if(incoming.token===next.token&&incoming.track===next.track)this.clearDeck(incoming);
    if(g===this.generation&&this.wantsPlay&&old.audio.ended){this.transitioning=false;this.onTrackEnd()}
    return;
   }
   this.active=this.decks.indexOf(incoming);this.endedSent=false;
   // The old track may have reached its end while the incoming track was starting.
   const remaining=Math.min(overlap,Math.max(0,this.effectiveEnd(old)-old.audio.currentTime)/this.playbackRate);
   if(remaining>.06&&!old.audio.ended&&!old.audio.paused){
    this.fade={out:old,in:incoming,duration:remaining*this.playbackRate,startAt:old.audio.currentTime,inStartAt:incoming.audio.currentTime,progress:0,curve:this.settings.curve};
    this.scheduleFade();this.events.mix?.({from:old.track,to:incoming.track,seconds:remaining});
   }else{this.setGain(incoming,1);this.clearDeck(old);this.events.mix?.(null)}
   this.events.time(incoming.audio.currentTime,incoming.audio.duration);
   this.events.transition?.(next.track,next.token);
   this.events.playing(true);this.publishAudible();
  }catch(e){
   if(g!==this.generation||this.pendingTransition!==attempt)return;
   this.clearDeck(incoming);this.setGain(old,1);this.failedToken=next.token;
   this.events.mixStatus?.('La precarga no inició; se continuará con reproducción estándar.');
   if(overlapEnded(old,this.effectiveEnd(old))){this.transitioning=false;this.onTrackEnd();return}
  }finally{
   if(g===this.generation&&this.pendingTransition===attempt){this.pendingTransition=null;this.transitioning=false;
   if(!this.fade)this.events.prepare?.()}
  }
 }
 fadeProgress(){if(!this.fade)return 1;return Math.max(this.fade.progress,Math.min(1,Math.max(this.fade.out.audio.currentTime-this.fade.startAt,this.fade.in.audio.currentTime-this.fade.inStartAt)/this.fade.duration))}
 scheduleFade(){
  if(!this.fade)return;
  const f=this.fade,p=this.fadeProgress(),remaining=f.duration*(1-p)/this.playbackRate;
  f.progress=p;
  if(remaining<=.025){this.finishFade();return}
  if(f.out.node&&f.in.node){
   const [a,b]=gainCurves(p,f.curve);const now=this.ctx.currentTime;
   for(const [d,v] of [[f.out,a],[f.in,b]]){const n=d.norm||1;if(n!==1)for(let i=0;i<v.length;i++)v[i]*=n;d.node.gain.cancelScheduledValues(0);d.node.gain.setValueCurveAtTime(v,now,remaining)}
  }else{const [a,b]=fadeGains(p,f.curve);this.setGain(f.out,a);this.setGain(f.in,b)}
 }
 freezeFade(){
  if(!this.fade)return;
  const f=this.fade;f.progress=this.fadeProgress();
  const [a,b]=fadeGains(f.progress,f.curve);this.setGain(f.out,a);this.setGain(f.in,b);
 }
 finishFade(){
  if(!this.fade)return;
  const f=this.fade;this.fade=null;this.setGain(f.in,1);this.clearDeck(f.out);this.events.mix?.(null);this.publishAudible();this.events.prepare?.();
 }
}
