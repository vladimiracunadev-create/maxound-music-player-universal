import test from 'node:test';
import assert from 'node:assert/strict';
import {playbackSpeed,formatRate,bpmValue,tempoBpm,rateForBpm,builtInProfiles,captureProfile,restoreProfiles,profileMatches} from '../www/profiles.js';
import {ListeningHistory} from '../www/history.js';
test('validate playback rates and manual tempo conversions',()=>{
 assert.deepEqual([playbackSpeed(0),playbackSpeed(3),playbackSpeed(.1),playbackSpeed(1.234),playbackSpeed('bad')],[1,2,.5,1.23,1]);
 assert.equal(formatRate(1.5),'1.5×');assert.equal(formatRate(1),'1×');assert.equal(bpmValue(''),null);
 assert.equal(tempoBpm(120,1.25),150);assert.equal(rateForBpm(120,180),1.5);
 assert.equal(rateForBpm(100,250),null);assert.equal(rateForBpm(null,120),null);
});
test('built-in profiles retain EQ and volume; custom modes are sanitized and compare normalized settings',()=>{
 const profiles=builtInProfiles();assert.equal(profiles.length,5);
 const fast=profiles.find(p=>p.id==='fast');
 assert.equal(fast.settings.playbackRate,1.25);assert.equal(fast.settings.showSession,true);
 assert.equal(fast.settings.mix.seconds,4);assert.equal(fast.settings.volume,undefined);
 const s={...fast.settings,volume:.4,eq:Array(7).fill(2)};
 const prefs={showSession:true};
 assert.equal(profileMatches(fast,s,prefs),true);
 assert.equal(profileMatches(fast,{...s,playbackRate:1.5},prefs),false);
 const restored=restoreProfiles([{id:'fast',name:'Bad',settings:s},{id:'mine',name:' My workout ',settings:captureProfile(s,prefs)},{id:'mine',name:'Duplicate',settings:s}]);
 assert.equal(restored.length,1);assert.equal(restored[0].name,'My workout');
 assert.equal(restored[0].settings.volume,.4);assert.equal(profileMatches(restored[0],s,prefs),true);
});
test('history measures listening seconds at old and new speeds, excluding pauses',async()=>{
 let now=0;const data=[];
 const h=new ListeningHistory({now:()=>now,date:()=>10000+now,id:()=> 'visit',persist:async rows=>data.push(...rows)});
 const obs=(position,playing,rate)=>h.observe({key:'a',track:{id:'a'},position,playing,rate});
 obs(0,true,1.5);now+=2000;obs(3,true,.5);now+=4000;obs(5,false,.5);
 now+=5000;obs(5,true,2);now+=1000;obs(7,false,2);await h.flush();
 assert.equal(data.at(-1).elapsedMs,7000);
});
