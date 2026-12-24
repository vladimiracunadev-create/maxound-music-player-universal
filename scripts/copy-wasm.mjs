import {copyFile} from 'node:fs/promises';
await copyFile('target/wasm32-unknown-unknown/release/maxound_wasm.wasm','www/dsp.wasm');
console.log('Curvas DSP Rust copiadas a www/dsp.wasm');
