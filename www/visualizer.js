import {deadline} from './async-control.js';
import {visualType,visualFps,visualStyle,paletteStops} from './themes.js';
// Data never fabricated: absent audio yields zero energy, an explicit status and no animation.
export function bandsFromFFT(bytes,sampleRate,fftSize,count=32){
 const result=new Float32Array(count),lo=35,hi=Math.min(16000,sampleRate/2);
 for(let i=0;i<count;i++){
  const a=Math.max(1,Math.floor(lo*(hi/lo)**(i/count)*fftSize/sampleRate));
  const b=Math.min(bytes.length-1,Math.max(a,Math.ceil(lo*(hi/lo)**((i+1)/count)*fftSize/sampleRate)));
  let max=0;for(let j=a;j<=b;j++)max=Math.max(max,bytes[j]/255);
  result[i]=max;
 }
 return result
}
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(n)?n:0));
export function normalizeSignal(s){
 if(!s||!s.bands||!s.wave)return null;
 return {bands:Array.from(s.bands).slice(0,32).map(n=>clamp(n)),wave:Array.from(s.wave).slice(0,128).map(n=>clamp(n,-1,1)),peak:clamp(s.peak)};
}
export function webSignal(analyser,ctx){
 if(!analyser||!ctx||ctx.state!=='running')return null;
 const bins=new Uint8Array(analyser.frequencyBinCount);analyser.getByteFrequencyData(bins);
 const wave=new Float32Array(analyser.fftSize);analyser.getFloatTimeDomainData(wave);
 let peak=0;for(const x of wave)peak=Math.max(peak,Math.abs(x));
 return {bands:bandsFromFFT(bins,ctx.sampleRate,analyser.fftSize),wave:Array.from({length:96},(_,i)=>wave[Math.floor(i*wave.length/96)]),peak};
}
export class Visualizer{
 constructor(canvas,{preferences,playing,signal,source,status=()=>{}}){
  Object.assign(this,{canvas,preferences,playing,signal,source,status});this.ctx=canvas.getContext('2d');this.raf=0;this.last=0;this.lastRead=0;this.pending=false;this.data=null;this.running=false;
 }
 start(){if(this.running)return;this.running=true;this.raf=requestAnimationFrame(this.tick)}
 stop(){this.running=false;cancelAnimationFrame(this.raf);this.data=null}
 tick=(now)=>{
  if(!this.running||!this.canvas.isConnected){this.stop();return}
  this.raf=requestAnimationFrame(this.tick);
  const p=this.preferences(),type=visualType(p),playing=this.playing(),reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const motion=p.visualMotion&&!reduced;
  const fps=motion?visualFps(p.visualQuality):6;
  if(document.hidden||now-this.last<1000/fps)return;
  this.last=now;
  if(type!=='off'&&playing&&!this.pending&&now-this.lastRead>60){
   this.pending=true;this.lastRead=now;deadline(Promise.resolve().then(()=>this.signal()),2000,'Visual signal timed out').then(s=>{if(this.running&&this.playing()&&visualType(this.preferences())!=='off')this.data=normalizeSignal(s)}).catch(()=>this.data=null).finally(()=>this.pending=false);
  }else if(!playing||type==='off')this.data=null;
  const active=type!=='off'&&playing&&!!this.data;
  const state=type==='off'?'off':!playing?'paused':active?'live':'unavailable',src=this.source();
  if(state!==this.lastStatus||src!==this.lastSource||type!==this.lastType){this.lastStatus=state;this.lastSource=src;this.lastType=type;this.status(state,src)}
  if(!this.ctx)return;
  const rect=this.canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,p.visualQuality==='high'?2:1.5);
  const width=Math.max(1,Math.min(1800,Math.floor(rect.width*ratio))),height=Math.max(1,Math.min(1100,Math.floor(rect.height*ratio)));
  if(this.canvas.width!==width||this.canvas.height!==height){this.canvas.width=width;this.canvas.height=height}
  const css=getComputedStyle(document.documentElement),look=visualStyle(p,type);
  const colors=paletteStops(look.palette)||[css.getPropertyValue('--vis-a').trim()||'#73e5ba',css.getPropertyValue('--vis-b').trim()||'#7da2ff'];
  this.draw(type,width,height,active?this.data:null,colors,p.visualStrength,motion?now/1000:0,look.mode);
 }
 draw(type,w,h,s,colors,strength,t,mode='main'){
  const c=this.ctx;
  // Trail fades the previous frame instead of erasing it; every other mode starts clean.
  if(mode==='trail'&&s){c.save();c.globalCompositeOperation='destination-out';c.fillStyle='rgba(0,0,0,.22)';c.fillRect(0,0,w,h);c.restore()}else c.clearRect(0,0,w,h);
  c.shadowBlur=0;if(!s||type==='off')return;
  const f=s.bands, wave=s.wave, peak=s.peak, energy=f.reduce((a,b)=>a+b,0)/Math.max(1,f.length);
  const bass=(f[0]+f[1]+f[2]+f[3]+f[4])/5;
  const a=colors[0],b=colors[1],cx=w/2,cy=h/2,R=Math.min(w,h)*.43, amp=.4+.8*strength;
  const gradient=c.createLinearGradient(0,h,w,0);colors.forEach((col,i)=>gradient.addColorStop(i/Math.max(1,colors.length-1),col));
  c.strokeStyle=gradient;c.fillStyle=gradient;c.lineWidth=Math.max(1,w/500);c.lineCap='round';c.globalAlpha=1;
  if(mode==='glow'||mode==='peaks'){c.shadowColor=colors[0];c.shadowBlur=Math.max(6,w/90)*(.6+energy)}
  const mirror=mode==='mirror';
  const rect=(x,y,ww,hh)=>c.fillRect(x,y,ww,hh);
  const line=pts=>{c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()};
  if(type==='bands'||type==='led'||type==='spectrum'){
   const pad=w*.035,bw=(w-pad*2)/Math.max(1,f.length);
   if(type==='spectrum'){
    if(mirror){const pts=f.map((v,i)=>[pad+i*(w-pad*2)/(f.length-1),v*h*.42*amp]);c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,cy-y):c.moveTo(x,cy-y));for(let i=pts.length-1;i>=0;i--)c.lineTo(pts[i][0],cy+pts[i][1]);c.closePath();c.globalAlpha=.35;c.fill();c.globalAlpha=1;c.stroke()}
    else{const pts=f.map((v,i)=>[pad+i*(w-pad*2)/(f.length-1),h*.88-v*h*.74*amp]);c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.lineTo(w-pad,h*.9);c.lineTo(pad,h*.9);c.closePath();c.globalAlpha=mode==='glow'?.4:.22;c.fill();c.globalAlpha=1;line(pts)}
   }else{
    const caps=this.caps||(this.caps=new Float32Array(f.length));
    f.forEach((v,i)=>{const val=clamp(v*amp),x=pad+i*bw;
     if(type==='led'){const steps=20,cell=(mirror?.4:.76)*h/steps,base=mirror?cy:h*.88;for(let j=0;j<Math.round(val*steps);j++){rect(x,base-(j+1)*cell,bw*.72,cell-2);if(mirror)rect(x,base+j*cell+2,bw*.72,cell-2)}}
     else if(mirror){const hh=val*h*.42;rect(x,cy-hh,bw*.77,hh*2)}
     else rect(x,h*.9-val*h*.8,bw*.77,val*h*.8);
     if(mode==='peaks'){caps[i]=Math.max(val,caps[i]-.012);c.globalAlpha=.95;rect(x,h*.9-caps[i]*h*.8-Math.max(3,h/90),bw*.77,Math.max(2,h/110));c.globalAlpha=1}
    });
   }
  }else if(type==='wave'||type==='ribbons'){
   const n=type==='ribbons'?5:1;
   for(let z=0;z<n;z++){c.globalAlpha=1-z*.15;c.lineWidth=Math.max(1,w/420);line(wave.map((v,i)=>[i*w/(wave.length-1),cy+v*h*.43*amp*(1-z*.13)+(z-(n-1)/2)*h*.09]));}c.globalAlpha=1;
  }else if(type==='radial'||type==='rings'){
   if(type==='radial'&&mode==='filled'){c.beginPath();for(let i=0;i<=96;i++){const theta=i*Math.PI*2/96+t*.07,v=f[Math.floor((i%96)*f.length/96)]||0,r=R*.39+v*R*.62*amp;const x=cx+Math.cos(theta)*r,y=cy+Math.sin(theta)*r;i?c.lineTo(x,y):c.moveTo(x,y)}c.closePath();c.globalAlpha=.45;c.fill();c.globalAlpha=1;c.stroke()}
   else if(type==='radial')for(let i=0;i<96;i++){const theta=i*Math.PI*2/96+t*.07,v=f[Math.floor(i*f.length/96)]||0;const r=R*.39;line([[cx+Math.cos(theta)*r,cy+Math.sin(theta)*r],[cx+Math.cos(theta)*(r+v*R*.62*amp),cy+Math.sin(theta)*(r+v*R*.62*amp)]])}
   else for(let j=1;j<=8;j++){c.globalAlpha=.3+j*.085;c.lineWidth=1.5+Math.min(5,bass*4);c.beginPath();c.arc(cx,cy,R*j/9*(.72+peak*.3)+Math.max(0,f[j*3%f.length])*R*.06,0,Math.PI*2);c.stroke()}
   c.globalAlpha=1;
  }else if(type==='fractal'){
   const branch=(x,y,len,angle,depth)=>{if(depth<=0||len<2)return;let ex=x+Math.cos(angle)*len,ey=y+Math.sin(angle)*len;c.globalAlpha=.35+depth*.085;c.lineWidth=Math.max(1,depth*1.05);line([[x,y],[ex,ey]]);const split=.38+energy*.65*amp;const ratio=.64+clamp(bass)*.1;branch(ex,ey,len*ratio,angle-split,depth-1);branch(ex,ey,len*ratio,angle+split,depth-1)};
   if(mode==='double'){branch(w*.22,h*.93,h*.16*(.8+bass*.3),-Math.PI/2,6);branch(w*.78,h*.93,h*.16*(.8+bass*.3),-Math.PI/2,6);branch(cx,h*.93,h*.22*(.8+bass*.3),-Math.PI/2,7)}
   else branch(cx,h*.91,h*.24*(.8+bass*.3),-Math.PI/2,7);c.globalAlpha=1;
  }else if(type==='spiral'){
   for(let j=0;j<5;j++){const pts=[];for(let i=0;i<160;i++){const x=i/159,theta=x*10*Math.PI+j*Math.PI*2/5+t*.1,r=R*x*(.75+(f[i%f.length]||0)*.35*amp);pts.push([cx+Math.cos(theta)*r,cy+Math.sin(theta)*r])}c.globalAlpha=.55+j*.1;line(pts)}c.globalAlpha=1;
  }else if(type==='laser'){
   for(let j=0;j<13;j++){c.globalAlpha=.15+energy*.7;line([[cx,h*.35],[j*w/12,h]])}
   for(let j=0;j<9;j++){const y=h*.38+(j/8)**2*h*.6;line([[0,y],[w,y]])}
   c.globalAlpha=1;line(f.map((v,i)=>[i*w/(f.length-1),h*.35-v*h*.28*amp]));
  }else if(type==='stars'){
   for(let i=0;i<100;i++){const angle=i*2.39996+t*.06,r=R*Math.sqrt((i+1)/100)*(.6+(f[i%f.length]||0)*.5*amp);c.globalAlpha=.25+(f[i%f.length]||0)*.7;c.beginPath();c.arc(cx+Math.cos(angle)*r,cy+Math.sin(angle)*r,1+peak*3,0,Math.PI*2);c.fill()}c.globalAlpha=1;
  }
 }
}
