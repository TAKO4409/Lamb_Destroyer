import test from 'node:test'
import assert from 'node:assert/strict'
import {getMaxStamina,getStaminaCost,canStartRun,stepStamina,spendRam} from '../src/logic/stamina.mjs'
import {createProgression} from '../src/core/progression.mjs'
import {createTargets,createFlightMotion} from '../src/logic/destruction.mjs'
import {createController} from '../src/input/controller.mjs'
const base={level:1,current:100,running:true,moving:true,phase:'explore'}
for(const fps of [30,60,120]) test('run '+fps,()=>{
 let s=base
 for(let i=0;i<3.2*fps;i++) s=stepStamina({...base,...s,dt:1/fps})
 assert(Math.abs(s.current-84)<1e-6)
})
test('exhaustion and recovery',()=>{
 assert.deepEqual(stepStamina({...base,dt:20}),{current:0,running:false})
 assert(!canStartRun(14,1)&&canStartRun(15,1))
 for(const phase of ['charge','dash','paused']) assert.equal(stepStamina({...base,current:45,phase,dt:5}).current,45)
 for(const phase of ['flight','settle']) assert.equal(stepStamina({...base,current:0,running:false,phase,dt:1}).current,12)
 assert.equal(stepStamina({...base,current:0,running:false,dt:1}).current,8)
 assert.deepEqual(spendRam({current:40,level:1,charge:1}),{ok:true,current:0,cost:40})
 assert.deepEqual(spendRam({current:39,level:1,charge:1}),{ok:false,current:39,cost:40})
})
test('shop migration and carry',()=>{
 let raw=JSON.stringify({version:1,coins:80,carryMills:960,levels:{power:4,speed:1,force:1,income:4}})
 const open=()=>createProgression(()=>({getItem:()=>raw,setItem:(_,v)=>{raw=v}}))
 const p=open()
 assert.equal(p.staminaLevel,1)
 p.buy('stamina')
 p.settle({rounds:1,distancePoints:999,destructionPoints:0},4)
 assert.equal(open().view(false).coins,0)
 assert.equal(open().snapshot().maxStamina,125)
 assert.equal(JSON.parse(raw).carryMills,960)
 assert.deepEqual([1,2,3,4,5].map(getStaminaCost),[80,128,205,328,null])
 assert.equal(getMaxStamina(5),200)
})
test('all targets can break at Lv.1',()=>{
 for(const t of createTargets(0)){
   t.hp=1
   const p={x:t.x-t.w-1,z:t.z,y:0}
   const move=createFlightMotion([t],{x:1,z:0},{distance:10,duration:1})
   assert.deepEqual(move(p,0,.05,1),[])
   assert.equal(t.hp,1)
   assert(move(p,0,.05,1)[0].destroyedNow)
 }
})
test('toggle is consumed once',()=>{
 const target=new EventTarget()
 target.document=new EventTarget()
 const input=createController(()=>({x:0,y:0}),target)
 input.toggleRun()
 assert(input.read().toggleRun)
 assert(!input.read().toggleRun)
 target.dispatchEvent(Object.assign(new Event('keydown'),{code:'ShiftLeft'}))
 assert(input.read().toggleRun)
 input.dispose()
})

