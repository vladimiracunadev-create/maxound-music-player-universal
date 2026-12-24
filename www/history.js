// Per-visit history for WebAudio and the legacy mobile bridge.
// Playback position deltas are bounded by elapsed monotonic time; seeks are
// discontinuities, not listening. Each playing deck has its own visit key.
export class ListeningHistory{
 constructor({now=()=>performance.now(),date=()=>Date.now(),id=()=>crypto.randomUUID(),persist=async()=>{}}={}){
  this.now=now;this.date=date;this.id=id;this.persist=persist;this.enabled=true;this.visits=new Map();this.dirty=new Map();this.chain=Promise.resolve();
 }
 observe({key,track,position,playing,discontinuity=false,finished=false,source='web',rate=1}){
  if(!key||!track||!Number.isFinite(position)||!this.enabled)return;
  const now=this.now(),date=this.date();let v=this.visits.get(key);
  if(!v){v={position,at:now,playing:false,entry:null,rate:Number.isFinite(rate)&&rate>0?rate:1};this.visits.set(key,v)}
  const delta=(position-v.position)*1000/Math.max(.01,v.rate||1),wall=Math.max(0,now-v.at);
  // Reject forward/backward jumps. Allow small event/decoder jitter, but never
  // inflate duration to the skipped media time. If background snapshots resume,
  // only media advancement during the last confirmed playing interval counts.
  if(v.playing&&!discontinuity&&delta>0&&delta<=wall+350){
   if(!v.entry)v.entry={id:this.id(),trackId:track.id,title:track.title||'',artist:track.artist||'',album:track.album||'',startedAt:Math.max(0,date-Math.min(delta,wall)),lastAt:date,elapsedMs:0,source};
   v.entry.elapsedMs+=Math.min(delta,wall+100);v.entry.lastAt=date;
   this.dirty.set(v.entry.id,{...v.entry});
  }
  v.position=position;v.at=now;v.rate=Number.isFinite(rate)&&rate>0?rate:1;v.playing=!!playing&&!finished;
  if(finished)this.visits.delete(key);
 }
 setEnabled(enabled){this.enabled=!!enabled;this.visits.clear()}
 flush(){
  this.chain=this.chain.catch(()=>{}).then(async()=>{
   const records=[...this.dirty.values()];this.dirty.clear();
   try{if(records.length)await this.persist(records)}
   catch(e){for(const r of records){if(!this.dirty.has(r.id))this.dirty.set(r.id,r)}throw e}
  });return this.chain;
 }
 async clear(remove){
  // Serialize with in-flight writes. Resume with fresh baselines/IDs.
  const was=this.enabled;this.enabled=false;this.visits.clear();this.dirty.clear();
  try{await this.chain.catch(()=>{});this.dirty.clear();await remove()}finally{this.enabled=was}
 }
}
