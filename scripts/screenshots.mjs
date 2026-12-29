// Generates the product screenshots in docs/img/screenshots with headless Chrome (DevTools protocol).
// Usage: node --experimental-websocket scripts/screenshots.mjs [chrome-path]
// Requires the local server (pnpm serve). Uses the audio files in $MAXOUND_SAMPLES or, if unset, generates
// synthetic demo tracks (tones with ID3v1 tags; no copyrighted music).
import {spawn} from 'node:child_process';
import {mkdir,writeFile,readdir} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const chrome=process.argv[2]||process.env.CHROME||'google-chrome';
const base=process.env.MAXOUND_URL||'http://localhost:4173/';
const samples=process.env.MAXOUND_SAMPLES?path.resolve(process.env.MAXOUND_SAMPLES):await demoTracks();
const out=path.resolve('docs/img/screenshots');
const profile=path.join(os.tmpdir(),'maxound-shots-'+process.pid);
const port=9300+Math.floor(Math.random()*500);
const proc=spawn(chrome,['--headless=new',`--remote-debugging-port=${port}`,`--user-data-dir=${profile}`,'--no-first-run','--no-default-browser-check','--autoplay-policy=no-user-gesture-required','--hide-scrollbars','--mute-audio','about:blank'],{stdio:'ignore'});
// Demo library: mono 16 kHz WAV tones with an ID3v1 tag (title, artist, album, track number).
async function demoTracks(){
 const dir=path.join(os.tmpdir(),'maxound-demo-tracks');await mkdir(dir,{recursive:true});
 const list=[['Amanecer en Chiloé','Luna Ríos','Mareas',1,196,92],['Viento Sur','Luna Ríos','Mareas',2,220,121],['Ritmo de Montaña','Los Andes Trío','Cumbres',1,262,138],
  ['Noche en Valparaíso','Mar Adentro','Puerto',1,233,104],['Sprint Final','Pulso 180','Kilómetro 42',1,330,96],['Respira','Pulso 180','Kilómetro 42',2,175,85]];
 for(const [title,artist,album,track,freq,secs] of list){
  const rate=16000,n=rate*secs,data=Buffer.alloc(n*2);
  for(let i=0;i<n;i++){const s=i/rate,env=.55+.45*Math.sin(2*Math.PI*1.6*s);data.writeInt16LE(Math.round(9000*env*(Math.sin(2*Math.PI*freq*s)+.45*Math.sin(2*Math.PI*freq*1.5*s))),i*2)}
  const head=Buffer.alloc(44);head.write('RIFF',0);head.writeUInt32LE(36+data.length,4);head.write('WAVEfmt ',8);head.writeUInt32LE(16,16);head.writeUInt16LE(1,20);head.writeUInt16LE(1,22);head.writeUInt32LE(rate,24);head.writeUInt32LE(rate*2,28);head.writeUInt16LE(2,32);head.writeUInt16LE(16,34);head.write('data',36);head.writeUInt32LE(data.length,40);
  const tag=Buffer.alloc(128);tag.write('TAG',0,'latin1');tag.write(title,3,30,'latin1');tag.write(artist,33,30,'latin1');tag.write(album,63,30,'latin1');tag.write('2026',93,'latin1');tag[126]=track;tag[127]=255;
  await writeFile(path.join(dir,`${artist} - ${title}.wav`),Buffer.concat([head,data,tag]));
 }
 return dir;
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws,seq=0;const pending=new Map();
async function connect(){
 for(let i=0;i<200;i++){try{const list=await (await fetch(`http://127.0.0.1:${port}/json`)).json();const page=list.find(t=>t.type==='page');if(page)return page.webSocketDebuggerUrl}catch{}await sleep(200)}
 throw new Error('Chrome no respondió');
}
const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
const js=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
async function viewport(width,height,mobile,scale=2){await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:scale,mobile});await send('Emulation.setTouchEmulationEnabled',{enabled:mobile})}
const issues=[];
// Layout audit run on every capture: horizontal overflow, controls outside the viewport, clipped buttons,
// windows taller than the screen and content hidden behind the player.
const AUDIT=`(()=>{const W=innerWidth,H=innerHeight,out=[];const vis=e=>{const s=getComputedStyle(e);const r=e.getBoundingClientRect();return s.visibility!=='hidden'&&s.display!=='none'&&r.width>0&&r.height>0};
 if(document.documentElement.scrollWidth>W+1)out.push('la página se desplaza en horizontal ('+document.documentElement.scrollWidth+'px > '+W+'px)');
 const scope=document.getElementById('dialog').open?document.querySelectorAll('#dialog button,#dialog input,#dialog select,#dialog p,#dialog h2'):document.querySelectorAll('.player button,.player output,.player span,.top button,.section-head button,.section-head select,#content button,#content select,#content input');
 for(const e of scope){if(!vis(e))continue;const r=e.getBoundingClientRect();if(e.closest('nav,.history-table-wrap,.cards'))continue;
  if(r.right>W+1||r.left<-1)out.push((e.id||e.className||e.tagName)+' sale de la pantalla ('+(e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,30)+')');
  if(e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).textOverflow!=='ellipsis')out.push('texto cortado en botón: '+e.textContent.trim().slice(0,40));}
 // Contenido de cada sección (selects, campos, tarjetas): nada puede pasar el borde derecho.
 if(!document.getElementById('dialog').open)for(const e of document.querySelectorAll('#content select,#content input,#content button,#content .section-card,#content .setting-row')){if(!vis(e)||e.closest('nav,.history-table-wrap,.cards,.level-tabs'))continue;const r=e.getBoundingClientRect();if(r.right>W+1)out.push('contenido fuera de pantalla: '+(e.tagName+' '+(e.closest('.setting-row')?.querySelector('label')?.textContent||e.textContent||'')).trim().slice(0,40))}
 const d=document.getElementById('dialog');if(d.open){const r=d.getBoundingClientRect();if(r.bottom>H+1||r.top<-1)out.push('la ventana no cabe en la pantalla');const c=d.querySelector('.dialog-heading button').getBoundingClientRect();if(c.top<0||c.bottom>H)out.push('el botón cerrar no es visible');}
 return out})()`;
async function shot(name){await sleep(500);await js(`(()=>{const s=document.getElementById('status');if(s)s.hidden=true;return true})()`);for(const x of await js(AUDIT))issues.push(name+': '+x);const {data}=await send('Page.captureScreenshot',{format:'jpeg',quality:80});await writeFile(path.join(out,name+'.jpg'),Buffer.from(data,'base64'));console.log('  ✓',name+'.jpg')}
const click=sel=>js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)throw new Error('no ${sel}');e.click();return true})()`);
const clickText=(sel,text)=>js(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>x.textContent.includes(${JSON.stringify(text)}));if(!e)throw new Error('no ${text}');e.click();return true})()`);
// Changes real preferences from the Settings view and saves them. `pairs`: [[probe option, value], …]
// where `probe` is any option of the target select.
async function setPref(...pairs){
 await clickText('nav button','Configuración');await sleep(400);
 for(const [probe,value] of pairs)await js(`(()=>{const s=[...document.querySelectorAll('#content select')].find(x=>[...x.options].some(o=>o.value===${JSON.stringify(probe)}));if(!s)throw new Error('sin ajuste ${probe}');s.value=${JSON.stringify(value)};s.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
 await clickText('#content button','Guardar configuración');await sleep(600);
}
const view=async(text,wait=500)=>{await clickText('nav button',text);await sleep(wait)};
try{
 try{await fetch(base)}catch{throw new Error(`El servidor ${base} no responde: ejecuta antes "pnpm serve".`)}
 ws=new WebSocket(await connect());
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown')console.warn('  ! error en la página:',m.params.exceptionDetails.exception?.description?.split('\n').slice(0,4).join(' | ')||m.params.exceptionDetails.text);if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')console.warn('  ! consola:',m.params.args.map(a=>a.value??a.description).join(' ').slice(0,200));if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(new Error(m.error.message)):p.resolve(m.result)}};
 await new Promise(r=>ws.onopen=r);
 await send('Page.enable');await send('Runtime.enable');await send('DOM.enable');
 await mkdir(out,{recursive:true});
 await viewport(390,844,true,3);
 await send('Page.navigate',{url:base});await sleep(2500);
 // First-launch welcome: capture each step, then finish it.
 for(let i=0;i<24&&!(await js(`Boolean(document.querySelector('.welcome'))`));i++)await sleep(250);
 for(let k=1;k<=12&&(await js(`document.getElementById('dialog').open&&Boolean(document.querySelector('.welcome'))`));k++){await viewport(390,844,true,2);await shot('movil-bienvenida-'+k);await js(`[...document.querySelectorAll('.welcome-nav button')].pop().click()`);await sleep(500)}
 await viewport(390,844,true,3);
 // Import the sample tracks through the real file input.
 const files=(await readdir(samples)).filter(f=>/\.(wav|mp3|flac|ogg|m4a)$/i.test(f)).map(f=>path.join(samples,f));
 if(!files.length)throw new Error('Sin audios en '+samples);
 for(let i=0;i<40&&!(await js(`document.readyState==='complete'&&Boolean(document.getElementById('fileInput'))&&Boolean(document.querySelector('#nav button[data-view=tracks]')?.onclick)`));i++)await sleep(250);
 await sleep(500);
 for(let attempt=1;;attempt++){try{const {root}=await send('DOM.getDocument');const {nodeId}=await send('DOM.querySelector',{nodeId:root.nodeId,selector:'#fileInput'});await send('DOM.setFileInputFiles',{nodeId,files});break}catch(e){if(attempt>=5)throw e;await sleep(700)}}
 for(let i=0;i<120&&!(await js(`/Importadas/.test(document.getElementById('status').textContent)&&document.getElementById('cancelImport').hidden`));i++)await sleep(500);
 await sleep(800);
 // Realistic folder tree (and one very long name) to exercise folder levels and overflow.
 await js(`new Promise((ok,ko)=>{const r=indexedDB.open('maxound-library-v1');r.onerror=()=>ko(r.error);r.onsuccess=()=>{const db=r.result,tx=db.transaction('tracks','readwrite'),st=tx.objectStore('tracks');const F={'Luna Ríos':'Música/Acústico/Luna Ríos/Mareas (edición de aniversario)','Los Andes Trío':'Música/Acústico/Folclore andino/Los Andes Trío','Mar Adentro':'Música/Rock/Mar Adentro','Pulso 180':'Música/Entrenamiento/Carrera_de_larga_distancia_intervalos_2026'};const q=st.getAll();q.onsuccess=()=>{for(const t of q.result){t.folder=F[t.artist]||'Música';if(t.title==='Respira')t.title='Respira_versión_extendida_remasterizada_para_enfriamiento_final';st.put(t)}};tx.oncomplete=()=>ok(true);tx.onerror=()=>ko(tx.error)}})`);
 await send('Page.reload');await sleep(2500);
 await js(`document.querySelector('.trackrow .track-title')?.click()`);await sleep(2500);
 await js(`document.getElementById('status').hidden=true`);
 const closeAll=()=>js(`(()=>{const d=document.getElementById('dialog');if(d.open)d.close();document.getElementById('queuePanel').classList.remove('open');return true})()`);
 const tryStep=async(name,fn)=>{try{await fn()}catch(e){issues.push(`${name}: no se pudo recorrer (${e.message})`);console.warn('  ! paso',name,'→',e.message)}};
 const rowButton=(label,index=0,onlyIfOff=false)=>js(`(()=>{const b=[...document.querySelectorAll('.trackrow button')].filter(x=>(x.getAttribute('aria-label')||'').startsWith(${JSON.stringify(label)}))[${index}];if(!b)throw new Error('sin botón ${label}');if(${onlyIfOff}&&(b.classList.contains('active')||b.getAttribute('aria-pressed')==='true'))return true;b.click();return true})()`);
 const dialogButton=text=>clickText('#dialogContent button',text);
 async function tour(prefix){
  const s=name=>shot(`${prefix}-${name}`);
  await closeAll();await view('Canciones');await s('canciones');
  if(prefix==='movil'){await tryStep('cola',async()=>{await click('#queueToggle');await s('cola');await closeAll()})}
  await tryStep('velocidad',async()=>{await click('#speedOpen');await s('ventana-velocidad');await closeAll()});
  await tryStep('modos',async()=>{await click('#modeOpen');await s('ventana-modos');await closeAll()});
  await tryStep('transiciones',async()=>{await click('#mixOpen');await s('ventana-transiciones');await closeAll()});
  await tryStep('ecualizador',async()=>{await click('#eqOpen');await s('ventana-ecualizador');await closeAll()});
  await tryStep('ecualizador 18',async()=>{await click('#eqOpen');await sleep(300);
   await js(`(()=>{const [count]=document.querySelectorAll('#dialog select');count.value='18';count.dispatchEvent(new Event('change'));return true})()`);await sleep(300);
   await js(`(()=>{const sels=document.querySelectorAll('#dialog select');sels[1].value='Rock';sels[1].dispatchEvent(new Event('change'));const xf=sels[sels.length-1];xf.value='medium';xf.dispatchEvent(new Event('change'));return true})()`);await sleep(600);
   await s('ecualizador-18');
   await js(`(()=>{const sels=document.querySelectorAll('#dialog select');sels[0].value='7';sels[0].dispatchEvent(new Event('change'));sels[1].value='Plano';sels[1].dispatchEvent(new Event('change'));const xf=sels[sels.length-1];xf.value='off';xf.dispatchEvent(new Event('change'));return true})()`);await sleep(400);await closeAll()});
  await tryStep('temporizador',async()=>{await click('#sleepOpen');await sleep(300);await s('ventana-temporizador');await dialogButton('30 min');await sleep(1200);await s('temporizador-activo');await click('#sleepOpen');await sleep(300);await dialogButton('Desactivar temporizador');await sleep(300);await closeAll()});
  if(prefix==='escritorio')await tryStep('mini reproductor',async()=>{await view('Canciones');await viewport(460,132,false,2);await js(`(()=>{document.documentElement.classList.add('mini-player');return true})()`);await sleep(600);await s('mini-reproductor');await js(`(()=>{document.documentElement.classList.remove('mini-player');return true})()`);await viewport(1440,900,false,1);await sleep(500)});
  await tryStep('biblioteca',async()=>{await click('#backupOpen');await s('ventana-biblioteca');await closeAll()});
  await tryStep('pantalla activa',async()=>{await click('#wakeOpen');await sleep(300);if(await js(`document.getElementById('dialog').open`))await s('ventana-pantalla-activa');await closeAll()});
  await tryStep('menu cancion',async()=>{await view('Canciones');await rowButton('Opciones');await s('ventana-menu-cancion');await dialogButton('Editar metadatos');await s('ventana-editar-metadatos');await closeAll()});
  await tryStep('favoritos',async()=>{await view('Canciones');if(prefix==='movil'){await view('Favoritos');await s('favoritos-vacio')}await view('Canciones');await rowButton('Favorito',0,true);await rowButton('Favorito',2,true);await view('Favoritos');await s('favoritos')});
  await tryStep('albumes',async()=>{await view('Álbumes');await s('albumes');await click('.group-card');await sleep(500);await s('album-detalle')});
  await tryStep('artistas',async()=>{await view('Artistas');await s('artistas')});
  await tryStep('carpetas',async()=>{await view('Carpetas');await s('carpetas');await clickText('.level-tabs button','Nivel 2');await sleep(400);await s('carpetas-nivel-2');await clickText('.level-tabs button','Nivel 3');await sleep(400);await s('carpetas-nivel-3');await click('.folder-open');await sleep(500);await s('carpeta-detalle')});
  await tryStep('carpetas seleccion',async()=>{await view('Carpetas');await clickText('.level-tabs button','Nivel 2');await sleep(400);
   await js(`(()=>{const c=[...document.querySelectorAll('.folder-check')].slice(0,2);c.forEach(b=>b.click());return c.length})()`);await sleep(400);await s('carpetas-seleccion');
   await clickText('.folder-pick-actions button','Escuchar juntas');await sleep(1500);await view('Visualización',1800);await s('visualizacion-carpetas');await view('Canciones')});
  await tryStep('orden',async()=>{await view('Canciones');await click('#orderState');await s('ventana-orden');await dialogButton('Aleatorio');await dialogButton('Todo');await closeAll();await s('orden-aleatorio');await click('#orderState');await dialogButton('En orden');await dialogButton('Sin repetir');await closeAll()});
  await tryStep('listas',async()=>{
   await view('Listas');await s('listas');
   await click('#newPlaylist');await sleep(300);
   await js(`(()=>{const i=document.querySelector('#dialogContent input');i.value=${JSON.stringify(prefix==='movil'?'Entrenamiento':'Para correr')};i.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
   await s('ventana-nueva-lista');await dialogButton('Guardar');await sleep(600);
   if(!(await js(`document.getElementById('dialog').open`)))await click('.group-card');
   await sleep(400);
   if(!(await js(`document.getElementById('dialog').open`)))await clickText('#libraryActions button, #content button','Añadir canciones');
   await sleep(400);await s('ventana-anadir-canciones');
   await js(`(()=>{const r=[...document.querySelectorAll('.playlist-add-results button')].slice(0,3);r.forEach(b=>b.click());return r.length})()`);await sleep(300);
   await closeAll();await sleep(300);await s('lista-detalle');
  });
  await tryStep('visualizacion',async()=>{await setPref(['spectrum','spectrum']);await view('Visualización',2000);await s('visualizacion');await click('.picker-chips [data-visual="radial"]');await click('.swatches [data-skin="club"]');await sleep(1500);await s('visualizacion-un-toque');await click('.picker-chips [data-visual="spectrum"]');await click('.swatches [data-skin="classic"]')});
  await tryStep('visualizacion modos',async()=>{await click('.picker-chips [data-visual="bands"]');await sleep(300);await click('[data-mode="mirror"]');await click('[data-palette="fire"]');await sleep(1500);await s('visualizacion-modo-espejo');
   await click('.picker-chips [data-visual="stars"]');await sleep(300);await click('[data-mode="trail"]');await click('[data-palette="rainbow"]');await sleep(1800);await s('visualizacion-estela');
   await js(`document.querySelector('.visual-pickers').scrollIntoView({block:'start'});true`);await sleep(400);await s('visualizacion-opciones');await js(`window.scrollTo(0,0);true`);
   await click('[data-mode="main"]');await click('[data-palette="theme"]');await click('.picker-chips [data-visual="bands"]');await click('[data-mode="main"]');await click('[data-palette="theme"]');await click('.picker-chips [data-visual="spectrum"]')});
  await tryStep('titulo largo',async()=>{await view('Canciones');await clickText('.trackrow .track-title','Respira');await sleep(1200);await s('titulo-largo');await view('Visualización',1500);await s('visualizacion-titulo-largo')});
  await tryStep('vista sencilla',async()=>{await view('Canciones');await click('#uiMode [data-ui="simple"]');await sleep(700);await s('vista-sencilla');await view('Configuración');await s('configuracion-sencilla');await view('Canciones')});
  await tryStep('vista avanzada',async()=>{await click('#uiMode [data-ui="advanced"]');await sleep(900);await s('vista-avanzada');await view('Visualización',2200);await s('vista-avanzada-visualizacion');await view('Canciones');await click('#uiMode [data-ui="full"]');await sleep(500)});
  await tryStep('skins',async()=>{await view('Canciones');const open=prefix==='movil'?'#skinOpenTop':'#skinOpen';await click(open);await sleep(400);await s('ventana-skins');
   for(const [i,name] of [[1,'hifi80'],[2,'tocadiscos'],[3,'casete'],[4,'radio']]){if(!(await js(`document.getElementById('dialog').open`))){await click(open);await sleep(300)}await click(`#dialog .skin-choice:nth-child(${i+1})`);await sleep(1400);await s('skin-'+name)}
   await click('#uiMode [data-ui="simple"]');await sleep(1200);await s('skin-sencilla');await click('#uiMode [data-ui="advanced"]');await sleep(1200);await s('skin-avanzada');await click('#uiMode [data-ui="full"]');await sleep(400);
   await click(open);await sleep(300);await click('#dialog .skin-choice:nth-child(1)');await sleep(500)});
  await tryStep('historial',async()=>{await view('Historial');await s('historial');await clickText('#content button','Borrar historial');await sleep(300);await s('ventana-borrar-historial');await closeAll()});
  await tryStep('configuracion',async()=>{await view('Configuración');await s('configuracion');await js(`(()=>{const l=[...document.querySelectorAll('.setting-row label')].find(x=>x.textContent.startsWith('Volumen uniforme'));l?.closest('.setting-row').scrollIntoView({block:'center'});return !!l})()`);await sleep(400);await s('configuracion-volumen-uniforme');await js(`window.scrollTo(0,document.body.scrollHeight*0.45)`);await s('configuracion-2');await js(`window.scrollTo(0,0)`);await clickText('#content button','Restablecer ajustes');await sleep(300);await s('ventana-restablecer');await closeAll()});
  await tryStep('manual',async()=>{await view('Manual de usuario');await s('manual')});
  await tryStep('acerca',async()=>{await view('Acerca de');await s('acerca-de')});
  await tryStep('tema claro',async()=>{await setPref(['light','light']);await view('Canciones');await s('tema-claro');await click('#speedOpen');await s('tema-claro-ventana');await closeAll();await setPref(['light','dark'])});
  await view('Canciones');
 }
 console.log('Móvil (390×844):');
 await viewport(390,844,true,2);await sleep(400);
 await tour('movil');
 await viewport(844,390,true,2);await sleep(400);await shot('movil-horizontal');
 console.log('Tableta (820×1180):');
 await viewport(820,1180,true,2);await sleep(400);await shot('tableta-biblioteca');
 console.log('Escritorio (1440×900):');
 await viewport(1440,900,false,1);await sleep(400);
 await tour('escritorio');
 await setPref(['club','club'],['spectrum','radial']);await view('Visualización',2500);await shot('escritorio-visualizacion-club');
 await setPref(['club','neon'],['spectrum','bands']);await view('Visualización',2500);await shot('escritorio-visualizacion-neon');
 await setPref(['club','classic'],['spectrum','auto']);
 console.log(issues.length?`\nAuditoría: ${issues.length} problema(s)\n - `+[...new Set(issues)].join('\n - '):'\nAuditoría: sin problemas de diseño detectados.');
}finally{ws?.close();proc.kill()}
