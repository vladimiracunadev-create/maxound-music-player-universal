import test from 'node:test';
import assert from 'node:assert/strict';
import {measureLoudness,gainDb,albumMean,trackGain,albumLevels,fromReplayGain,canMeasure} from '../www/loudness.js';
import {mixSettings,DEFAULT_MIX} from '../www/mixing.js';
const sine=(rate,hz,amp,secs)=>{const a=new Float32Array(Math.round(rate*secs));for(let i=0;i<a.length;i++)a[i]=amp*Math.sin(2*Math.PI*hz*i/rate);return a};
test('EBU Tech 3341: seno de 1 kHz a -23 dBFS mide -23 LUFS',()=>{
  for(const rate of [8000,16000,44100,48000]){const s=sine(rate,997,10**(-23/20),20);const m=measureLoudness([s,s],rate);assert.ok(Math.abs(m.lufs+23)<.15,rate+' Hz: '+m.lufs);assert.ok(Math.abs(m.peak+23)<.05)}
});
test('mono cuenta igual que el mismo audio en estéreo',()=>{const s=sine(16000,997,.3,10);assert.ok(Math.abs(measureLoudness([s],16000).lufs-measureLoudness([s,s],16000).lufs)<1e-9)});
test('silencio y fragmentos cortos no tienen sonoridad',()=>{assert.equal(measureLoudness([new Float32Array(80000)],16000),null);assert.equal(measureLoudness([sine(16000,997,.5,.2)],16000),null)});
test('la ganancia baja lo fuerte y protege los picos al subir',()=>{
  assert.equal(gainDb(-8,0,-14),-6);
  assert.equal(gainDb(-20,-3,-14),2);
  assert.equal(gainDb(-40,-30,-14),6);
  assert.equal(gainDb(NaN,0),0);
});
test('modo álbum usa la media de energía del disco',()=>{
  assert.ok(Math.abs(albumMean([-10,-20])+12.596)<.01);
  const a={album:'Disco',artist:'X',loudness:{lufs:-10,peak:-1}},b={album:'Disco',artist:'X',loudness:{lufs:-20,peak:-10}};
  const albums=albumLevels([a,b]);
  const db=g=>20*Math.log10(g);
  assert.ok(Math.abs(db(trackGain(a,{normalize:'track',targetLufs:-14},albums))+4)<1e-9);
  assert.ok(Math.abs(db(trackGain(a,{normalize:'album',targetLufs:-14},albums))+1.404)<.01);
  assert.equal(trackGain(a,{normalize:'off'},albums),1);
  assert.equal(trackGain({title:'sin medir'},{normalize:'track'},albums),1);
});
test('ReplayGain: -18 LUFS de referencia',()=>{assert.deepEqual(fromReplayGain({rgTrackGain:'-6.50 dB',rgTrackPeak:'1.0'}),{lufs:-11.5,peak:.5,source:'tag'});assert.equal(fromReplayGain({}),null)});
test('normalización activa por defecto y validada',()=>{
  assert.equal(DEFAULT_MIX.normalize,'track');assert.equal(mixSettings({}).normalize,'track');assert.equal(mixSettings({}).targetLufs,-14);
  assert.equal(mixSettings({normalize:'album',targetLufs:-18}).normalize,'album');assert.equal(mixSettings({normalize:'raro',targetLufs:3}).normalize,'track');assert.equal(mixSettings({targetLufs:3}).targetLufs,-14);
  assert.equal(canMeasure({duration:200},5e6),true);assert.equal(canMeasure({duration:200},2e8),false);
});
