import test from 'node:test';
import assert from 'node:assert/strict';
import {mixSettings,overlapSeconds,fadeGains,gainCurves,detectEdgeSilence,canAnalyze} from '../www/mixing.js';
import {Engine} from '../www/engine.js';
import {SessionClock} from '../www/session.js';

test('options validated and default normal preserves old playback',()=>{
  assert.equal(mixSettings().mode,'normal');
  assert.equal(mixSettings({mode:'broken',seconds:400}).seconds,20);
  assert.equal(mixSettings({mode:'broken'}).mode,'normal');
  assert.equal(mixSettings(null).mode,'normal');
});
test('crossfade overlap is bounded by both track sizes',()=>{
  assert.equal(overlapSeconds({mode:'crossfade',seconds:8},120,180),8);
  assert.equal(overlapSeconds({mode:'crossfade',seconds:20},4,6),2);
  assert.equal(overlapSeconds({mode:'gapless'},100,100),0);
  assert.equal(overlapSeconds({mode:'crossfade'},Infinity,30),0);
});
test('gain curves fade in and out without coherent amplitude boost',()=>{
  for(const curve of ['linear','smooth']){
    for(const p of [0,.1,.5,.9,1]){
      const [a,b]=fadeGains(p,curve);assert.ok(a>=0&&a<=1&&b>=0&&b<=1);
      assert.ok(Math.abs(a+b-1)<1e-8);
    }
    assert.deepEqual(fadeGains(0,curve),[1,0]);
    assert.deepEqual(fadeGains(1,curve),[0,1]);
    const [a,b]=gainCurves(.5,curve);
    assert.equal(a[0],.5);assert.equal(b[0],.5);assert.equal(a.at(-1),0);assert.equal(b.at(-1),1);
  }
});
test('silence detection trims only boundaries, not internal breaks',()=>{
  const rate=1000,c=new Float32Array(6000);
  c.fill(.3,1000,2500);c.fill(.3,3500,5000);
  const b=detectEdgeSilence([c],rate,{thresholdDb:-55,minSilence:.3});
  assert.ok(Math.abs(b.start-.94)<.025);
  assert.ok(Math.abs(b.end-5.06)<.025);
});
test('quiet interval in only one stereo channel does not remove audible material',()=>{
  const a=new Float32Array(4000),b=new Float32Array(4000);b.fill(.1);
  assert.deepEqual(detectEdgeSilence([a,b],1000),{start:0,end:4});
});
test('short silence and fully silent files remain intact',()=>{
  const a=new Float32Array(4000);a.fill(.4,100,3900);
  assert.deepEqual(detectEdgeSilence([a],1000,{minSilence:.3}),{start:0,end:4});
  assert.deepEqual(detectEdgeSilence([new Float32Array(4000)],1000),{start:0,end:4});
});
test('analysis guards memory and duration',()=>{
  assert.ok(canAnalyze({duration:180,size:1024*1024}));
  assert.equal(canAnalyze({duration:3600,size:1024*1024}),false);
  assert.equal(canAnalyze({duration:180,size:30*1024*1024}),false);
  assert.equal(canAnalyze({duration:0,size:0}),false);
});
class FakeMedia extends EventTarget {
  constructor(){super();this.currentTime=0;this.duration=60;this.readyState=4;this.paused=true;this.ended=false;this.src='';this.volume=1}
  get currentSrc(){return this.src}
  emit(n){this.dispatchEvent(new Event(n))}
  load(){this.currentTime=0;this.ended=false;this.paused=true;if(this.src)this.emit('loadedmetadata')}
  removeAttribute(n){if(n==='src')this.src=''}
  async play(){this.paused=false;this.ended=false;this.emit('play');this.emit('playing')}
  pause(){if(!this.paused){this.paused=true;this.emit('pause')}}
}
const param=()=>({value:1,cancelScheduledValues(){},setValueAtTime(v){this.value=v},setValueCurveAtTime(v){this.curve=[...v];this.value=v.at(-1)}});
const node=()=>({gain:param(),frequency:{value:0},Q:{value:0},connect(){}});
class FakeContext{
  constructor(){this.currentTime=0;this.destination=node()}
  createGain(){return node()}
  createBiquadFilter(){return node()}
  createMediaElementSource(){return node()}
  async resume(){}
}
function fixture(){
  let time=0;const clock=new SessionClock({now:()=>time});const transitions=[],mixes=[],ended=[],errors=[];
  const t1={id:'a',title:'A',source:'web',duration:60,size:100},t2={id:'b',title:'B',source:'web',duration:60,size:100};
  const e=new Engine(new FakeMedia(),{
    time:()=>{},playing:()=>{},audible:p=>clock.setPlaying(p),ended:()=>ended.push(true),
    transition:(track,token)=>transitions.push([track.id,token]),mix:d=>mixes.push(d),error:e=>errors.push(e)
  },{makeAudio:()=>new FakeMedia(),mediaGet:async()=>({blob:new Blob(['audio'])}),makeUrl:()=>Math.random().toString(),revokeUrl:()=>{},analyze:async()=>null});
  return {e,t1,t2,clock,transitions,mixes,ended,errors,wait:ms=>{time+=ms}};
}
test('two genuine active decks, pause both, clock counts only once, complete mix',async()=>{
  const orig=globalThis.AudioContext;globalThis.AudioContext=FakeContext;
  const {e,t1,t2,clock,transitions,mixes,ended,wait}=fixture();
  try{
    e.setMix({mode:'crossfade',seconds:6});
    await e.load(t1);await e.play();await e.prepareNext(t2,1);
    wait(54000);e.audio.currentTime=54;
    const old=e.audio;
    await e.beginTransition(6);
    assert.equal(e.audio===old,false);assert.equal(e.audio.paused,false);assert.equal(old.paused,false);
    assert.ok(e.fade);assert.deepEqual(transitions,[['b',1]]);
    assert.equal(mixes.at(-1).to.id,'b');
    assert.equal(e.fade.out.node.gain.curve[0],1);assert.equal(e.fade.in.node.gain.curve.at(-1),1);
    wait(3000);old.currentTime=57;e.audio.currentTime=3;
    assert.equal(clock.elapsed(),57000);
    await e.pause();assert.equal(old.paused,true);assert.equal(e.audio.paused,true);
    wait(5000);assert.equal(clock.elapsed(),57000);
    await e.play();wait(3000);old.currentTime=60;e.audio.currentTime=6;e.tick();
    assert.equal(e.fade,null);assert.equal(old.src,'');assert.equal(ended.length,0);
    assert.equal(clock.elapsed(),60000);
    assert.equal(e.audio.paused,false);
  }finally{await e.stop();globalThis.AudioContext=orig}
});
test('gapless-preload mode starts second only at end, no simultaneous deck',async()=>{
  const {e,t1,t2,transitions,ended}=fixture();
  try{
    e.setMix({mode:'gapless'});await e.load(t1);await e.play();await e.prepareNext(t2,1);
    assert.equal(e.prepared.deck.audio.paused,true);
    const old=e.audio;old.currentTime=60;old.ended=true;old.paused=true;
    await e.beginTransition(0);
    assert.equal(e.fade,null);assert.equal(old.src,'');assert.equal(e.audio.paused,false);
    assert.deepEqual(transitions,[['b',1]]);assert.equal(ended.length,0);
  }finally{await e.stop()}
});
test('manual seek during overlap ends outgoing deck and keeps incoming',async()=>{
  const orig=globalThis.AudioContext;globalThis.AudioContext=FakeContext;
  const {e,t1,t2}=fixture();
  try{
    e.setMix({mode:'crossfade',seconds:6});await e.load(t1);await e.play();await e.prepareNext(t2,1);
    e.audio.currentTime=54;const old=e.audio;await e.beginTransition(6);
    await e.seek(20);assert.equal(e.fade,null);assert.equal(old.src,'');assert.equal(e.audio.currentTime,20);
  }finally{await e.stop();globalThis.AudioContext=orig}
});
test('normal mode does not allocate a second audio deck or preload',async()=>{
  const {e,t1,t2}=fixture();
  try{await e.load(t1);await e.play();await e.prepareNext(t2,1);assert.equal(e.decks.length,1);assert.equal(e.prepared,null)}
  finally{await e.stop()}
});
test('switching queue invalidates prepared source and frees blob URL',async()=>{
  const {e,t1,t2}=fixture();
  try{e.setMix({mode:'gapless'});await e.load(t1);await e.play();await e.prepareNext(t2,1);const standby=e.prepared.deck.audio;e.invalidatePrepared();assert.equal(standby.src,'');assert.equal(e.prepared,null)}
  finally{await e.stop()}
});
test('tick initiates the automatic transition only near the configured overlap',async()=>{
  const orig=globalThis.AudioContext;globalThis.AudioContext=FakeContext;
  const {e,t1,t2,transitions}=fixture();
  try{
    e.setMix({mode:'crossfade',seconds:6});await e.load(t1);await e.play();await e.prepareNext(t2,1);
    e.audio.currentTime=53;e.tick();await Promise.resolve();assert.equal(transitions.length,0);
    e.audio.currentTime=54.2;e.tick();await new Promise(r=>setImmediate(r));
    assert.equal(transitions.length,1);assert.ok(e.fade.duration<=6);
  }finally{await e.stop();globalThis.AudioContext=orig}
});

test('hung incoming deck recovers outgoing playback and clears transition lock',async()=>{
  const orig=globalThis.AudioContext;globalThis.AudioContext=FakeContext;
  const {e,t1,t2,transitions}=fixture();
  try{
    e.timeout=25;e.setMix({mode:'crossfade',seconds:6});await e.load(t1);await e.play();await e.prepareNext(t2,1);
    const old=e.audio, incoming=e.prepared.deck.audio;old.currentTime=54;
    incoming.play=()=>new Promise(()=>{});
    await e.beginTransition(6);
    assert.equal(e.transitioning,false);assert.equal(e.pendingTransition,null);assert.equal(e.fade,null);assert.equal(e.failedToken,1);
    assert.equal(e.audio,old);assert.equal(old.paused,false);assert.equal(incoming.src,'');assert.deepEqual(transitions,[]);
    await e.load(t2);incoming.play=FakeMedia.prototype.play;await e.play();assert.equal(e.audio.paused,false);
  }finally{await e.stop();globalThis.AudioContext=orig}
});
test('pause during an unanswered crossfade cancels the pending transition',async()=>{
  const orig=globalThis.AudioContext;globalThis.AudioContext=FakeContext;
  const {e,t1,t2}=fixture();
  try{
    e.timeout=25;e.setMix({mode:'crossfade',seconds:6});await e.load(t1);await e.play();await e.prepareNext(t2,1);
    const old=e.audio,incoming=e.prepared.deck.audio;old.currentTime=54;incoming.play=()=>new Promise(()=>{});
    const pending=e.beginTransition(6);await e.pause();assert.equal(e.transitioning,false);assert.equal(incoming.src,'');assert.equal(old.paused,true);
    await pending;await e.play();assert.equal(old.paused,false);assert.equal(e.fade,null)
  }finally{await e.stop();globalThis.AudioContext=orig}
});
test('a load stopped while waiting for media cannot install a stale source',async()=>{
  const {e,t1,t2}=fixture();
  try{
    let finish;const get=e.mediaGet;e.mediaGet=()=>new Promise(r=>finish=r);e.timeout=50;
    const pending=e.load(t1);const result=pending.catch(x=>x);
    await new Promise(r=>setImmediate(r));await e.stop();finish({blob:new Blob(['audio'])});
    assert.equal((await result).name,'AbortError');assert.equal(e.audio.src,'');
    e.mediaGet=get;await e.load(t2);await e.play();assert.equal(e.audio.paused,false)
  }finally{await e.stop()}
});
