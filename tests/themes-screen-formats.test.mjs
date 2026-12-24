import test from 'node:test';
import assert from 'node:assert/strict';
import {THEMES,VISUALS,themeById,visualPrefs,visualType,visualFps} from '../www/themes.js';
import {preferences} from '../www/preferences.js';
import {ScreenAwake,wantsWake} from '../www/screen-awake.js';
import {bandsFromFFT,normalizeSignal} from '../www/visualizer.js';
import {AUDIO_EXTENSIONS,isAudioCandidate} from '../www/audio-formats.js';
test('themes remain independent of playback preferences and validate settings',()=>{
 assert.equal(THEMES.length,16);assert.equal(new Set(THEMES.map(x=>x.id)).size,16);
 for(const x of THEMES)assert.ok(VISUALS.some(v=>v.id===x.visual));
 const p=preferences({theme:'light',skin:'fractal',visualizer:'auto',keepScreen:'playing',visualQuality:'low',visualStrength:4,visualMotion:false,recordHistory:false});
 assert.equal(p.theme,'light');assert.equal(visualType(p),'fractal');assert.equal(p.visualStrength,1);assert.equal(p.visualMotion,false);assert.equal(p.recordHistory,false);assert.equal(visualFps(p.visualQuality),12);
 assert.equal(visualType({...p,visualizer:'wave'}),'wave');assert.equal(themeById('unknown').id,'classic');
 assert.equal(visualPrefs({keepScreen:'unknown'}).keepScreen,'off');
});
test('screen policy truth table, permission grant, pause, resume, hidden, off',async()=>{
 let visible=true,requests=0,releases=0;
 const w=new ScreenAwake({visible:()=>visible,request:async()=>{requests++;return{}},release:async()=>{releases++}});
 await w.update('playing',false);assert.equal(w.state,'standby');assert.equal(requests,0);
 await w.update('playing',true);assert.equal(w.state,'active');assert.equal(requests,1);
 await w.update('playing',true);assert.equal(requests,1);
 await w.update('playing',false);assert.equal(releases,1);assert.equal(w.state,'standby');
 await w.update('always',false);assert.equal(w.state,'active');assert.equal(requests,2);
 visible=false;await w.update();assert.equal(releases,2);
 visible=true;await w.update();assert.equal(requests,3);
 await w.update('off');assert.equal(w.state,'off');assert.equal(releases,3);
 assert.equal(wantsWake('always',false,true),true);assert.equal(wantsWake('playing',true,false),false);
});
test('screen denied is reported and retry succeeds; stale asynchronous grant released',async()=>{
 let fail=true,releases=0;
 const w=new ScreenAwake({request:async()=>{if(fail)throw Error('denied');return {}},release:async()=>{releases++}});
 await w.update('always');assert.equal(w.state,'unavailable');
 fail=false;await w.update('always',false,{retry:true});assert.equal(w.state,'active');
 await w.update('off');assert.equal(releases,1);
 let resolve;
 const other=new ScreenAwake({request:()=>new Promise(r=>resolve=r),release:async()=>{releases++}});
 const starting=other.update('always');await new Promise(r=>setImmediate(r));
 let off=other.update('off');resolve({});await starting;await off;assert.equal(other.state,'off');assert.equal(releases,2);
});
test('browser lock release event shown; manual retry reacquires',async()=>{
 let token;
 const w=new ScreenAwake({request:async()=>{token=new EventTarget();return token},release:async()=>{}});
 await w.update('playing',true);token.dispatchEvent(new Event('release'));assert.equal(w.state,'released');
 await w.update('playing',true,{retry:true});assert.equal(w.state,'active');
});
test('FFT frequency bands follow real bin values and reject invalid signal values',()=>{
 const bins=new Uint8Array(1024);bins[43]=255;
 const f=Array.from(bandsFromFFT(bins,48000,2048));
 assert.equal(f.length,32);assert.ok(f.slice(15,20).some(x=>x===1));assert.equal(f[0],0);
 assert.deepEqual(normalizeSignal({bands:[NaN,2,-1],wave:[-3,3,NaN],peak:5}),{bands:[0,1,0],wave:[-1,1,0],peak:1});
 assert.equal(normalizeSignal(null),null);
});
test('expanded file picker handles new extensions case-insensitively without promising decode',()=>{
 assert.ok(AUDIO_EXTENSIONS.length>=40);for(const ext of ['OPUS','WMA','WV','APE','CAF','WEBM','MP2'])assert.ok(isAudioCandidate({name:'track.'+ext,type:''}));
 assert.ok(isAudioCandidate({name:'unknown',type:'audio/custom'}));assert.equal(isAudioCandidate({name:'document.pdf',type:'application/pdf'}),false);
});
