// On the web, use the same Rust gain curves when WebAssembly is available.
// WebAudio still supplies playback, decoding, scheduling and EQ. JS remains a fallback.
let dsp=null;
export async function loadRustCurves(){
  if(dsp||!globalThis.WebAssembly)return Boolean(dsp);
  try{
    const response=await fetch(new URL('./dsp.wasm',import.meta.url));
    if(!response.ok)return false;
    const instance=await WebAssembly.instantiate(await response.arrayBuffer());
    const exports=instance.instance.exports;
    if(typeof exports.gain_in!=='function'||typeof exports.gain_out!=='function')return false;
    dsp=exports;return true;
  }catch{return false}
}
export function rustGains(progress,curve){
  if(!dsp)return null;
  const smooth=curve==='smooth'?1:0;
  return [dsp.gain_out(progress,smooth),dsp.gain_in(progress,smooth)];
}
