import {deadline} from './async-control.js';
// Applies only while the app is visible. Never changes system brightness or lock settings.
export class ScreenAwake{
 constructor({request,release,onStatus=()=>{},visible=()=>true,timeout=6000}){
  Object.assign(this,{request,release,onStatus,visible,timeout});this.policy='off';this.playing=false;this.handle=null;this.desired=false;this.epoch=0;this.chain=Promise.resolve();this.state='off';
 }
 report(state){if(this.state!==state){this.state=state;this.onStatus(state)}}
 update(policy=this.policy,playing=this.playing,{retry=false}={}){
  this.policy=policy;this.playing=!!playing;
  const want=this.visible()&&(policy==='always'||(policy==='playing'&&this.playing));
  if(want===this.desired&&!retry){if(!want)this.report(policy==='off'?'off':'standby');return this.chain}
  this.desired=want;const epoch=++this.epoch;
  this.chain=this.chain.catch(()=>{}).then(async()=>{
   if(epoch!==this.epoch)return;
   if(!want){const h=this.handle;this.handle=null;if(h)try{await deadline(Promise.resolve().then(()=>this.release(h)),this.timeout,'Screen release timed out')}catch{this.report('unavailable');return}if(epoch!==this.epoch)return;this.report(policy==='off'?'off':'standby');return}
   if(this.handle&&!this.handle.released){this.report('active');return}
   if(this.handle?.released)this.handle=null;
   this.report('pending');
   try{
    const h=await deadline(Promise.resolve().then(()=>this.request()),this.timeout,'Screen request timed out',{onLateResolve:h=>{if(h&&(!this.desired||!h.kind||this.handle&&this.handle.kind!==h.kind))return this.release(h)}});
    if(!h)throw new Error('Unsupported screen wake lock');
    if(epoch!==this.epoch){await deadline(Promise.resolve().then(()=>this.release(h)),this.timeout).catch(()=>{});return}
    this.handle=h;h.addEventListener?.('release',()=>{if(this.handle!==h)return;this.handle=null;this.report(this.desired?'released':'standby')},{once:true});
    this.report(h.released?'released':'active');
   }catch{if(epoch===this.epoch)this.report('unavailable')}
  });return this.chain
 }
}
export const wantsWake=(policy,playing,visible)=>!!visible&&(policy==='always'||(policy==='playing'&&!!playing));
