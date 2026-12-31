import test from 'node:test'
import assert from 'node:assert/strict'
import {TARGET_HP,resolveDamage,getPowerCost,getPowerMultiplier} from '../src/logic/damageSystem.mjs'
import {createTargets} from '../src/logic/destruction.mjs'
import {createProgression} from '../src/core/progression.mjs'
import {getReward} from '../src/logic/economy.mjs'

test('all six targets use the reviewed durability and reference hit counts',()=>{
 const targets=createTargets(1317)
 for(const t of targets) assert.equal(t.hp,TARGET_HP[t.kind])
 for(const [index,powerLevel] of [1,10,20].entries()){
   const counts=['crate','barrel','fence','rock','car','house'].map(kind=>{
     let hp=TARGET_HP[kind],hits=0
     while(hp>0 && hits<100){
       const hit=resolveDamage({hp,powerLevel,speed:10})
       hp=hit.hpAfter
       hits++
     }
     return hits
   })
   assert.deepEqual(counts,[[1,2,2,6,11,22],[1,1,1,2,4,8],[1,1,1,1,2,3]][index])
 }
})
test('threshold and last HP',()=>{
 const hit=(hp,speed)=>resolveDamage({hp,speed,minLevel:4,powerLevel:1})
 assert.equal(hit(1,.999).damage,0)
 assert.deepEqual(hit(1,1),{hpAfter:0,damage:1,destroyedNow:true})
 assert.equal(hit(0,10).destroyedNow,false)
 for(const l of [0,21]) assert.throws(()=>getPowerCost(l),RangeError)
 assert.throws(()=>resolveDamage(null),RangeError)
 assert.equal(hit(300,6.67).hpAfter,100)
 assert.equal(getReward({distancePoints:140,destructionPoints:0},10),0)
})
test('19 upgrades, save and cap',()=>{
 let raw=JSON.stringify({version:1,coins:51165,levels:{power:1,income:1,force:1,speed:1}})
 const load=()=>createProgression(()=>({getItem:()=>raw,setItem:(_,s)=>{raw=s}}))
 for(let level=1;level<20;level++){
   const p=load()
   assert.equal(p.snapshot().powerLevel,level)
   assert(getPowerMultiplier(level+1)>getPowerMultiplier(level))
   const before=p.view(true).coins
   p.buy('power')
   assert.equal(p.view(true).coins,before-getPowerCost(level))
 }
 const p=load()
 p.buy('power')
 assert.equal(p.snapshot().powerLevel,20)
 assert.equal(p.view(true).coins,0)
 assert.equal(getPowerCost(20),null)
})
test('first clear budgets',()=>{
 for(const [coins,expected] of [[474,5],[988,7]]){
   let remaining=coins,level=1
   while(level<20 && remaining>=getPowerCost(level)) remaining-=getPowerCost(level++)
   assert.equal(level,expected)
 }
})
