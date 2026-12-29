/**
 * Volume normalization: integrated loudness (ITU-R BS.1770-4 / EBU R128)
 * measured once per track, applied as one fixed gain. Dynamics are untouched.
 * Same algorithm as rust/core/src/loudness.rs.
 */
export const NORMALIZE_MODES=['track','album','off'];
export const TARGETS=[-18,-16,-14,-12];
export const MAX_BOOST_DB=6;
// Analysis budget for the web and Android: decoded PCM stays under ~64 MB.
export const LOUDNESS_LIMITS=Object.freeze({maxBytes:80*1024*1024,maxSeconds:1200,maxFrames:8e6,rate:16000,minRate:8000});

function kWeighting(rate){
  let f0=1681.974450955533,g=3.999843853973347,q=.7071752369554196,k=Math.tan(Math.PI*f0/rate);
  const vh=10**(g/20),vb=vh**.4996667741545416;let a0=1+k/q+k*k;
  const shelf=[(vh+vb*k/q+k*k)/a0,2*(k*k-vh)/a0,(vh-vb*k/q+k*k)/a0,2*(k*k-1)/a0,(1-k/q+k*k)/a0];
  f0=38.13547087602444;q=.5003270373238773;k=Math.tan(Math.PI*f0/rate);a0=1+k/q+k*k;
  const hp=[1,-2,1,2*(k*k-1)/a0,(1-k/q+k*k)/a0];
  return [shelf,hp];
}
const lufsOf=e=>-.691+10*Math.log10(e);
/** channels: Float32Array per channel (1 or 2 used). Returns {lufs, peak} (peak in dBFS) or null. */
export function measureLoudness(channels,rate){
  const n=channels?.[0]?.length||0;if(!n||!(rate>0))return null;
  const sub=Math.round(rate/10),subs=[];const energy=new Float64Array(Math.floor(n/sub));let peak=0;
  // Mono files count once; stereo channels are summed (BS.1770 weights 1.0 for L/R).
  for(const c of channels.slice(0,2)){
    const [s,h]=kWeighting(rate);let s1=0,s2=0,h1=0,h2=0;
    for(let i=0,b=0,acc=0,cnt=0;i<n;i++){
      const x=c[i]||0;const ax=x<0?-x:x;if(ax>peak)peak=ax;
      const y=s[0]*x+s1;s1=s[1]*x-s[3]*y+s2;s2=s[2]*x-s[4]*y;
      const z=h[0]*y+h1;h1=h[1]*y-h[3]*z+h2;h2=h[2]*y-h[4]*z;
      acc+=z*z;if(++cnt===sub){if(b<energy.length)energy[b++]+=acc/sub;acc=0;cnt=0}
    }
  }
  if(channels.length===1)for(let i=0;i<energy.length;i++)energy[i]*=2;
  for(let i=0;i+3<energy.length;i++)subs.push((energy[i]+energy[i+1]+energy[i+2]+energy[i+3])/4);
  const abs=subs.filter(e=>e>0&&lufsOf(e)>-70);if(!abs.length)return null;
  const rel=lufsOf(abs.reduce((a,b)=>a+b,0)/abs.length)-10;
  const gated=abs.filter(e=>lufsOf(e)>rel);if(!gated.length)return null;
  return {lufs:lufsOf(gated.reduce((a,b)=>a+b,0)/gated.length),peak:peak>0?20*Math.log10(peak):-120};
}
/** Gain in dB that brings `lufs` to `target`: at most +MAX_BOOST_DB, never pushing the peak above -1 dBFS. */
export function gainDb(lufs,peakDb,target=-14,maxBoost=MAX_BOOST_DB){
  if(!Number.isFinite(lufs))return 0;
  let db=Math.min(target-lufs,maxBoost);
  if(db>0&&Number.isFinite(peakDb))db=Math.min(db,Math.max(0,-1-peakDb));
  return db;
}
/** Energy mean of the album's measured tracks (ReplayGain-style album level). */
export function albumMean(values){
  const v=values.filter(Number.isFinite);if(!v.length)return null;
  return 10*Math.log10(v.reduce((a,x)=>a+10**(x/10),0)/v.length);
}
export const albumKey=t=>(t.album||'').trim()?((t.album||'').trim()+'\u0000'+((t.albumArtist||t.artist||'').trim())).toLowerCase():null;
/** Linear gain for one track. albums: Map albumKey → album LUFS. */
export function trackGain(track,mix,albums){
  const l=track?.loudness;if(!l||!Number.isFinite(l.lufs)||mix?.normalize==='off')return 1;
  const lufs=mix?.normalize==='album'?albums?.get(albumKey(track))??l.lufs:l.lufs;
  return 10**(gainDb(lufs,l.peak,Number(mix?.targetLufs)||-14)/20);
}
export function albumLevels(tracks){
  const groups=new Map();
  for(const t of tracks){const k=albumKey(t);if(k&&Number.isFinite(t.loudness?.lufs)){if(!groups.has(k))groups.set(k,[]);groups.get(k).push(t.loudness.lufs)}}
  return new Map([...groups].map(([k,v])=>[k,albumMean(v)]));
}
/** ReplayGain 2 tags use a -18 LUFS reference: loudness = -18 - gain. */
export function fromReplayGain(tags){
  const gain=Number.parseFloat(tags?.rgTrackGain);if(!Number.isFinite(gain))return null;
  const peak=Number.parseFloat(tags.rgTrackPeak);
  return {lufs:-18-gain,peak:peak>0?20*Math.log10(peak)+.5:-1,source:'tag'};
}
export function canMeasure(track,bytes=track?.size){
  return Number.isFinite(bytes)&&bytes>0&&bytes<=LOUDNESS_LIMITS.maxBytes&&(!Number.isFinite(track?.duration)||track.duration<=LOUDNESS_LIMITS.maxSeconds);
}
/** Decode once at a low rate and measure. Long files get a lower rate so memory stays bounded. */
export async function analyzeLoudness(blob,track){
  const Context=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
  if(!Context||!canMeasure(track,blob.size))return null;
  const seconds=Number(track?.duration)||300;
  const rate=Math.max(LOUDNESS_LIMITS.minRate,Math.min(LOUDNESS_LIMITS.rate,Math.floor(LOUDNESS_LIMITS.maxFrames/seconds)));
  const ctx=new Context(1,1,rate);
  const pcm=await ctx.decodeAudioData(await blob.arrayBuffer());
  const channels=Array.from({length:Math.min(2,pcm.numberOfChannels)},(_,i)=>pcm.getChannelData(i));
  const m=measureLoudness(channels,pcm.sampleRate);
  // Resampling to a low rate hides some high-frequency peaks: keep 1 dB of extra margin.
  return m?{lufs:Math.round(m.lufs*100)/100,peak:Math.round((m.peak+1)*100)/100,source:'scan'}:{lufs:null,source:'scan'};
}
