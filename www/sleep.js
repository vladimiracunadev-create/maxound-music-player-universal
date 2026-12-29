// Temporizador de apagado: detiene la música tras unos minutos o al terminar la canción,
// bajando antes el volumen con suavidad. Lógica pura; la app aplica la ganancia y pausa.
export const SLEEP_MINUTES=Object.freeze([15,30,45,60,90,120]);
export const SLEEP_FADE=30;   // segundos de bajada suave antes de una parada por tiempo
export const TRACK_FADE=4;    // segundos de bajada al final de la canción
export function sleepTimer(kind,{now=Date.now(),minutes=30,trackId=null}={}){
 if(kind==='minutes'){const m=Math.min(720,Math.max(1,Math.round(Number(minutes)||0)));return {kind,minutes:m,endsAt:now+m*60000}}
 if(kind==='track'&&trackId)return {kind,trackId};
 return null;
}
const fade=(left,window)=>left>=window?1:left<=0?0:(left/window)**2;
// gain: multiplicador del volumen ahora; stop: pausar ya; left: segundos restantes (null = desconocido).
export function sleepStep(timer,{now=Date.now(),position=0,duration=0,current=null,rate=1,overlap=0}={}){
 if(!timer)return {gain:1,stop:false,left:null};
 if(timer.kind==='minutes'){const left=(timer.endsAt-now)/1000;return {gain:fade(left,SLEEP_FADE),stop:left<=0,left:Math.max(0,left)}}
 // La canción cambió sola: llegó al final (o empieza la siguiente).
 if(current!==timer.trackId)return {gain:1,stop:true,left:0};
 if(!(duration>0))return {gain:1,stop:false,left:null};
 // Con crossfade la siguiente se oye `overlap` segundos antes: se detiene antes de eso.
 const left=(Math.max(0,duration-Math.max(0,overlap))-position)/Math.max(.25,rate||1);
 return {gain:fade(left-.4,TRACK_FADE),stop:left<=.4,left:Math.max(0,left)};
}
export function sleepClock(seconds){
 const s=Math.max(0,Math.ceil(seconds)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),r=s%60,p=n=>String(n).padStart(2,'0');
 return h?`${h}:${p(m)}:${p(r)}`:`${m}:${p(r)}`;
}
