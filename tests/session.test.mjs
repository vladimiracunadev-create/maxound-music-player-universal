import test from 'node:test';
import assert from 'node:assert/strict';
import { SessionClock, formatSession, loadSession, saveSession, SESSION_STORAGE_KEY } from '../www/session.js';
import { Engine } from '../www/engine.js';

const setup = (elapsedMs=0) => {
  let time=0;
  const clock=new SessionClock({elapsedMs,now:()=>time});
  return {clock, wait:ms=>{time+=ms}};
};
test('starts at zero, waits for confirmed playback',()=>{
  const {clock,wait}=setup();
  wait(60000);assert.equal(clock.elapsed(),0);
  clock.setPlaying(true);wait(8000);assert.equal(clock.elapsed(),8000);
});
test('two distinct tracks and a playlist change retain the total',()=>{
  const {clock,wait}=setup();
  clock.setPlaying(true);wait(180000);
  clock.setPlaying(false);wait(500); // track transition
  clock.setPlaying(true);wait(240000);
  clock.setPlaying(false);wait(1000); // change playlist
  clock.setPlaying(true);wait(60000);
  assert.equal(formatSession(clock.elapsed()),'00:08:00');
});
test('pause excludes interval and resume continues',()=>{
  const {clock,wait}=setup();
  clock.setPlaying(true);wait(15000);clock.setPlaying(false);
  wait(120000);assert.equal(clock.elapsed(),15000);
  clock.setPlaying(true);wait(5000);assert.equal(clock.elapsed(),20000);
});
test('repeated same-state reports do not reset or double count',()=>{
  const {clock,wait}=setup();
  clock.setPlaying(true);wait(500);clock.setPlaying(true);wait(500);
  clock.setPlaying(false);clock.setPlaying(false);wait(2000);
  assert.equal(clock.elapsed(),1000);
});
test('delayed display update does not lose time or require tick count',()=>{
  const {clock,wait}=setup();
  clock.setPlaying(true);wait(120*60*1000);
  assert.equal(formatSession(clock.elapsed()),'02:00:00');
});
test('reset during playback immediately begins next session',()=>{
  const {clock,wait}=setup();
  clock.setPlaying(true);wait(8000);clock.reset();
  assert.equal(clock.elapsed(),0);assert.equal(clock.running,true);
  wait(3000);assert.equal(clock.elapsed(),3000);
});
test('reset while paused stays at zero until play resumes',()=>{
  const {clock,wait}=setup(30000);
  clock.reset();wait(10000);assert.equal(clock.elapsed(),0);
  assert.equal(clock.running,false);clock.setPlaying(true);wait(2000);
  assert.equal(clock.elapsed(),2000);
});
test('restore snapshot retains elapsed but not unattended closed time',()=>{
  const {clock,wait}=setup();
  clock.setPlaying(true);wait(21500);
  const store=new Map();
  const storage={setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)};
  assert.ok(saveSession(storage,clock));
  const {clock:restored,wait:wait2}=setup(loadSession(storage));
  wait2(90000);assert.equal(restored.elapsed(),21500);
  restored.setPlaying(true);wait2(8500);assert.equal(restored.elapsed(),30000);
  restored.reset();assert.ok(saveSession(storage,restored));
  assert.equal(loadSession(storage),0);
});
test('invalid local storage does not affect player',()=>{
  assert.equal(loadSession(undefined),0);
  assert.equal(loadSession({getItem:()=>'{bad'}),0);
  assert.equal(loadSession({getItem:()=>JSON.stringify({version:1,elapsedMs:-10})}),0);
  assert.equal(saveSession(undefined,new SessionClock()),false);
  assert.equal(SESSION_STORAGE_KEY,'maxound-session-clock-v1');
});
test('hours do not wrap at 24 and formatting truncates fractional seconds',()=>{
  assert.equal(formatSession(3661999),'01:01:01');
  assert.equal(formatSession(25*3600*1000),'25:00:00');
  assert.equal(formatSession(NaN),'00:00:00');
});
class FakeAudio extends EventTarget {
  constructor(){super();this.currentTime=0;this.duration=400;this.readyState=4;this.paused=true;this.ended=false;this.currentSrc='mock';this.src='mock'}
  emit(event){this.dispatchEvent(new Event(event))}
  pause(){this.paused=true;this.emit('pause')}
}
test('actual audio events: play request, playing, pause, buffering and seek',()=>{
  const {clock,wait}=setup();
  const audio=new FakeAudio();
  const events={time:()=>{},playing:()=>{},audible:p=>clock.setPlaying(p),ended:()=>{},error:()=>{}};
  const engine=new Engine(audio,events);engine.decks[0].track={id:"fixture",title:"Fixture"};
  audio.paused=false;audio.emit('play');wait(1000);assert.equal(clock.elapsed(),0);
  audio.emit('playing');wait(4000);
  audio.emit('waiting');wait(10000);assert.equal(clock.elapsed(),4000);
  audio.emit('playing');wait(1000);
  audio.emit('seeking');audio.currentTime=250;wait(1000);audio.emit('seeked');wait(1000);
  audio.pause();assert.equal(clock.elapsed(),6000);
  wait(5000);audio.paused=false;audio.emit('playing');wait(2000);assert.equal(clock.elapsed(),8000);
  audio.emit('ended');wait(3000);assert.equal(clock.elapsed(),8000);
});
