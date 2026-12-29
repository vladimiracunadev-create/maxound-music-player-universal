// Distribuciones del ecualizador gráfico, idénticas a las del motor Rust (rust/core/src/dsp.rs):
// 7 bandas (las de siempre), 10 bandas ISO por octava y 18 bandas de media octava.
export const EQ_LAYOUTS=Object.freeze({
 7:Object.freeze({bands:Object.freeze([60,150,400,1000,2400,6000,12000]),q:1}),
 10:Object.freeze({bands:Object.freeze([31,62,125,250,500,1000,2000,4000,8000,16000]),q:1.41}),
 18:Object.freeze({bands:Object.freeze([55,77,110,156,220,311,440,622,880,1250,1750,2500,3500,5000,7000,10000,14000,20000]),q:2.87})
});
export const EQ_COUNTS=Object.freeze([7,10,18]);
export const eqCount=n=>EQ_COUNTS.includes(Number(n))?Number(n):7;
// Curva de una longitud admitida con cada ganancia entre ±12 dB; cualquier otra cosa queda plana en 7 bandas.
export function eqGains(raw){
 if(!Array.isArray(raw)||!EQ_COUNTS.includes(raw.length))return Array(7).fill(0);
 return raw.map(v=>{const g=Number(v);return Number.isFinite(g)?Math.min(12,Math.max(-12,g)):0});
}
// Pasa una curva a otro número de bandas interpolando en frecuencia logarítmica, para que suene parecido.
export function resampleEq(gains,count){
 gains=eqGains(gains);const from=EQ_LAYOUTS[gains.length].bands.map(Math.log2),to=EQ_LAYOUTS[eqCount(count)].bands;
 return to.map(f=>{const x=Math.log2(f);if(x<=from[0])return gains[0];if(x>=from.at(-1))return gains.at(-1);
  const i=from.findIndex(v=>v>=x),t=(x-from[i-1])/(from[i]-from[i-1]);return Math.round(gains[i-1]+(gains[i]-gains[i-1])*t)||0});
}
export const EQ_PRESETS=Object.freeze({Plano:[0,0,0,0,0,0,0],Graves:[6,4,2,0,0,0,0],Vocal:[-3,-1,1,4,4,1,-2],Acústico:[3,2,0,1,2,3,2],Rock:[5,3,-1,-2,2,4,5],Audífonos:[2,1,0,0,-1,-2,-1]});
export const eqPreset=(name,count)=>resampleEq(EQ_PRESETS[name]||EQ_PRESETS.Plano,count);
export const formatHz=(f,lang='es')=>f<1000?f+' Hz':(f/1000).toLocaleString(lang==='en'?'en':'es',{maximumFractionDigits:2})+' kHz';
// Respuesta de los filtros RBJ (los mismos de WebAudio y Rust) para hallar el pico real de la curva.
function response(type,f,gain,q,rate,w){
 if(Math.abs(gain)<1e-8)return 1;
 const w0=2*Math.PI*Math.min(f,rate*.45)/rate,s=Math.sin(w0),c=Math.cos(w0),A=10**(gain/40);
 let b0,b1,b2,a0,a1,a2;
 if(type==='peaking'){const al=s/(2*q);[b0,b1,b2,a0,a1,a2]=[1+al*A,-2*c,1-al*A,1+al/A,-2*c,1-al/A]}
 else{const be=2*Math.sqrt(A)*(s/2*Math.SQRT2),sg=type==='lowshelf'?1:-1;
  [b0,b1,b2,a0,a1,a2]=[A*((A+1)-sg*(A-1)*c+be),sg*2*A*((A-1)-sg*(A+1)*c),A*((A+1)-sg*(A-1)*c-be),(A+1)+sg*(A-1)*c+be,-sg*2*((A-1)+sg*(A+1)*c),(A+1)+sg*(A-1)*c-be]}
 const re=(x0,x1,x2)=>x0+x1*Math.cos(w)+x2*Math.cos(2*w),im=(x1,x2)=>x1*Math.sin(w)+x2*Math.sin(2*w);
 return Math.hypot(re(b0,b1,b2),im(b1,b2))/Math.max(1e-12,Math.hypot(re(a0,a1,a2),im(a1,a2)));
}
export const filterType=(i,n)=>i===0?'lowshelf':i===n-1?'highshelf':'peaking';
// Mayor refuerzo de toda la curva en dB (0 si nada sube): los motores bajan el volumen
// general exactamente eso, para que una curva reforzada nunca sature.
export function eqPeakDb(gains,rate=48000){
 gains=eqGains(gains);if(Math.max(...gains)<=0)return 0;const {bands,q}=EQ_LAYOUTS[gains.length];let peak=1;
 for(let i=0;i<=240;i++){const f=20*((rate/2)/20)**(i/240),w=2*Math.PI*f/rate;let m=1;
  gains.forEach((g,k)=>{m*=response(filterType(k,gains.length),bands[k],g,q,rate,w)});peak=Math.max(peak,m)}
 return 20*Math.log10(peak);
}
// Crossfeed para audífonos: parte del canal opuesto en graves (Meier, Chu Moy, Bauer).
export const CROSSFEED=Object.freeze({off:0,soft:.335,medium:.5,strong:.6});
export const crossfeedPref=v=>Object.hasOwn(CROSSFEED,v)?v:'off';
