import test from 'node:test';
import assert from 'node:assert/strict';
import {deadline} from '../www/async-control.js';
import {ScreenAwake} from '../www/screen-awake.js';
import {database} from '../www/db.js';

test('bounded operation rejects a never-resolved promise',async()=>{
 await assert.rejects(deadline(new Promise(()=>{}),15,'Timeout'),{name:'TimeoutError',message:'Timeout'});
});
test('cancelled operations reject immediately and dispose late results',async()=>{
 const controller=new AbortController();let finish,disposed=[];
 const task=new Promise(r=>finish=r);const waiting=deadline(task,500,'Timeout',{signal:controller.signal,onLateResolve:x=>disposed.push(x)});
 controller.abort();await assert.rejects(waiting,{name:'AbortError'});finish('stale');
 await new Promise(r=>setImmediate(r));assert.deepEqual(disposed,['stale']);
});
test('screen permission that never responds does not prevent switching off or retrying',async()=>{
 let finish,requests=0,releases=0;
 const w=new ScreenAwake({timeout:15,request:()=>++requests===1?new Promise(r=>finish=r):Promise.resolve({}),release:async()=>{releases++}});
 await w.update('always');assert.equal(w.state,'unavailable');await w.update('off');assert.equal(w.state,'off');
 finish({});await new Promise(r=>setImmediate(r));assert.equal(releases,1);
 await w.update('always',false,{retry:true});assert.equal(w.state,'active');await w.update('off');assert.equal(w.state,'off');
});
test('blocked IndexedDB open is not cached permanently; retry and version change recover',async()=>{
 let opens=0,closes=0;
 const old=globalThis.indexedDB;
 globalThis.indexedDB={open(){const r={};queueMicrotask(()=>{if(++opens===1)r.onblocked();else{r.result={close(){closes++}};r.onsuccess()}});return r}};
 try{
  await assert.rejects(database(),/Cierra otras pestañas/);
  const c=await database();assert.equal(opens,2);
  c.onversionchange();assert.equal(closes,1);const d=await database();assert.notEqual(d,c);assert.equal(opens,3);
 }finally{globalThis.indexedDB=old}
});
