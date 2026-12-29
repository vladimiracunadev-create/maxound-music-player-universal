// Skins: el reproductor se viste como un aparato (equipo Hi-Fi de los 80, tocadiscos, casete,
// radio de válvulas). Cada skin trae su paleta para toda la app y una cara animada que sigue la
// canción real: el avance mueve el brazo, la cinta o el dial; el giro solo ocurre al reproducir;
// las agujas y el ojo mágico usan la señal real cuando existe y quedan en reposo cuando no.
export const DEVICES=Object.freeze([
 {id:'none',es:'Ninguna',en:'None',esDesc:'Maxound como siempre: solo el tema visual.',enDesc:'Maxound as always: just the visual theme.'},
 {id:'hifi80',es:'Hi-Fi 80',en:'Hi-Fi 80',esDesc:'Aluminio, pantalla LCD verde y vúmetros de aguja.',enDesc:'Brushed aluminium, green LCD and needle VU meters.'},
 {id:'turntable',es:'Tocadiscos',en:'Turntable',esDesc:'Madera; el vinilo gira y el brazo avanza con la canción.',enDesc:'Wood; the record spins and the arm follows the song.'},
 {id:'cassette',es:'Casete',en:'Cassette',esDesc:'Los carretes giran y la cinta pasa de un lado al otro.',enDesc:'The reels turn and the tape winds from one side to the other.'},
 {id:'valve',es:'Radio de válvulas',en:'Valve radio',esDesc:'Dial que avanza con la canción, luz cálida y ojo mágico.',enDesc:'A dial that follows the song, warm light and a magic eye.'}
].map(Object.freeze));
export const deviceById=id=>DEVICES.find(d=>d.id===id)||DEVICES[0];
export const devicePref=raw=>deviceById(raw).id;

const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,Number.isFinite(x)?x:a));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cut=(s,n)=>{s=String(s??'');return s.length>n?s.slice(0,n-1)+'…':s};
const clock=s=>{s=Math.max(0,Math.floor(s||0));const h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=String(s%60).padStart(2,'0');return h?h+':'+String(m).padStart(2,'0')+':'+x:m+':'+x};
/** Progreso de la canción entre 0 y 1. */
export const progress=(pos,dur)=>dur>0?clamp(pos/dur):0;
/** Radio de cinta en cada carrete del casete: el izquierdo se vacía, el derecho se llena. */
export function tapeRadii(p,min,max){p=clamp(p);return [min+(max-min)*Math.sqrt(1-p),min+(max-min)*Math.sqrt(p)]}
/** Ángulo del brazo del tocadiscos: del borde (inicio) hacia el centro (final). */
export const armAngle=p=>4+18*clamp(p);
/** Ángulo de la aguja de un vúmetro (−50° reposo, +50° tope). */
export const needleAngle=l=>-50+100*clamp(l);
/** Nivel bajo/agudo honesto a partir de las bandas reales (no es estéreo). */
export function levels(signal){
 if(!signal?.bands?.length)return null;const b=signal.bands,h=Math.floor(b.length/2),avg=a=>a.reduce((s,x)=>s+x,0)/(a.length||1);
 return {low:clamp(avg(b.slice(0,h))*1.6),high:clamp(avg(b.slice(h))*2.4),peak:clamp(signal.peak??Math.max(...b))};
}

// Caras. Cada una se dibuja en dos tamaños: 'mini' (barra del reproductor) y 'stage' (grande).
const FACES={
 hifi80:{mini:[132,56],stage:[360,140],draw(size,w,h){
  if(size==='mini')return `<rect x="1" y="1" width="${w-2}" height="${h-2}" rx="6" fill="url(#alu)" stroke="#7c8088"/><rect x="6" y="7" width="70" height="42" rx="4" fill="#1f2a1c"/><text data-k="time" x="41" y="34" text-anchor="middle" font-family="ui-monospace,monospace" font-size="16" fill="#b7f36b">0:00</text><circle data-k="led" cx="12" cy="13" r="2.5" fill="#3b4a2c"/>${vu(81,7,22,42,'n1')}${vu(106,7,22,42,'n2')}`;
  return `<rect x="1" y="1" width="${w-2}" height="${h-2}" rx="10" fill="url(#alu)" stroke="#7c8088" stroke-width="2"/><rect x="14" y="14" width="186" height="66" rx="6" fill="#1f2a1c" stroke="#59604f"/><text data-k="time" x="26" y="48" font-family="ui-monospace,monospace" font-size="26" fill="#b7f36b">0:00</text><text data-k="dur" x="190" y="48" text-anchor="end" font-family="ui-monospace,monospace" font-size="13" fill="#7fae45">/ 0:00</text><text data-k="title" x="26" y="70" font-family="ui-monospace,monospace" font-size="12" fill="#8fc455"></text><text data-k="state" x="190" y="28" text-anchor="end" font-family="ui-monospace,monospace" font-size="10" fill="#7fae45"></text>${vu(210,14,66,66,'n1','BAJOS')}${vu(282,14,66,66,'n2','AGUDOS')}<rect x="14" y="94" width="186" height="8" rx="4" fill="#9ca1a8"/><rect data-k="bar" x="14" y="94" width="0" height="8" rx="4" fill="#d35400"/><text x="14" y="126" font-family="system-ui,sans-serif" font-size="11" letter-spacing="2" fill="#4b525c">MAXOUND · HI-FI</text><circle data-k="led" cx="222" cy="112" r="4" fill="#3b4a2c"/><text x="232" y="116" font-family="system-ui,sans-serif" font-size="10" fill="#4b525c" data-k="ledLabel">SEÑAL</text><circle data-k="playLed" cx="292" cy="112" r="4" fill="#5a3a20"/><text x="302" y="116" font-family="system-ui,sans-serif" font-size="10" fill="#4b525c">PLAY</text>`;
 },defs:`<linearGradient id="alu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfe2e6"/><stop offset=".5" stop-color="#c4c8ce"/><stop offset="1" stop-color="#a9adb3"/></linearGradient>`},
 turntable:{mini:[132,56],stage:[360,140],draw(size,w,h){
  if(size==='mini')return `<rect x="1" y="1" width="${w-2}" height="${h-2}" rx="6" fill="url(#wood)" stroke="#3a2414"/>${disc(30,28,24,9)}<g data-k="arm" data-cx="62" data-cy="8"><circle cx="62" cy="8" r="4" fill="#cfcfcf"/><path d="M62 8 L54 38 L48 42" stroke="#e2e2e2" stroke-width="2.5" fill="none" stroke-linecap="round"/></g><text data-k="time" x="98" y="34" text-anchor="middle" font-family="ui-monospace,monospace" font-size="14" fill="#f6e6cc">0:00</text>`;
  return `<rect x="1" y="1" width="${w-2}" height="${h-2}" rx="10" fill="url(#wood)" stroke="#3a2414" stroke-width="2"/><rect x="10" y="8" width="132" height="124" rx="8" fill="#2a1a10" opacity=".55"/>${disc(76,70,58,18)}<g data-k="arm" data-cx="150" data-cy="20"><circle cx="150" cy="20" r="9" fill="#b8b8b8" stroke="#8a8a8a"/><path d="M150 20 L136 92 L124 104" stroke="#d9d9d9" stroke-width="4" fill="none" stroke-linecap="round"/><rect x="117" y="100" width="12" height="7" rx="2" fill="#9a9a9a" transform="rotate(35 123 103)"/></g><text data-k="title" x="180" y="46" font-family="Georgia,serif" font-size="17" fill="#f6e6cc"></text><text data-k="artist" x="180" y="68" font-family="Georgia,serif" font-size="13" fill="#d8b98c"></text><text data-k="time" x="180" y="100" font-family="ui-monospace,monospace" font-size="20" fill="#f6e6cc">0:00</text><text data-k="dur" x="256" y="100" font-family="ui-monospace,monospace" font-size="12" fill="#d8b98c"></text><text x="180" y="124" font-family="system-ui,sans-serif" font-size="11" fill="#d8b98c">33⅓ RPM</text><circle data-k="playLed" cx="250" cy="120" r="4" fill="#4a2e1a"/>`;
 },defs:`<linearGradient id="wood" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a4d2e"/><stop offset=".55" stop-color="#5d3a22"/><stop offset="1" stop-color="#43291a"/></linearGradient>`},
 cassette:{mini:[132,56],stage:[360,140],draw(size,w,h){
  if(size==='mini')return `<rect x="1" y="1" width="${w-2}" height="${h-2}" rx="6" fill="#26282e" stroke="#111"/><rect x="6" y="5" width="${w-12}" height="14" rx="3" fill="#e9e2cf"/><text data-k="time" x="${w/2}" y="16" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10" fill="#3a3326">0:00</text><rect x="22" y="24" width="88" height="26" rx="6" fill="#15161a"/>${reel(42,37,'L')}${reel(90,37,'R')}`;
  return `<rect x="1" y="1" width="${w-2}" height="${h-2}" rx="10" fill="#2b2d33" stroke="#111" stroke-width="2"/><rect x="18" y="10" width="324" height="104" rx="8" fill="#e9e2cf"/><rect x="18" y="10" width="324" height="10" rx="4" fill="#ef7f4f"/><text x="30" y="38" font-family="Georgia,serif" font-size="12" fill="#6b604a">A</text><text data-k="title" x="46" y="38" font-family="Georgia,serif" font-size="15" fill="#3a3326"></text><text data-k="time" x="330" y="38" text-anchor="end" font-family="ui-monospace,monospace" font-size="13" fill="#3a3326">0:00</text><rect x="70" y="43" width="220" height="66" rx="12" fill="#1c1d22"/>${reel(120,76,'L',true)}${reel(240,76,'R',true)}<rect x="150" y="66" width="60" height="20" rx="3" fill="#2a2b31" stroke="#4a4c54"/><text data-k="artist" x="180" y="130" text-anchor="middle" font-family="system-ui,sans-serif" font-size="11" fill="#a5abb6"></text>`;
 },defs:''},
 valve:{mini:[132,56],stage:[360,140],draw(size,w,h){
  if(size==='mini')return `<rect x="1" y="1" width="${w-2}" height="${h-2}" rx="10" fill="url(#walnut)" stroke="#2e1c13"/><rect data-k="dial" x="8" y="10" width="88" height="22" rx="11" fill="#f0d9a0"/>${scale(8,10,88,22,5)}<rect data-k="pointer" x="10" y="10" width="2" height="22" fill="#c0392b"/>${eye(114,21,12)}<text data-k="time" x="52" y="48" text-anchor="middle" font-family="ui-monospace,monospace" font-size="11" fill="#f6e2b8">0:00</text>`;
  return `<rect x="1" y="1" width="${w-2}" height="${h-2}" rx="22" fill="url(#walnut)" stroke="#2e1c13" stroke-width="2"/><rect data-k="dial" x="18" y="14" width="250" height="44" rx="22" fill="#f0d9a0" stroke="#b88a4a"/>${scale(18,14,250,44,9)}<rect data-k="pointer" x="30" y="16" width="3" height="40" fill="#c0392b"/>${eye(310,36,22)}<rect x="18" y="68" width="324" height="60" rx="10" fill="url(#cloth)"/><text data-k="title" x="34" y="94" font-family="Georgia,serif" font-size="16" fill="#f6e2b8"></text><text data-k="artist" x="34" y="116" font-family="Georgia,serif" font-size="12" fill="#d9b98a"></text><text data-k="time" x="330" y="116" text-anchor="end" font-family="ui-monospace,monospace" font-size="13" fill="#f6e2b8">0:00</text>`;
 },defs:`<linearGradient id="walnut" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a4430"/><stop offset="1" stop-color="#3a2418"/></linearGradient><pattern id="cloth" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#3d2a1e"/><path d="M0 0L6 6M6 0L0 6" stroke="#4e3726" stroke-width="1"/></pattern>`}
};
function vu(x,y,w,h,k,label=''){const cx=x+w/2,cy=y+h-6,r=Math.min(h-16,w*.6);return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#f3e6c4" stroke="#8a7a58"/><path d="M${cx-r*.77} ${cy-r*.64} A${r} ${r} 0 0 1 ${cx+r*.77} ${cy-r*.64}" fill="none" stroke="#6b5a3a" stroke-width="1"/><path d="M${cx+r*.5} ${cy-r*.87} A${r} ${r} 0 0 1 ${cx+r*.77} ${cy-r*.64}" fill="none" stroke="#c0392b" stroke-width="2"/>${label?`<text x="${cx}" y="${y+14}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="8" fill="#6b5a3a">${label}</text>`:''}<line data-k="${k}" data-cx="${cx}" data-cy="${cy}" x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy-r-2}" stroke="#c0392b" stroke-width="${w>40?2:1.5}" transform="rotate(-50 ${cx} ${cy})"/><circle cx="${cx}" cy="${cy}" r="${w>40?3:2}" fill="#3a3326"/>`}
function disc(cx,cy,r,lr){return `<circle cx="${cx}" cy="${cy}" r="${r+2}" fill="#9a9a9a"/><g data-k="spin" data-cx="${cx}" data-cy="${cy}"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#141414"/>${[.88,.76,.64,.52].map(f=>`<circle cx="${cx}" cy="${cy}" r="${r*f}" fill="none" stroke="#2b2b2b"/>`).join('')}<path d="M${cx-r*.7} ${cy-r*.3} A${r*.76} ${r*.76} 0 0 1 ${cx-r*.2} ${cy-r*.72}" stroke="#3a3a3a" stroke-width="2" fill="none"/><circle cx="${cx}" cy="${cy}" r="${lr}" fill="#d9a441"/><circle cx="${cx+lr*.55}" cy="${cy-lr*.3}" r="${lr*.15}" fill="#00000055"/><circle cx="${cx}" cy="${cy}" r="${Math.max(1.5,lr*.12)}" fill="#ddd"/></g>`}
function reel(cx,cy,side,big=false){const hub=big?12:6;return `<circle data-k="tape${side}" cx="${cx}" cy="${cy}" r="${big?30:11}" fill="#3b2a20"/><g data-k="spin${side}" data-cx="${cx}" data-cy="${cy}"><circle cx="${cx}" cy="${cy}" r="${hub}" fill="#f2f2f2"/>${[0,60,120,180,240,300].map(a=>`<rect x="${cx-1}" y="${cy-hub}" width="2" height="${hub*.45}" fill="#2b2d33" transform="rotate(${a} ${cx} ${cy})"/>`).join('')}<circle cx="${cx}" cy="${cy}" r="${hub*.35}" fill="#2b2d33"/></g>`}
function scale(x,y,w,h,n){let s='';for(let i=0;i<n;i++){const px=x+12+i*(w-24)/(n-1);s+=`<line x1="${px}" y1="${y+4}" x2="${px}" y2="${y+(h>30?12:8)}" stroke="#7a5a2e"/>`;if(h>30)s+=`<text x="${px}" y="${y+h-10}" text-anchor="middle" font-family="Georgia,serif" font-size="10" fill="#6b4a22">${[55,60,70,80,100,120,140,160,170][i]}</text>`}return s}
function eye(cx,cy,r){return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#0d1a10" stroke="#b88a4a" stroke-width="2"/><path data-k="eye" data-cx="${cx}" data-cy="${cy}" data-r="${r*.85}" d="" fill="#4cff8a" opacity=".85"/><circle cx="${cx}" cy="${cy}" r="${r*.28}" fill="#0d1a10"/>`}

/** SVG completo de una skin; sirve también como vista previa estática. */
export function deviceSVG(id,size='mini'){
 const f=FACES[id];if(!f)return '';const [w,h]=f[size]||f.mini;
 return `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true" preserveAspectRatio="xMidYMid meet"><defs>${f.defs}</defs>${f.draw(size,w,h)}</svg>`;
}

/**
 * Cara viva en un contenedor. state() devuelve {playing,pos,dur,title,artist};
 * signal() devuelve (o promete) la señal real o null; motion() indica si hay animación.
 */
export function createDeviceFace(host,{size='mini',state,signal=()=>null,motion=()=>true,label=(es)=>es}){
 let id='',svg=null,parts={},raf=0,last=0,lastRead=0,reading=false,sig=null,angle=0,a1=0,a2=0,lv={low:0,high:0,peak:0};
 const q=k=>parts[k]||(parts[k]=svg?.querySelector(`[data-k="${k}"]`)||null);
 const rot=(node,a)=>{if(node)node.setAttribute('transform',`rotate(${a.toFixed(1)} ${node.dataset.cx} ${node.dataset.cy})`)};
 const text=(k,v)=>{const n=q(k);if(n&&n.textContent!==v)n.textContent=v};
 function mount(next){
  if(next===id)return;id=next;parts={};host.replaceChildren();svg=null;
  if(!FACES[id]){stop();return}
  host.innerHTML=deviceSVG(id,size);svg=host.firstElementChild;draw(performance.now(),true);start();
 }
 function draw(now,force=false){
  const st=state()||{},p=progress(st.pos,st.dur),dt=Math.min(.25,(now-(last||now))/1000);last=now;
  const live=motion()&&!document.hidden;
  if(st.playing&&live){
   if(!reading&&now-lastRead>80){reading=true;lastRead=now;Promise.resolve().then(signal).then(s=>{sig=levels(s)},()=>{sig=null}).finally(()=>reading=false)}
  }else sig=null;
  const target=st.playing&&sig?sig:{low:0,high:0,peak:0},k=dt?1-Math.exp(-dt*(target.peak>lv.peak?18:5)):1;
  for(const x of ['low','high','peak'])lv[x]+= (target[x]-lv[x])*k;
  if(st.playing&&live)angle=(angle+dt*200)%360; // 33⅓ rpm = 200°/s
  const small=size==='mini',title=cut(st.title||label('Sin canción','No track'),small?18:{hifi80:21,turntable:16,cassette:26,valve:30}[id]||20),artist=cut(st.artist||'',id==='turntable'?20:34);
  text('time',clock(st.pos));text('dur',(id==='hifi80'?'/ ':'')+clock(st.dur));text('title',title);text('artist',artist);
  text('state',st.playing?'▶ PLAY':'Ⅱ PAUSA');
  const led=q('led');if(led)led.setAttribute('fill',sig?'#7dff4a':'#3b4a2c');
  const pl=q('playLed');if(pl)pl.setAttribute('fill',st.playing?'#ff7a2a':id==='hifi80'?'#5a3a20':'#4a2e1a');
  const bar=q('bar');if(bar)bar.setAttribute('width',(186*p).toFixed(1));
  rot(q('n1'),needleAngle(lv.low));rot(q('n2'),needleAngle(lv.high));
  rot(q('spin'),angle);rot(q('arm'),armAngle(p));
  if(id==='cassette'){const big=!small,[l,r]=tapeRadii(p,big?13:6.5,big?30:11);q('tapeL')?.setAttribute('r',l.toFixed(1));q('tapeR')?.setAttribute('r',r.toFixed(1));
   const speed=200*(big?13:6.5),go=st.playing&&live?dt*speed:0;a1=(a1+go/l)%360;a2=(a2+go/r)%360;rot(q('spinL'),a1);rot(q('spinR'),a2)}
  const ptr=q('pointer'),dial=q('dial');
  if(ptr&&dial){const x=+dial.getAttribute('x'),w=+dial.getAttribute('width');ptr.setAttribute('x',(x+10+p*(w-22)).toFixed(1));dial.setAttribute('fill',st.playing?'#ffe6a8':'#e6cf98')}
  const eyeN=q('eye');if(eyeN){const cx=+eyeN.dataset.cx,cy=+eyeN.dataset.cy,r=+eyeN.dataset.r,open=st.playing&&sig?20+150*lv.peak:10,a1=(-90-open/2)*Math.PI/180,a2=(-90+open/2)*Math.PI/180;
   eyeN.setAttribute('d',`M${cx} ${cy} L${(cx+r*Math.cos(a1)).toFixed(1)} ${(cy+r*Math.sin(a1)).toFixed(1)} A${r} ${r} 0 ${open>180?1:0} 1 ${(cx+r*Math.cos(a2)).toFixed(1)} ${(cy+r*Math.sin(a2)).toFixed(1)} Z`);eyeN.setAttribute('opacity',st.playing&&sig?'.9':'.35')}
 }
 const tick=now=>{if(!svg||!host.isConnected){stop();return}raf=requestAnimationFrame(tick);const st=state()||{},fps=st.playing&&motion()?24:2;if(document.hidden||now-last<1000/fps||!host.getClientRects().length)return;draw(now)};
 function start(){if(!raf)raf=requestAnimationFrame(tick)}
 function stop(){cancelAnimationFrame(raf);raf=0}
 return {set:mount,refresh:()=>svg&&draw(performance.now(),true),stop,get id(){return id}};
}
