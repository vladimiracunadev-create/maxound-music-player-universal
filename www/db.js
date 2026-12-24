import {rustHost,rustInvoke,nativeStore} from './rust-bridge.js';
const name='maxound-library-v1';let instance;
export function database(){
 if(instance)return instance;
 let attempt;
 attempt=new Promise((resolve,reject)=>{
  let settled=false,r;
  const finish=(fn,value)=>{if(settled)return;settled=true;clearTimeout(timer);fn(value)};
  const timer=setTimeout(()=>finish(reject,new Error('La base local no respondió. Cierra otras pestañas y reintenta.')),12000);
  try{r=indexedDB.open(name,2)}catch(e){finish(reject,e);return}
  r.onupgradeneeded=()=>{if(settled){try{r.transaction.abort()}catch{}return}for(const s of ['tracks','media','covers','playlists','settings','history'])if(!r.result.objectStoreNames.contains(s)){const store=r.result.createObjectStore(s,{keyPath:'id'});if(s==='history')store.createIndex('startedAt','startedAt')}};
  r.onsuccess=()=>{const connection=r.result;if(settled){connection.close();return}connection.onversionchange=()=>{connection.close();if(instance===attempt)instance=null};connection.onclose=()=>{if(instance===attempt)instance=null};finish(resolve,connection)};
  r.onerror=()=>finish(reject,r.error||new Error('No se pudo abrir la base local.'));
  r.onblocked=()=>finish(reject,new Error('Cierra otras pestañas de Maxound y pulsa Reintentar inicio.'));
 });
 instance=attempt;attempt.catch(()=>{if(instance===attempt)instance=null});return attempt
}
async function transaction(stores,mode,work,{timeout=30000}={}){
 const db=await database();
 return new Promise((resolve,reject)=>{
  let tx,settled=false,timer;
  const finish=(fn,v)=>{if(settled)return;settled=true;clearTimeout(timer);fn(v)};
  try{
   tx=db.transaction(stores,mode);
   const result=work(tx);
   tx.oncomplete=()=>finish(resolve,result?.());
   tx.onerror=()=>finish(reject,tx.error||new Error('Error de almacenamiento local.'));
   tx.onabort=()=>finish(reject,tx.error||new Error('Transacción cancelada.'));
   timer=setTimeout(()=>{try{tx.abort()}catch{}finish(reject,new Error('El almacenamiento local no respondió. Reintenta la operación.'))},timeout);
  }catch(e){try{tx?.abort()}catch{}finish(reject,e)}
 })
}
async function operate(store,mode,operation){return transaction(store,mode,tx=>{const req=operation(tx.objectStore(store));return ()=>req.result})}
export const all=store=>nativeStore(store)?rustInvoke('rust_kv_all',{store}):rustHost&&store==='tracks'?rustInvoke('rust_index'):operate(store,'readonly',s=>s.getAll());
export const get=(store,id)=>nativeStore(store)?rustInvoke('rust_kv_get',{store,id}):operate(store,'readonly',s=>s.get(id));
export const put=(store,value)=>nativeStore(store)?rustInvoke('rust_kv_put',{store,id:value.id,value}):rustHost&&store==='tracks'&&value.source==='rust'?rustInvoke('rust_update_track',{track:value}):operate(store,'readwrite',s=>s.put(value));
export const remove=(store,id)=>nativeStore(store)?rustInvoke('rust_kv_remove',{store,id}):operate(store,'readwrite',s=>s.delete(id));
export async function saveTrack(track,blob,coverBlob){return transaction(['tracks','media','covers'],'readwrite',tx=>{tx.objectStore('tracks').put(track);if(blob)tx.objectStore('media').put({id:track.id,blob});if(coverBlob)tx.objectStore('covers').put({id:track.id,blob:coverBlob})},{timeout:180000})}
export async function deleteTrack(id){if(rustHost&&id.startsWith('rust:')){await rustInvoke('rust_remove_track',{id});await operate('covers','readwrite',s=>s.delete(id)).catch(()=>{});return}return transaction(['tracks','media','covers'],'readwrite',tx=>{for(const s of ['tracks','media','covers'])tx.objectStore(s).delete(id)})}
export async function historyPut(records){if(rustHost)throw new Error('Rust owns desktop playback history');return transaction('history','readwrite',tx=>{for(const r of records)tx.objectStore('history').put(r)})}
export async function historyPage({offset=0,limit=50,query=''}={}){
 if(rustHost)return rustInvoke('rust_history_page',{offset,limit,query});
 const q=query.trim().toLocaleLowerCase();
 return transaction('history','readonly',tx=>{const req=tx.objectStore('history').index('startedAt').openCursor(null,'prev');let total=0,rows=[];
 req.onsuccess=()=>{const c=req.result;if(!c)return;const r=c.value;if([r.title,r.artist,r.album].join(' ').toLocaleLowerCase().includes(q)){if(total>=offset&&rows.length<limit)rows.push(r);total++}c.continue()};return()=>({rows,total})})
}
export async function clearHistory(){if(rustHost)return rustInvoke('rust_history_clear');return operate('history','readwrite',s=>s.clear())}
