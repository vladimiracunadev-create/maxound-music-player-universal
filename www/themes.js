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
export const themeById=id=>THEMES.find(t=>t.id===id)||THEMES[0];
export function visualType(p){return p.visualizer==='auto'?themeById(p.skin).visual:p.visualizer}
export function visualPrefs(raw={}){
 return {skin:themeById(raw.skin).id,visualizer:VISUALS.some(v=>v.id===raw.visualizer)?raw.visualizer:'auto',
  visualQuality:['low','balanced','high'].includes(raw.visualQuality)?raw.visualQuality:'balanced',
  visualMotion:raw.visualMotion!==false,visualStrength:Number.isFinite(raw.visualStrength)?Math.min(1,Math.max(.15,raw.visualStrength)):.75,
  mobileVisualAudio:raw.mobileVisualAudio===true,
  keepScreen:['off','playing','always'].includes(raw.keepScreen)?raw.keepScreen:'off'};
}
export const visualFps=q=>q==='low'?12:q==='high'?30:20;
export function applyTheme(p,doc=document){
 const t=themeById(p.skin);doc.documentElement.dataset.skin=t.id;doc.documentElement.dataset.layout=t.layout;
 doc.documentElement.dataset.visual=visualType(p);
}
