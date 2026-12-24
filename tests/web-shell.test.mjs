import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {setLanguage,t} from '../www/i18n.js';
const www=new URL('../www/',import.meta.url);
const shell=async()=>{const sw=await readFile(new URL('sw.js',www),'utf8');return new Set(JSON.parse(sw.match(/SHELL=(\[[^\]]*\])/)[1].replace(/'/g,'"')).map(p=>p.replace(/^\.\//,'')))};

test('service worker precaches every web file and every relative module import',async()=>{
 const cached=await shell(),files=await readdir(www);
 for(const f of files)if(f!=='sw.js')assert.ok(cached.has(f),'SHELL missing '+f);
 for(const f of files.filter(f=>f.endsWith('.js')))for(const m of (await readFile(new URL(f,www),'utf8')).matchAll(/\bfrom\s*'\.\/([^']+)'/g))assert.ok(cached.has(m[1]),f+' imports '+m[1]+' outside SHELL');
});
test('every static data-i18n string has an English translation',async()=>{
 const html=await readFile(new URL('index.html',www),'utf8');setLanguage('en');
 try{for(const [,key] of html.matchAll(/data-i18n(?:-[a-z-]+)?="([^"]+)"/g))if(/[a-záéíóúñ]{2}/i.test(key))assert.notEqual(t(key),key,'untranslated: '+key)}finally{setLanguage('es')}
});
test('CSP allows the WebAssembly DSP and local blob media, and blocks plugins',async()=>{
 const html=await readFile(new URL('index.html',www),'utf8'),csp=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
 assert.ok(csp,'CSP meta present');
 const wasm=await readFile(new URL('wasm-dsp.js',www),'utf8');
 if(/WebAssembly\.instantiate/.test(wasm))assert.match(csp,/script-src[^;]*'wasm-unsafe-eval'/);
 assert.match(csp,/img-src[^;]*blob:/);assert.match(csp,/media-src[^;]*blob:/);assert.match(csp,/object-src 'none'/);
 assert.match(csp,/connect-src[^;]*ipc:/,'Tauri IPC must remain reachable');
});

test('dev server: MIME types, HEAD, method and traversal guards',async t=>{
 const child=spawn(process.execPath,[fileURLToPath(new URL('../scripts/serve.mjs',import.meta.url))],{env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']});
 t.after(()=>child.kill());
 const [line]=await once(child.stdout,'data');const origin=String(line).match(/http:\/\/localhost:\d+/)[0];
 let r=await fetch(origin+'/');assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/text\/html/);assert.match(await r.text(),/<html/);
 r=await fetch(origin+'/dsp.wasm');assert.equal(r.headers.get('content-type'),'application/wasm');await r.arrayBuffer();
 r=await fetch(origin+'/app.js',{method:'HEAD'});assert.equal(r.status,200);assert.ok(Number(r.headers.get('content-length'))>0);assert.equal((await r.arrayBuffer()).byteLength,0);
 r=await fetch(origin+'/app.js',{method:'POST'});assert.equal(r.status,405);assert.equal(r.headers.get('allow'),'GET, HEAD');await r.text();
 for(const p of ['/%2e%2e/package.json','/..%2fpackage.json','/%2e%2e%2f%2e%2e%2fetc%2fpasswd','/missing.js']){r=await fetch(origin+p);assert.equal(r.status,404,p);await r.text()}
 r=await fetch(origin+'/%E0%A4%A');assert.equal(r.status,400);await r.text();
});
