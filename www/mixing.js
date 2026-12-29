import {rustGains} from './wasm-dsp.js';
/** Mixing settings and pure DSP helpers. No original file is modified. */
export const DEFAULT_MIX = Object.freeze({mode:'normal', seconds:6, curve:'linear', trimSilence:false, thresholdDb:-55, minSilence:.3, maxTrim:10, normalize:'track', targetLufs:-14});
export const SILENCE_LIMITS=Object.freeze({maxBytes:24*1024*1024,maxSeconds:600,analysisRate:8000});
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const num=(v,fallback,min,max)=>Number.isFinite(Number(v))?clamp(Number(v),min,max):fallback;
export function mixSettings(settings={}) {
  settings=settings&&typeof settings==='object'?settings:{};
  return {mode:['normal','gapless','crossfade'].includes(settings.mode)?settings.mode:'normal',
    seconds:num(settings.seconds,6,1,20),curve:settings.curve==='smooth'?'smooth':'linear',
    trimSilence:settings.trimSilence===true,thresholdDb:num(settings.thresholdDb,-55,-75,-30),
    minSilence:num(settings.minSilence,.3,.15,2),maxTrim:num(settings.maxTrim,10,1,20),
    normalize:['track','album','off'].includes(settings.normalize)?settings.normalize:'track',
    targetLufs:[-18,-16,-14,-12].includes(Number(settings.targetLufs))?Number(settings.targetLufs):-14};
}
export function mixLabel(settings){
  return settings.mode==='crossfade'?'Mezcla '+settings.seconds+' s':settings.mode==='gapless'?'Sin pausa':'Normal';
}
export function overlapSeconds(setting,outDuration,inDuration){
  const mix=mixSettings(setting);
  if(mix.mode!=='crossfade'||!Number.isFinite(outDuration)||!Number.isFinite(inDuration))return 0;
  // Short tracks must retain their own non-overlapped portions.
  return Math.max(0,Math.min(mix.seconds,outDuration/2,inDuration/2));
}
export function fadeGains(progress,curve='linear'){
  const p=clamp(progress,0,1);
  const native=rustGains(p,curve);if(native)return native;
  if(curve==='smooth'){
    // Smoothstep gain curves keep a+b=1, thus prevent a coherent overlap boost.
    const t=p*p*(3-2*p);return [1-t,t];
  }
  return [1-p,p];
}
export function gainCurves(from,curve='linear',points=128){
  const a=new Float32Array(points),b=new Float32Array(points);
  for(let i=0;i<points;i++){const [out,inc]=fadeGains(from+(1-from)*i/(points-1),curve);a[i]=out;b[i]=inc}
  return [a,b];
}
export function canAnalyze(track,bytes=track?.size){
  return Number.isFinite(bytes)&&bytes>0&&bytes<=SILENCE_LIMITS.maxBytes&&Number.isFinite(track?.duration)&&track.duration>0&&track.duration<=SILENCE_LIMITS.maxSeconds;
}
/**
 * Conservative boundary detection: max RMS over channels, 20 ms windows.
 * Only consecutive quiet intervals at the two outer edges; internal rests and
 * quiet sections between beats are never removed. Preserve 60 ms at each edge.
 */
export function detectEdgeSilence(channels,sampleRate,settings={}){
  const mix=mixSettings(settings);
  const length=channels?.[0]?.length||0,duration=length/sampleRate;
  if(!length||!Number.isFinite(sampleRate)||sampleRate<=0)return {start:0,end:0};
  const window=Math.max(1,Math.floor(.02*sampleRate));
  const threshold=10**(mix.thresholdDb/20);
  const maxSamples=Math.min(Math.floor(sampleRate*mix.maxTrim),Math.floor(length/3));
  function quiet(from,to){
    for(const c of channels){let sum=0;for(let i=from;i<to;i++){const n=c[i]||0;sum+=n*n}if(Math.sqrt(sum/(to-from))>=threshold)return false}
    return true;
  }
  let head=0,tail=0;
  while(head+window<=maxSamples&&quiet(head,head+window))head+=window;
  while(tail+window<=maxSamples&&quiet(length-tail-window,length-tail))tail+=window;
  // Do not trim if all analyzed portions / entire sample are silent.
  if((head+window>maxSamples&&tail+window>maxSamples)||head+tail>=length-window||duration<.5)return {start:0,end:duration};
  const start=head/sampleRate>=mix.minSilence?Math.max(0,head/sampleRate-.06):0;
  const end=tail/sampleRate>=mix.minSilence?Math.min(duration,duration-tail/sampleRate+.06):duration;
  return end-start>=.5?{start,end}:{start:0,end:duration};
}
export async function analyzeSilence(blob,track,mix){
  const Context=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
  if(!mix.trimSilence||!Context||!canAnalyze(track,blob.size))return null;
  try{
    // A low sample rate bounds the retained PCM. Decode only size/duration
    // budgeted assets; large/live files simply play without silence trimming.
    const ctx=new Context(1,1,SILENCE_LIMITS.analysisRate);
    const pcm=await ctx.decodeAudioData(await blob.arrayBuffer());
    const channels=Array.from({length:pcm.numberOfChannels},(_,i)=>pcm.getChannelData(i));
    return detectEdgeSilence(channels,pcm.sampleRate,mix);
  }catch{return null;}
}
