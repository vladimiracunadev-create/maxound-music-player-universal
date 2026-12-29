import {L} from './i18n.js';
import {THEMES,themeById,visualType,VISUALS,PALETTES,visualModes,visualStyle} from './themes.js';
import {Visualizer} from './visualizer.js';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const button=(label,fn,cls='')=>{const b=el('button',cls,label);b.type='button';b.onclick=fn;return b};
const fsLabel=()=>document.fullscreenElement?L('Salir de pantalla completa','Exit fullscreen'):L('Pantalla completa','Fullscreen');
// Visualization screen. Style and colour change with a single tap and are saved at once;
// Settings keeps every option. Advanced view adds live data and fine controls.
export function createVisualView(ctx){
 const advanced=ctx.preferences().uiMode==='advanced';
 const root=el('section','visual-stage'+(advanced?' visual-advanced':'')),toolbar=el('div','visual-toolbar');
 const themeName=el('strong','');const full=button(fsLabel(),async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else ctx.notice(L('Pantalla completa no disponible.','Fullscreen unavailable.'))}catch{ctx.notice(L('Pantalla completa no disponible.','Fullscreen unavailable.'))}finally{full.textContent=fsLabel()}});full.id='visualFullscreen';toolbar.append(themeName,button(L('Más ajustes','More settings'),ctx.settings),full);
 const details=el('div','visual-details'),now=el('div','visual-track'),artist=el('div','visual-artist'),timerBox=el('div','visual-timer-box'),clock=el('output','visual-clock'),clockLabel=el('span','visual-clock-label',L('Tiempo de ejercicio','Workout time')),running=el('span','visual-running');
 clock.id='visualElapsed';clock.setAttribute('aria-label',L('Tiempo acumulado de ejercicio','Accumulated workout time'));clock.setAttribute('aria-live','off');now.id='visualTrack';artist.id='visualArtist';running.id='visualRunning';
 const order=button(ctx.orderText(),ctx.order,'order-state visual-order');order.id='visualOrder';
 const file=el('div','visual-file');file.id='visualFile';
 const queue=el('div','visual-queue');queue.id='visualQueue';queue.hidden=true;
 timerBox.append(clockLabel,clock,running,button(L('Reiniciar','Reset'),ctx.reset));details.append(now,artist,file,queue,order,timerBox);
 const display=el('div','visual-display'),canvas=el('canvas','visual-canvas'),info=el('div','visual-info'),caption=el('span','visual-caption'),source=el('span','visual-source');canvas.setAttribute('aria-hidden','true');canvas.id='visualCanvas';info.append(caption,source);
 // Explains an empty canvas in plain words and, on the phone, offers the fix in one tap.
 const hint=el('div','visual-hint'),hintText=el('p',''),hintAction=button(L('Activar visualización real','Turn on live visualization'),()=>ctx.enableLive?.(),'primary');hint.hidden=true;hint.setAttribute('role','status');hint.append(hintText,hintAction);
 // The song name stays on the visualization itself, so it is visible after scrolling.
 const overlay=el('div','visual-now');overlay.id='visualNow';overlay.setAttribute('aria-hidden','true');
 display.append(canvas,hint,overlay,info);
 // One-tap pickers.
 const pickers=el('div','visual-pickers');
 const styleRow=el('div','picker-row'),styleLabel=el('span','picker-label',L('Estilo','Style')),styles=el('div','picker-chips');styles.setAttribute('role','radiogroup');styles.setAttribute('aria-label',L('Estilo de visualización','Visualization style'));
 for(const v of VISUALS){const b=button(L(v.es,v.en),()=>ctx.setVisual({visualizer:v.id}),'chip');b.dataset.visual=v.id;b.setAttribute('role','radio');styles.append(b)}
 styleRow.append(styleLabel,styles);
 const colorRow=el('div','picker-row'),colorLabel=el('span','picker-label',L('Color','Colour')),colors=el('div','picker-chips swatches');colors.setAttribute('role','radiogroup');colors.setAttribute('aria-label',L('Color y tema','Colour and theme'));
 for(const t of THEMES){const b=button('',()=>ctx.setVisual({skin:t.id}),'swatch');b.dataset.skin=t.id;b.style.background=`linear-gradient(135deg,${t.accent},${t.secondary})`;b.title=L(t.es,t.en);b.setAttribute('aria-label',L(t.es,t.en));b.setAttribute('role','radio');colors.append(b)}
 colorRow.append(colorLabel,colors);
 // Per-visualization options: mode (main or more striking) and its own gradient.
 const modeRow=el('div','picker-row'),modes=el('div','picker-chips');modes.setAttribute('role','radiogroup');modes.setAttribute('aria-label',L('Modo de esta visualización','Mode of this visualization'));modeRow.append(el('span','picker-label',L('Modo','Mode')),modes);
 const palRow=el('div','picker-row'),pals=el('div','picker-chips swatches');pals.setAttribute('role','radiogroup');pals.setAttribute('aria-label',L('Colores de esta visualización','Colours of this visualization'));palRow.append(el('span','picker-label',L('Colores','Colours')),pals);
 const setStyle=patch=>{const p=ctx.preferences(),type=visualType(p);ctx.setVisual({visualStyles:{...(p.visualStyles||{}),[type]:{...visualStyle(p,type),...patch}}})};
 for(const pal of PALETTES){const b=button('',()=>setStyle({palette:pal.id}),'swatch palette');b.dataset.palette=pal.id;if(pal.stops)b.style.background=`linear-gradient(135deg,${pal.stops.join(',')})`;b.title=L(pal.es,pal.en);b.setAttribute('aria-label',L(pal.es,pal.en));b.setAttribute('role','radio');pals.append(b)}
 colorLabel.textContent=L('Tema','Theme');
 pickers.append(styleRow,modeRow,palRow,colorRow);
 if(ctx.quickMix){const mixRow=el('div','picker-row');mixRow.append(el('span','picker-label',L('Transición','Transition')),ctx.quickMix());pickers.append(mixRow)}
 // Advanced: intensity, smoothness and live data.
 let live=null,strength=null,fps=null;
 if(advanced){
  const fine=el('div','picker-row');strength=el('input');strength.type='range';strength.min='15';strength.max='100';strength.step='5';strength.setAttribute('aria-label',L('Intensidad','Intensity'));strength.oninput=()=>ctx.setVisual({visualStrength:Number(strength.value)/100});
  fps=el('div','picker-chips');for(const [q,label] of [['low','12 fps'],['balanced','20 fps'],['high','30 fps']]){const b=button(label,()=>ctx.setVisual({visualQuality:q}),'chip');b.dataset.quality=q;fps.append(b)}
  const sLabel=el('label','picker-inline');sLabel.append(el('span','picker-label',L('Intensidad','Intensity')),strength);fine.append(sLabel,el('span','picker-label',L('Fluidez','Smoothness')),fps);pickers.append(fine);
  live=el('dl','visual-live');
 }
 if(advanced){const side=el('div','visual-side');side.append(pickers,live);root.append(toolbar,details,display,side)}else root.append(toolbar,details,display,pickers);
 const sync=()=>{const p=ctx.preferences(),t=themeById(p.skin);themeName.textContent=L(t.es,t.en);
  for(const b of styles.children){const on=b.dataset.visual===p.visualizer;b.classList.toggle('selected',on);b.setAttribute('aria-checked',String(on))}
  const type=visualType(p),look=visualStyle(p,type),list=visualModes(type);modeRow.hidden=palRow.hidden=type==='off';
  if(modes.dataset.type!==type){modes.dataset.type=type;modes.replaceChildren(...list.map(m=>{const b=button(L(m.es,m.en),()=>setStyle({mode:m.id}),'chip');b.dataset.mode=m.id;b.setAttribute('role','radio');return b}))}
  for(const b of modes.children){const on=b.dataset.mode===look.mode;b.classList.toggle('selected',on);b.setAttribute('aria-checked',String(on))}
  for(const b of pals.children){const on=b.dataset.palette===look.palette;b.classList.toggle('selected',on);b.setAttribute('aria-checked',String(on))}
  pals.querySelector('[data-palette="theme"]').style.background=`linear-gradient(135deg,${t.accent},${t.secondary})`;
  for(const b of colors.children){const on=b.dataset.skin===p.skin;b.classList.toggle('selected',on);b.setAttribute('aria-checked',String(on))}
  if(strength)strength.value=String(Math.round(p.visualStrength*100));
  if(fps)for(const b of fps.children)b.classList.toggle('selected',b.dataset.quality===p.visualQuality);
  if(live){const d=ctx.live();live.replaceChildren();for(const [k,v] of d){live.append(el('dt','',k),el('dd','',v))}}};
 sync();
 const renderer=new Visualizer(canvas,{preferences:ctx.preferences,playing:ctx.playing,signal:ctx.signal,source:ctx.source,status:(state,src)=>{
   const v=VISUALS.find(x=>x.id===visualType(ctx.preferences()));
   const native=state==='unavailable'&&ctx.nativeEngine?.();
   caption.textContent=state==='off'?L('Visualización apagada','Visualizer off'):state==='paused'?L('En pausa','Paused'):state==='unavailable'?(native?L('Sin datos de audio del reproductor de Android','No audio data from the Android player'):L('Esperando el audio…','Waiting for audio…')):L(v?.es||'Espectro',v?.en||'Spectrum');
   hint.hidden=!(state==='paused'||native);hintAction.hidden=!native;
   hintText.textContent=state==='paused'?L('La visualización se mueve con la música: pulsa ▶ para verla.','The visualization moves with the music: press ▶ to see it.'):state==='off'?L('Elige un estilo abajo para encenderla.','Pick a style below to turn it on.'):native?L('El reproductor de Android no comparte las frecuencias del audio, por eso no se dibuja nada. Actívala con un toque: Maxound usará el motor web, que sí las entrega. Con la pantalla bloqueada puede ser menos fiable.','The Android player does not share audio frequencies, so nothing is drawn. Turn it on with one tap: Maxound will use the web engine, which does. With the screen locked it may be less reliable.'):'';
   source.textContent=state==='live'?src:'';
 }});
 return {root,renderer,sync}
}
