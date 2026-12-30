import test from 'node:test'
import assert from 'node:assert/strict'
import {createFlightMotion,createTargets} from '../src/logic/destruction.mjs'
import {createRoundTracker} from '../src/logic/roundTracker.mjs'

test('count outbound and reflected travel, excluding separation and height',()=>{
  const wall=createTargets()[5]
  wall.x=wall.z=0
  const pos={x:-5,y:0,z:0}
  let metres=0
  const move=createFlightMotion([wall],{x:1,z:0},{distance:10,duration:1},d=>metres+=d)
  move(pos,1,1,1)
  assert.ok(Math.abs(metres-6)<1e-8)
  assert.equal(wall.hp>0,true)
})
test('clamped travel excludes movement beyond the boundary',()=>{
  let metres=0
  const move=createFlightMotion([],{x:1,z:0},{distance:10,duration:1},d=>metres+=d)
  move({x:21,y:0,z:0},1,1,1)
  assert.equal(metres,1)
})
test('one settlement and one credit per map object, even with delayed events',()=>{
  const map=createRoundTracker(createTargets(),({distance,destroyed})=>({score:distance+destroyed.length}))
  const a=map.begin()
  assert.throws(()=>map.begin())
  a.recordDistance(4)
  for(const id of [0,0,999]) a.recordHit({id,destroyedNow:true})
  a.recordHit({id:1,destroyedNow:false})
  assert.deepEqual(a.finish(),{score:5,rounds:1,totalScore:5,cleared:1,total:12})
  const b=map.begin()
  a.recordDistance(100)
  assert.equal(a.finish(),null)
  b.recordHit({id:0,destroyedNow:true})
  assert.deepEqual(b.finish(),{score:0,rounds:2,totalScore:5,cleared:1,total:12})
})
