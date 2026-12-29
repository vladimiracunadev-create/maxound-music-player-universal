import {readdir,readFile,access} from 'node:fs/promises';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));const problems=[];const exists=p=>access(p).then(()=>true,()=>false);
for(const base of ['www','scripts','tests'])for(const f of await readdir(base)){if(/\.(mjs|js)$/.test(f)){const r=spawnSync(process.execPath,['--check',base+'/'+f],{stdio:'inherit'});if(r.status!==0)process.exit(r.status||1)}}
const manifest=JSON.parse(await readFile('www/manifest.json','utf8'));for(const p of ['package.json','capacitor.config.json'])JSON.parse(await readFile(p,'utf8'));
// Offline shell: every served file and every relative import must be precached by sw.js.
const sw=await readFile('www/sw.js','utf8'),shell=new Set(JSON.parse(sw.match(/SHELL=(\[[^\]]*\])/)[1].replace(/'/g,'"')).map(p=>p.replace(/^\.\//,'')));
for(const f of await readdir('www'))if(f!=='sw.js'&&!shell.has(f))problems.push('sw.js SHELL no incluye www/'+f);
for(const f of shell)if(f&&!await exists('www/'+f))problems.push('sw.js SHELL referencia un archivo inexistente: '+f);
for(const f of (await readdir('www')).filter(f=>f.endsWith('.js'))){const src=await readFile('www/'+f,'utf8');for(const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|new URL\(\s*)'(\.\/[^']+)'/g)){const target=m[1].replace(/^\.\//,'').replace(/[?#].*$/,'');if(!await exists('www/'+target))problems.push(f+' importa un archivo inexistente: '+target);else if(!shell.has(target))problems.push(f+' usa '+target+' pero sw.js no lo precarga')}}
const html=await readFile('www/index.html','utf8');for(const m of html.matchAll(/\b(?:src|href)="([^":#?]+)"/g))if(!await exists('www/'+m[1]))problems.push('index.html referencia un archivo inexistente: '+m[1]);
for(const icon of manifest.icons||[])if(!await exists('www/'+icon.src))problems.push('manifest.json referencia un icono inexistente: '+icon.src);
// Product version: VERSION is the single source of truth; every manifest must match it.
const version=(await readFile('VERSION','utf8')).trim(),read=p=>readFile(p,'utf8'),tomlVersion=s=>(s.match(/^version\s*=\s*"([^"]+)"/m)||[])[1];
const versions={'package.json':JSON.parse(await read('package.json')).version,'src-tauri/tauri.conf.json':JSON.parse(await read('src-tauri/tauri.conf.json')).version,'www/sections.js':((await read('www/sections.js')).match(/APP_VERSION='([^']+)'/)||[])[1],'www/sw.js':(sw.match(/CACHE='maxound-app-([^']+)'/)||[])[1],'CITATION.cff':((await read('CITATION.cff')).match(/^version:\s*"([^"]+)"/m)||[])[1]};
for(const p of ['rust/core/Cargo.toml','rust/native/Cargo.toml','rust/wasm/Cargo.toml','src-tauri/Cargo.toml'])versions[p]=tomlVersion(await read(p));
// Images and docs that show the version must not fall behind (banner chip, diagram titles, site, README badge).
for(const p of ['docs/img/banner.svg','docs/img/features.svg','docs/img/platforms.svg','docs/img/architecture.svg']){const s=await read(p);for(const m of s.matchAll(/(?<![\d.])0\.\d+\.\d+(?![\d.])/g))if(m[0]!==version)problems.push(p+' muestra la versión '+m[0]+'; VERSION dice '+version)}
if(!(await read('README.md')).includes('versión-'+version+'-'))problems.push('README.md: la insignia de versión no dice '+version);
if(!(await read('site/index.html')).includes('<span data-version>'+version+'</span>'))problems.push('site/index.html no muestra la versión '+version);
for(const p of ['docs/USER_GUIDE.md'])if(!(await read(p)).includes('Maxound '+version))problems.push(p+' no dice Maxound '+version+' en su cabecera');
if(!/^\d+\.\d+\.\d+$/.test(version))problems.push('VERSION no es SemVer: '+version);
for(const [p,v] of Object.entries(versions))if(v!==version)problems.push(p+' declara la versión '+v+'; VERSION dice '+version);
if(problems.length){for(const p of problems)console.error('✗ '+p);process.exit(1)}
console.log('Sintaxis JavaScript y JSON, precarga offline, referencias locales y versión '+version+': OK');
