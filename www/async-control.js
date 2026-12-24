// A bounded wait for non-transactional tasks. Late results may be explicitly disposed.
export class TimeoutError extends Error{constructor(message='Operation timed out'){super(message);this.name='TimeoutError'}}
export class CancelledError extends Error{constructor(message='Operation cancelled'){super(message);this.name='AbortError'}}
export function deadline(task,ms,message,{signal,onLateResolve}={}){
 return new Promise((resolve,reject)=>{
  let ended=false,timer;
  const finish=(fn,value)=>{if(ended)return false;ended=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);fn(value);return true};
  const abort=()=>finish(reject,new CancelledError());
  if(signal?.aborted){abort();Promise.resolve(task).then(value=>onLateResolve?.(value),()=>{}).catch(()=>{});return}
  signal?.addEventListener('abort',abort,{once:true});
  timer=setTimeout(()=>finish(reject,new TimeoutError(message)),ms);
  Promise.resolve(task).then(value=>{if(!finish(resolve,value))Promise.resolve().then(()=>onLateResolve?.(value)).catch(()=>{})},e=>finish(reject,e));
 })
}
