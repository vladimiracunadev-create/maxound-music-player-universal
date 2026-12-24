import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fadeGains} from '../www/mixing.js';

test('WASM Rust curves match the web fallback',async()=>{
  const bytes=await readFile(new URL('../www/dsp.wasm',import.meta.url));
  const {instance}=await WebAssembly.instantiate(bytes);
  for(const smooth of [0,1])for(let i=0;i<=100;i++){
    const p=i/100;
    const [a,b]=fadeGains(p,smooth?'smooth':'linear');
    const wa=instance.exports.gain_out(p,smooth),wb=instance.exports.gain_in(p,smooth);
    assert.ok(Math.abs(wa-a)<1e-6);
    assert.ok(Math.abs(wb-b)<1e-6);
    assert.ok(Math.abs(wa+wb-1)<1e-6);
  }
});
test('Rust bridge only uses injected IPC with restricted store selection',async()=>{
  globalThis.__TAURI__={core:{invoke:async(command,args)=>({command,args})}};
  try{
    const {rustHost,nativeStore,rustInvoke}=await import('../www/rust-bridge.js?test');
    assert.equal(rustHost,true);assert.equal(nativeStore('playlists'),true);assert.equal(nativeStore('media'),false);
    assert.deepEqual(await rustInvoke('rust_seek',{seconds:42}),{command:'rust_seek',args:{seconds:42}});
  }finally{delete globalThis.__TAURI__}
});
