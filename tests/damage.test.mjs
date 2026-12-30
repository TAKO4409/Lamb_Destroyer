import test from 'node:test'
import assert from 'node:assert/strict'
import {resolveDamage} from '../src/logic/damageSystem.mjs'
import {createTargets,flightHits} from '../src/logic/destruction.mjs'

test('DS-002 threshold, upgrade, no resurrection',()=>{
  for(const [hp,powerLevel,hpAfter,damage,destroyedNow] of [
    [15,1,1,14,false],[1,1,1,0,false],[1,2,0,1,true],[0,2,0,0,false]
  ]) assert.deepEqual(resolveDamage(Object.freeze({hp,minLevel:2,powerLevel,speed:10})),{hpAfter,damage,destroyedNow})
})
test('invalid parameters and zero speed',()=>{
  const valid={hp:20,minLevel:1,powerLevel:1,speed:0}
  assert.equal(resolveDamage(valid).damage,0)
  for(const args of [null,undefined,{}, ...[{hp:-1},{minLevel:0},{powerLevel:1.5},{speed:Infinity},{speed:-1}].map(v=>({...valid,...v}))]){
    assert.throws(()=>resolveDamage(args),RangeError)
  }
})
const p=(x,y=0)=>({x,y,z:0})
test('continuous contact, exit, reentry and carryover',()=>{
  const house=createTargets().find(t=>t.kind==='house')
  house.x=house.z=0
  const hit=flightHits([house])
  assert.equal(hit(p(-5),p(0),.5,1)[0].hpAfter,180)
  assert.equal(hit(p(0),p(1),.1,1).length,0)
  assert.equal(hit(p(1),p(5),.4,1).length,0)
  assert.equal(hit(p(5),p(0),.5,1)[0].hpAfter,160)
  assert.equal(flightHits([house])(p(0),p(5),.5,1)[0].hpAfter,140)
})
test('overflight, tunneling and no repeated destruction',()=>{
  const t=createTargets()[0]
  t.z=0
  const hit=flightHits([t])
  assert.deepEqual(hit(p(-4,3),p(4,3),.05,1),[])
  assert.equal(hit(p(-4),p(4),.05,1)[0].destroyedNow,true)
  assert.deepEqual(hit(p(4),p(-4),.05,1),[])
})
