import {mixSettings} from './mixing.js';
import {L} from './i18n.js';
export const MIN_RATE=.5,MAX_RATE=2;
export const RATE_STEPS=[.5,.75,1,1.25,1.5,1.75,2];
export function playbackSpeed(v){const n=Number(v);return Number.isFinite(n)&&n>0?Math.round(Math.min(MAX_RATE,Math.max(MIN_RATE,n))*100)/100:1}
export function formatRate(v){return playbackSpeed(v).toFixed(2).replace(/0$/,'').replace(/\.0$/,'')+'×'}
export function bpmValue(v){if(v==null||String(v).trim()==='')return null;const n=Number(v);return Number.isFinite(n)&&n>=30&&n<=300?Math.round(n*10)/10:null}
export function tempoBpm(original,rate){const n=bpmValue(original);return n==null?null:Math.round(n*playbackSpeed(rate)*10)/10}
export function rateForBpm(original,target){const o=bpmValue(original),t=Number(target);if(o==null||!Number.isFinite(t)||t<=0)return null;const r=t/o;return r<MIN_RATE||r>MAX_RATE?null:playbackSpeed(r)}
const common={preservePitch:true,shuffle:false};
export function builtInProfiles(){
 const mk=(id,name,description,settings)=>({id,name,description,builtIn:true,settings:{...common,...settings,mix:profileMix(settings.mix)}});
 return [
 mk('simple',L('Simple','Simple'),L('Velocidad normal, sin mezcla, interfaz sin contador.','Normal speed, no mix, timer hidden.'),{playbackRate:1,repeat:'off',showSession:false,mix:{mode:'normal'}}),
 mk('exercise',L('Ejercicio','Workout'),L('Contador visible, cola continua y transición suave.','Visible timer, continuous queue and smooth transitions.'),{playbackRate:1,repeat:'all',showSession:true,mix:{mode:'crossfade',seconds:6,curve:'smooth',trimSilence:true}}),
 mk('fast',L('Ejercicio veloz','Fast workout'),L('1,25×, transiciones cortas y contador visible.','1.25×, short transitions and visible timer.'),{playbackRate:1.25,repeat:'all',showSession:true,mix:{mode:'crossfade',seconds:4,curve:'smooth',trimSilence:true}}),
 mk('relax',L('Relajación','Relaxation'),L('0,85× y transiciones suaves, sin repetir automáticamente.','0.85× and smooth transitions, no automatic repeat.'),{playbackRate:.85,repeat:'off',showSession:false,mix:{mode:'crossfade',seconds:8,curve:'smooth'}}),
 mk('continuous',L('Mezcla continua','Continuous mix'),L('Velocidad normal, mezcla de 10 s y cola repetida.','Normal speed, 10-second crossfade and repeated queue.'),{playbackRate:1,repeat:'all',showSession:true,mix:{mode:'crossfade',seconds:10,curve:'smooth',trimSilence:true}})
 ]
}
// Volume normalization is a listening preference of its own: modes never change it.
export function profileMix(mix){const {normalize,targetLufs,...rest}=mixSettings(mix);return rest}
export function captureProfile(state,prefs){return {
 playbackRate:playbackSpeed(state.playbackRate),preservePitch:state.preservePitch!==false,
 repeat:['off','all','one'].includes(state.repeat)?state.repeat:'off',shuffle:!!state.shuffle,
 mix:profileMix(state.mix),showSession:prefs.showSession!==false,
 volume:Number.isFinite(state.volume)?Math.min(1,Math.max(0,state.volume)):.8,
 eq:Array.isArray(state.eq)?Array.from({length:7},(_,i)=>Math.min(12,Math.max(-12,Number(state.eq[i])||0))):Array(7).fill(0),
 sort:['title','artist','album','recent','duration'].includes(state.sort)?state.sort:'title'
}}
export function restoreProfiles(raw){
 if(!Array.isArray(raw))return [];
 const seen=new Set(builtInProfiles().map(p=>p.id));
 return raw.slice(0,100).flatMap(p=>{
  if(!p||typeof p.id!=='string'||seen.has(p.id)||typeof p.name!=='string'||!p.name.trim()||!p.settings)return [];
  seen.add(p.id);return [{id:p.id,name:p.name.trim().slice(0,60),description:'',builtIn:false,settings:captureProfile(p.settings,{showSession:p.settings.showSession})}]
 });
}
export function profileMatches(p,state,prefs){
 if(!p)return false;
 const current=captureProfile(state,prefs);
 return Object.entries(p.settings).every(([k,v])=>JSON.stringify(current[k])===JSON.stringify(v))
}
