// Independent visual themes. Listening profiles never alter these preferences.
const defs=[
 ['classic','Clásico','Classic','classic','off','#73e5ba','#467cac'],
 ['workout','Ejercicio','Workout','workout','bands','#d4fa56','#4bb7d5'],
 ['sprint','Ejercicio veloz','Fast workout','workout','radial','#ff9d39','#ff544f'],
 ['nightfit','Ejercicio nocturno','Night workout','workout','wave','#68e7ff','#3e7efc'],
 ['club','Discoteca','Nightclub','club','radial','#fa72dd','#876cff'],
 ['neon','Neón','Neon','club','laser','#67ffc4','#ed65ff'],
 ['fractal','Universo fractal','Fractal universe','club','fractal','#b4a0ff','#36deea'],
 ['psychedelic','Psicodelia','Psychedelic','club','spiral','#fda55f','#e964e7'],
 ['aurora','Aurora','Aurora','classic','ribbons','#79f1d3','#a993ff'],
 ['ocean','Océano','Ocean','classic','wave','#78ceff','#3bafbc'],
 ['retro','Retro 80','Retro 80s','studio','led','#f9c75b','#ff7556'],
 ['vinyl','Vinilo','Vinyl','studio','rings','#e9c28e','#bd7651'],
 ['studio','Estudio','Studio','studio','spectrum','#a9e0fd','#52c9a8'],
 ['minimal','Minimalista','Minimal','minimal','off','#9ed2bd','#8999ad'],
 ['mono','Alto contraste','High contrast','minimal','wave','#ffffff','#b6c8df'],
 ['cosmos','Cosmos','Cosmos','club','stars','#8eb5ff','#d9a3ff']
];
export const THEMES=Object.freeze(defs.map(([id,es,en,layout,visual,accent,secondary])=>Object.freeze({id,es,en,layout,visual,accent,secondary})));
export const VISUALS=Object.freeze([
 ['auto','Según tema','Theme default'],['off','Desactivada','Off'],['bands','Barras de frecuencia','Frequency bars'],['spectrum','Espectro continuo','Continuous spectrum'],['wave','Osciloscopio','Oscilloscope'],['radial','Espectro circular','Circular spectrum'],['fractal','Árbol fractal','Fractal tree'],['spiral','Espiral fractal','Fractal spiral'],['laser','Rejilla neón','Neon grid'],['ribbons','Cintas de ondas','Wave ribbons'],['led','Medidor LED','LED meter'],['rings','Anillos','Rings'],['stars','Campo de partículas','Particle field']
].map(([id,es,en])=>Object.freeze({id,es,en})));
// Each visualization has its own simple two-colour gradient and a few modes: the main one
// plus more striking ones. Chosen with one tap and remembered per style.
export const PALETTES=Object.freeze([
 ['theme','Del tema','Theme',null],['fire','Fuego','Fire',['#ff4d2e','#ffc93c']],['ocean','Océano','Ocean',['#1fa2ff','#12d8c4']],
 ['neon','Neón','Neon',['#ff3cac','#2b86c5']],['sunset','Atardecer','Sunset',['#ff7a59','#a259ff']],['aurora','Aurora','Aurora',['#3cffa1','#7d6bff']],
 ['ice','Hielo','Ice',['#9fe7ff','#f4fbff']],['gold','Oro','Gold',['#ffb347','#fff1a8']],['mono','Monocromo','Mono',['#eef2f8','#7f8a9c']],
 ['rainbow','Arcoíris','Rainbow',['#ff4d4d','#ffb84d','#f5ff4d','#4dff88','#4dd2ff','#a64dff']]
].map(([id,es,en,stops])=>Object.freeze({id,es,en,stops})));
const M={main:['Principal','Main'],mirror:['Espejo','Mirror'],peaks:['Picos brillantes','Glowing peaks'],glow:['Neón','Neon glow'],trail:['Estela','Trail'],filled:['Relleno','Filled'],double:['Bosque','Forest']};
const modeIds={bands:['main','mirror','peaks'],led:['main','mirror','peaks'],spectrum:['main','mirror','glow'],wave:['main','glow','trail'],ribbons:['main','glow','trail'],radial:['main','filled','glow'],rings:['main','glow','trail'],fractal:['main','glow','double'],spiral:['main','glow','trail'],laser:['main','glow','trail'],stars:['main','glow','trail']};
export const visualModes=type=>(modeIds[type]||[]).map(id=>({id,es:M[id][0],en:M[id][1]}));
export function visualStyle(p,type=visualType(p)){const o=p.visualStyles?.[type]||{};return {palette:PALETTES.some(x=>x.id===o.palette)?o.palette:'theme',mode:(modeIds[type]||[]).includes(o.mode)?o.mode:'main'}}
export function paletteStops(id){return PALETTES.find(x=>x.id===id)?.stops||null}
function cleanStyles(raw){const out={};if(raw&&typeof raw==='object')for(const k of Object.keys(modeIds)){const o=raw[k];if(!o||typeof o!=='object')continue;const s={};if(PALETTES.some(x=>x.id===o.palette))s.palette=o.palette;if(modeIds[k].includes(o.mode))s.mode=o.mode;if(Object.keys(s).length)out[k]=s}return out}
export const themeById=id=>THEMES.find(t=>t.id===id)||THEMES[0];
export function visualType(p){return p.visualizer==='auto'?themeById(p.skin).visual:p.visualizer}
export function visualPrefs(raw={}){
 return {skin:themeById(raw.skin).id,visualizer:VISUALS.some(v=>v.id===raw.visualizer)?raw.visualizer:'auto',
  visualQuality:['low','balanced','high'].includes(raw.visualQuality)?raw.visualQuality:'balanced',
  visualMotion:raw.visualMotion!==false,visualStrength:Number.isFinite(raw.visualStrength)?Math.min(1,Math.max(.15,raw.visualStrength)):.75,
  mobileVisualAudio:raw.mobileVisualAudio===true,visualStyles:cleanStyles(raw.visualStyles),
  keepScreen:['off','playing','always'].includes(raw.keepScreen)?raw.keepScreen:'off'};
}
export const visualFps=q=>q==='low'?12:q==='high'?30:20;
export function applyTheme(p,doc=document){
 const t=themeById(p.skin);doc.documentElement.dataset.skin=t.id;doc.documentElement.dataset.layout=t.layout;
 doc.documentElement.dataset.visual=visualType(p);
}
