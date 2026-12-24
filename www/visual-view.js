import {L} from './i18n.js';
import {themeById,visualType,VISUALS} from './themes.js';
import {Visualizer} from './visualizer.js';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const button=(label,fn)=>{const b=el('button','',label);b.type='button';b.onclick=fn;return b};
export function createVisualView(ctx){
 const root=el('section','visual-stage'),toolbar=el('div','visual-toolbar'),theme=themeById(ctx.preferences().skin);
 const themeName=el('strong','',L(theme.es,theme.en));const full=button(document.fullscreenElement?L('Salir de pantalla completa','Exit fullscreen'):L('Pantalla completa','Fullscreen'),async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else ctx.notice(L('Pantalla completa no disponible.','Fullscreen unavailable.'))}catch{ctx.notice(L('Pantalla completa no disponible.','Fullscreen unavailable.'))}finally{full.textContent=document.fullscreenElement?L('Salir de pantalla completa','Exit fullscreen'):L('Pantalla completa','Fullscreen')}});full.id='visualFullscreen';toolbar.append(themeName,button(L('Temas y pantalla','Themes & screen'),ctx.settings),full);
 const details=el('div','visual-details'),now=el('div','visual-track'),artist=el('div','visual-artist'),timerBox=el('div','visual-timer-box'),clock=el('output','visual-clock'),clockLabel=el('span','visual-clock-label',L('Tiempo de ejercicio','Workout time')),running=el('span','visual-running');
 clock.id='visualElapsed';clock.setAttribute('aria-label',L('Tiempo acumulado de ejercicio','Accumulated workout time'));clock.setAttribute('aria-live','off');now.id='visualTrack';artist.id='visualArtist';running.id='visualRunning';timerBox.append(clockLabel,clock,running,button(L('Reiniciar','Reset'),ctx.reset));details.append(now,artist,timerBox);
 const display=el('div','visual-display'),canvas=el('canvas','visual-canvas'),info=el('div','visual-info'),caption=el('span','visual-caption'),source=el('span','visual-source');canvas.setAttribute('aria-hidden','true');canvas.id='visualCanvas';info.append(caption,source);display.append(canvas,info);
 root.append(toolbar,details,display);
 const renderer=new Visualizer(canvas,{preferences:ctx.preferences,playing:ctx.playing,signal:ctx.signal,source:ctx.source,status:(state,src)=>{
   const v=VISUALS.find(x=>x.id===visualType(ctx.preferences()));
   caption.textContent=state==='off'?L('Visualización desactivada','Visualizer off'):state==='paused'?L('En pausa · sin señal','Paused · no signal'):state==='unavailable'?L('Señal no disponible en este motor','Signal unavailable in this engine'):L(v?.es||'Espectro',v?.en||'Spectrum');
   source.textContent=state==='live'?src:'';
 }});
 return {root,renderer}
}
