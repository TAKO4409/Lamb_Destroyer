import test from 'node:test'
import assert from 'node:assert/strict'
import {findSpawn} from '../src/logic/spawn.mjs'
import {createTargets,occupied} from '../src/logic/destruction.mjs'

test('stuck random source switches to a safe grid point',()=>{
  const targets=createTargets()
  let calls=0
  const pos=findSpawn({x:0,z:0},targets,()=>{calls++;return .5})
  assert.equal(calls,64)
  assert.ok(Math.hypot(pos.x,pos.z)>=5)
  assert.ok(!targets.some(t=>occupied(t,pos,1.6)))
})
test('fully blocked map terminates and ignores a destroyed obstacle',()=>{
  const wall={x:0,z:0,hp:10,w:40,d:40}
  const sheep={x:8,z:8}
  assert.equal(findSpawn(sheep,[wall],()=>.5),null)
  wall.hp=0
  assert.deepEqual(findSpawn(sheep,[wall],()=>.5),{x:0,z:0})
})
test('narrow available strip on a crowded map',()=>{
  const walls=[{x:0,z:-3,w:30,d:14,hp:1},{x:0,z:16,w:30,d:0,hp:1}]
  const point=findSpawn({x:0,z:0},walls,()=>.5)
  assert.equal(point.z,13)
})
