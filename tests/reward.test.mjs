import test from 'node:test'
import assert from 'node:assert/strict'
import {settleReward,getReward,getUpgradeCost} from '../src/logic/economy.mjs'
import {createProgression} from '../src/core/progression.mjs'
import {createTargets,createFlightMotion} from '../src/logic/destruction.mjs'
import {getLaunch,sampleFlight} from '../src/logic/dogFlight.mjs'
import {scoreRound} from '../src/logic/scoreSystem.mjs'
import {createRoundTracker} from '../src/logic/roundTracker.mjs'
for(const fps of [20,30,60,90,120,144]) test('crate '+fps,()=>{
 const targets=[{...createTargets(0).find(t=>t.kind==="crate"),id:0,x:0,z:-3.7}],round=createRoundTracker(targets,scoreRound).begin(),launch=getLaunch(0),p={x:0,y:0,z:-2}
 const move=createFlightMotion(targets,{x:0,z:-1},launch,round.recordDistance)
 let t=0
 while(t<launch.duration){let dt=Math.min(1/fps,launch.duration-t);t=Math.min(launch.duration,t+dt);move(p,sampleFlight(launch,t).height,dt,1).forEach(round.recordHit)}
 assert.equal(getReward(round.finish(),1),5)
})
for(const [destructionPoints,l,n,expected,rest] of [[100,2,10,41,200],[150,6,10,69,0],[500,7,5,118,0]]) test('carry '+l,()=>{
 let total=0,c=0
 for(let i=0;i<n;i++){
  const r=settleReward({distancePoints:0,destructionPoints},l,c)
  c=r.carryMills
  total+=r.coins
  const air=settleReward({distancePoints:140,destructionPoints:0},l,c)
  assert.equal(air.coins,3)
  assert.equal(air.carryMills,c)
 }
 assert.deepEqual([total,c],[expected,rest])
})
test('legacy save, duplicate, buy, reload',()=>{
 let raw=JSON.stringify({version:1,coins:60,levels:{speed:1,force:1,power:1,income:2}})
 const open=()=>createProgression(()=>({getItem:()=>raw,setItem:(_,v)=>{raw=v}}))
 let p=open()
 for(const rounds of [1,1]) p.settle({rounds,distancePoints:0,destructionPoints:100},2)
 p.buy('speed')
 assert.equal(open().view(false).coins,4)
 assert.equal(JSON.parse(raw).carryMills,120)
 p=open()
 p.settle({rounds:1,distancePoints:0,destructionPoints:100},2)
 assert.equal(JSON.parse(raw).carryMills,240)
})
test('boundaries and caps',()=>{
 for(const d of [40,80,120]){
  assert.equal(getReward({distancePoints:d-.01,destructionPoints:0},10),d/40-1)
  assert.equal(getReward({distancePoints:d-1e-12,destructionPoints:0},1),d/40)
 }
 assert.equal(getUpgradeCost('income',10),null)
 assert.equal(settleReward({distancePoints:0,destructionPoints:9007199254740*25},1,999).carryMills,999)
 assert.throws(()=>settleReward({distancePoints:1,destructionPoints:0},2,1000),RangeError)
})
