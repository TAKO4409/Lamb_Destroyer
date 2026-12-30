import test from 'node:test'
import assert from 'node:assert/strict'
import {resolveDamage} from '../src/logic/damageSystem.mjs'
import {createTargets,flightHits,createFlightMotion} from '../src/logic/destruction.mjs'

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

test('surviving wall shields rear crate even when targets are reversed',()=>{
  const [crate,,,,,wall]=createTargets()
  wall.x=wall.z=crate.z=0
  crate.x=5
  const hits=flightHits([crate,wall])(p(-6),p(8),1.4,1)
  assert.deepEqual(hits.map(h=>h.id),[wall.id])
  assert.equal(wall.hp,180)
  assert.equal(crate.hp,10)
})
test('one HP gate blocks even with zero damage; breaking it restores continuation',()=>{
  const [crate,,,,,wall]=createTargets()
  wall.x=wall.z=crate.z=0
  crate.x=5
  wall.hp=1
  const blocked=flightHits([crate,wall])(p(-6),p(8),1.4,1)
  assert.equal(blocked[0].damage,0)
  assert.equal(crate.hp,10)
  const hits=flightHits([crate,wall])(p(-6),p(8),1.4,4)
  assert.deepEqual(hits.map(h=>h.id),[wall.id,crate.id])
  assert.equal(crate.hp,0)
})

test('normal rebound stays on the near side across frame rates and directions',()=>{
  for(const fps of [30,60,120]) for(const sign of [-1,1]) for(const i of [2,3,4,5]){
    const t=createTargets()[i]
    t.x=t.z=0
    const pos=p(sign*5)
    const move=createFlightMotion([t],{x:-sign,z:0},{distance:10,duration:1})
    let count=0
    for(let n=0;n<fps;n++){
      count+=move(pos,0,1/fps,1).length
      assert.ok(pos.x*sign>=t.w+.6-1e-8)
    }
    assert.equal(count,1)
    const face=t.w+.6
    assert.ok(Math.abs(pos.x*sign-(face+.001+(5+face)*.5))<1e-7)
  }
})
test('glancing blow reverses normal, retains tangent, loses speed',()=>{
  const wall=createTargets()[5]
  wall.x=wall.z=0
  const pos=p(-5)
  const move=createFlightMotion([wall],{x:.8,z:.6},{distance:10,duration:1})
  move(pos,0,.3,1)
  const before={...pos}
  move(pos,0,.1,1)
  assert.ok(Math.abs(pos.x-before.x+.4)<1e-8)
  assert.ok(Math.abs(pos.z-before.z-.54)<1e-8)
})
test('rebound can hit another object within the same time step',()=>{
  const [crate,,,,,wall]=createTargets()
  wall.x=wall.z=crate.z=0
  crate.x=-7
  const pos=p(-5)
  const move=createFlightMotion([crate,wall],{x:1,z:0},{distance:10,duration:1})
  const hits=move(pos,0,1,2)
  assert.deepEqual(hits.map(h=>h.id),[wall.id,crate.id])
  assert.equal(crate.hp,0)
  assert.ok(pos.x<-5)
})
