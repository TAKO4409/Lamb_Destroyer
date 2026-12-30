import test from 'node:test'
import assert from 'node:assert/strict'
import {getLaunch,sampleFlight,applyDogHit} from '../src/logic/dogFlight.mjs'
import {safeLanding} from '../src/logic/spawn.mjs'
import {createController} from '../src/input/controller.mjs'
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9)
test('DS-003 low arc and endpoints across frame rates',()=>{
  for(const [c,d,t,h,cost] of [[-1,4,.6,.45,5],[.5,9,1,.85,10],[2,14,1.4,1.25,15]]){
    const launch=getLaunch(c)
    near(launch.duration,t)
    near(launch.ramCost,cost)
    near(sampleFlight(launch,t/2).height,h)
    near(sampleFlight(launch,t/2).distance,d/2)
    for(const fps of [30,60,120]){
      let elapsed=0
      while(elapsed<t) elapsed+=1/fps
      assert.deepEqual(sampleFlight(launch,elapsed),{distance:d,height:0})
    }
  }
})
test('HP and object costs, landing and depletion',()=>{
  const hp=applyDogHit(100,{type:'ram',charge:.5}).hpAfter
  assert.equal(hp,90)
  for(const [kind,cost] of Object.entries({crate:2,barrel:3,fence:5,rock:10,car:15,house:20})){
    const next=applyDogHit(hp,{type:'impact',kind}).hpAfter
    assert.equal(applyDogHit(next,{type:'land'}).hpAfter,90-cost)
  }
  assert.deepEqual(applyDogHit(8,{type:'impact',kind:'house'}),{hpAfter:0,hpLost:8,depleted:true})
  assert.deepEqual(applyDogHit(0,{type:'land'}),{hpAfter:0,hpLost:0,depleted:true})
})
test('invalid inputs',()=>{
  for(const fn of [()=>getLaunch(NaN),()=>sampleFlight(null,0),()=>sampleFlight(getLaunch(1),Infinity),
    ()=>applyDogHit(101,{type:'land'}),()=>applyDogHit(1,{type:'impact',kind:'constructor'}),
    ()=>applyDogHit(1,{type:'impact',kind:Symbol()})]) assert.throws(fn,RangeError)
})
test('stay, correct nearby, fail safely if trapped',()=>{
  const p={x:1,z:2}
  assert.deepEqual(safeLanding(p,[]),p)
  const obstacle={...p,w:.7,d:.7,hp:10}
  const result=safeLanding(p,[obstacle])
  near(Math.hypot(result.x-1,result.z-2),1.4)
  assert.equal(safeLanding(p,[{...obstacle,w:40,d:40}]),null)
})
test('release once, cancel, background and simultaneous input',()=>{
  let time=0
  const target=Object.assign(new EventTarget(),{document:new EventTarget()})
  const input=createController(()=>({}),target,()=>time)
  input.hold();time=520;input.release(true)
  assert.equal(input.charge,.5)
  assert.equal(input.read().ram,true)
  assert.equal(input.read().ram,false)
  input.hold();input.release(false)
  assert.equal(input.read().ram,false)
  input.hold();target.dispatchEvent(new Event('blur'));input.release(true)
  assert.equal(input.read().ram,false)
  input.hold();time=2000
  target.dispatchEvent(Object.assign(new Event('keyup'),{code:'Space'}))
  assert.equal(input.charging,true)
  input.release(true)
  assert.equal(input.charge,1)
  input.dispose()
})
