import test from 'node:test';
import assert from 'node:assert/strict';
import {EQ_LAYOUTS,EQ_COUNTS,eqGains,resampleEq,eqPreset,eqPeakDb,CROSSFEED,crossfeedPref,formatHz} from '../www/eq.js';
import {sleepTimer,sleepStep,sleepClock,SLEEP_FADE} from '../www/sleep.js';
import {preferences} from '../www/preferences.js';
import {captureProfile} from '../www/profiles.js';

test('ecualizador: 7, 10 y 18 bandas iguales a las del motor Rust', async()=>{
 const {readFile}=await import('node:fs/promises');
 const rust=await readFile(new URL('../rust/core/src/dsp.rs',import.meta.url),'utf8');
 const list=name=>rust.match(new RegExp(`pub const ${name}: \\[f64; \\d+\\] = \\[([^\\]]+)\\]`))[1].split(',').map(s=>s.trim()).filter(Boolean).map(Number);
 assert.deepEqual(list('BANDS'),[...EQ_LAYOUTS[7].bands]);
 assert.deepEqual(list('BANDS_10'),[...EQ_LAYOUTS[10].bands]);
 assert.deepEqual(list('BANDS_18'),[...EQ_LAYOUTS[18].bands]);
 assert.deepEqual(EQ_COUNTS,[7,10,18]);
});
test('ecualizador: valida, limita y convierte curvas entre bandas', ()=>{
 assert.deepEqual(eqGains([1,2,3]),Array(7).fill(0));
 assert.deepEqual(eqGains(Array(10).fill(30)),Array(10).fill(12));
 assert.deepEqual(eqGains(Array(18).fill('x')),Array(18).fill(0));
 const bass=resampleEq([6,4,2,0,0,0,0],18);
 assert.equal(bass.length,18);assert.equal(bass[0],6);assert.equal(bass.at(-1),0);
 for(let i=1;i<bass.length;i++)assert.ok(bass[i]<=bass[i-1],'la curva de graves baja de forma pareja');
 assert.deepEqual(resampleEq(Array(10).fill(3),7),Array(7).fill(3));
 for(const n of EQ_COUNTS)assert.equal(eqPreset('Rock',n).length,n);
 assert.equal(formatHz(1250),'1,25 kHz');assert.equal(formatHz(55,'en'),'55 Hz');
});
test('ecualizador: el pico real de la curva fija cuánto se baja el volumen', ()=>{
 assert.equal(eqPeakDb(Array(18).fill(0)),0);
 assert.equal(eqPeakDb(Array(7).fill(-6)),0);
 const one=Array(10).fill(0);one[5]=6;
 assert.ok(Math.abs(eqPeakDb(one)-6)<.2,'una sola banda: su propia ganancia');
 assert.ok(eqPeakDb(Array(18).fill(12))>12,'bandas vecinas suman más que la mayor');
});
test('crossfeed: preferencia validada, desactivado por defecto', ()=>{
 assert.equal(preferences({}).crossfeed,'off');
 assert.equal(preferences({crossfeed:'strong'}).crossfeed,'strong');
 assert.equal(crossfeedPref('loud'),'off');
 assert.deepEqual(CROSSFEED,{off:0,soft:.335,medium:.5,strong:.6});
});
test('perfiles guardan curvas de 18 bandas', ()=>{
 assert.equal(captureProfile({eq:Array(18).fill(2)},{}).eq.length,18);
 assert.deepEqual(captureProfile({eq:[1,2]},{}).eq,Array(7).fill(0));
});
test('temporizador por minutos: baja suave los últimos 30 s y luego para', ()=>{
 const t=sleepTimer('minutes',{now:0,minutes:15});
 assert.equal(t.endsAt,15*60000);
 assert.deepEqual(sleepStep(t,{now:60000}),{gain:1,stop:false,left:840});
 const mid=sleepStep(t,{now:t.endsAt-SLEEP_FADE*500});
 assert.ok(mid.gain>0&&mid.gain<1&&!mid.stop);
 assert.equal(sleepStep(t,{now:t.endsAt}).stop,true);
 assert.equal(sleepTimer('minutes',{now:0,minutes:99999}).minutes,720);
 assert.equal(sleepTimer('track',{}),null);
});
test('temporizador al terminar la canción: para antes del crossfade y si la canción cambia', ()=>{
 const t=sleepTimer('track',{trackId:'a'});
 assert.equal(sleepStep(t,{current:'a',position:10,duration:200}).stop,false);
 assert.equal(sleepStep(t,{current:'a',position:199.8,duration:200}).stop,true);
 assert.equal(sleepStep(t,{current:'a',position:193.8,duration:200,overlap:6}).stop,true,'con crossfade de 6 s');
 assert.ok(sleepStep(t,{current:'a',position:197,duration:200}).gain<1);
 assert.equal(sleepStep(t,{current:'b',position:1,duration:200}).stop,true);
 assert.equal(sleepClock(3725),'1:02:05');assert.equal(sleepClock(59.2),'1:00');
});
test('varias carpetas del mismo nivel: orden de la lista, sin repetir y ruta legible', async()=>{
 const {folderLevels,folderSelection,folderLabel}=await import('../www/library.js');
 const t=(id,folder,track)=>({id,folder,track,title:id,album:'',disc:1});
 const tracks=[t('a1','Música/Rock',2),t('a2','Música/Rock',1),t('b1','Música/Jazz',1),t('c1','Música/Pop',1)];
 const level2=folderLevels(tracks)[1];
 const keys=level2.filter(g=>g.name!=='Pop').map(g=>g.key);
 const ids=folderSelection(level2,keys).map(x=>x.id);
 assert.equal(ids.length,3);assert.equal(new Set(ids).size,3);
 assert.deepEqual(ids,[...level2.filter(g=>keys.includes(g.key)).flatMap(g=>g.tracks.map(x=>x.id)).filter((v,i,a)=>a.indexOf(v)===i)].sort((x,y)=>ids.indexOf(x)-ids.indexOf(y)));
 assert.equal(ids[0].startsWith('b'),true,'Jazz va antes que Rock en la lista');
 assert.equal(folderSelection(level2,[]).length,0);
 assert.equal(folderLabel(tracks[0],0),'Música › Rock');
});
