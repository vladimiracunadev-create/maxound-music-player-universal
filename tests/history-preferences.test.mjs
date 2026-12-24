import test from 'node:test';
import assert from 'node:assert/strict';
import {ListeningHistory} from '../www/history.js';
import {preferences,DEFAULT_PREFERENCES} from '../www/preferences.js';
import {setLanguage,t,L} from '../www/i18n.js';
function fixture(){
 let now=0,seq=0;const records=new Map();
 const H=new ListeningHistory({now:()=>now,date:()=>100000+now,id:()=>String(++seq),persist:async rows=>{for(const r of rows)records.set(r.id,r)}});
 const tick=ms=>now+=ms;
 const sample=(key,position,playing,extra={})=>H.observe({key,track:{id:key,title:'Track '+key},position,playing,...extra});
 return {H,tick,sample,records};
}
test('pause/resume and seeks do not inflate actual time; same visit',async()=>{
 const {H,tick,sample,records}=fixture();
 sample('a',0,true);tick(5000);sample('a',5,false);
 tick(10000);sample('a',5,true);tick(1000);sample('a',6,true);
 sample('a',300,true,{discontinuity:true});tick(2000);sample('a',302,false,{finished:true});
 await H.flush();assert.equal(records.size,1);assert.equal([...records.values()][0].elapsedMs,8000);
});
test('crossfade credits each independent deck, without attributing a seek or preloaded track',async()=>{
 const {H,tick,sample,records}=fixture();
 sample('a',0,true);sample('b',0,false);tick(7000);sample('a',7,true);sample('b',0,true);
 tick(3000);sample('a',10,false,{finished:true});sample('b',3,true);
 tick(7000);sample('b',10,false,{finished:true});await H.flush();
 assert.deepEqual([...records.values()].map(r=>r.elapsedMs),[10000,10000]);
});
test('unannounced media jumps are rejected and disabled history does not record',async()=>{
 const {H,tick,sample,records}=fixture();
 sample('a',0,true);tick(1000);sample('a',100,true);tick(1000);sample('a',101,true);
 H.setEnabled(false);tick(5000);sample('a',106,true);await H.flush();assert.equal([...records.values()][0].elapsedMs,1000);
 H.setEnabled(true);sample('a',106,true);tick(1000);sample('a',107,false);await H.flush();assert.equal(records.size,2);
});
test('clear waits for pending writes, and starts fresh without resurrecting deleted records',async()=>{
 const {H,tick,sample,records}=fixture();
 sample('a',0,true);tick(1000);sample('a',1,true);const pending=H.flush();
 await H.clear(async()=>records.clear());await pending;assert.equal(records.size,0);
 sample('a',1,true);tick(1000);sample('a',2,false);await H.flush();assert.equal(records.size,1);assert.equal([...records.values()][0].elapsedMs,1000);
});
test('preferences validate stored values, preserve intentional false flags and language switches',()=>{
 assert.deepEqual(preferences(null),DEFAULT_PREFERENCES);
 assert.deepEqual(preferences({language:'fr',theme:'bad',recordHistory:false,rememberPosition:false,showSession:false}),{...DEFAULT_PREFERENCES,recordHistory:false,rememberPosition:false,showSession:false});
 assert.equal(preferences({language:'en',theme:'light'}).theme,'light');
 setLanguage('en');assert.equal(t('Configuración'),'Settings');assert.equal(L('Hola','Hello'),'Hello');
 setLanguage('es');assert.equal(t('Configuración'),'Configuración');
});
