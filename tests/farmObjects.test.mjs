import test from 'node:test'
import assert from 'node:assert/strict'
import {FARM_OBJECTS as objects} from '../src/logic/farmObjects.mjs'
import {createTargets} from '../src/logic/destruction.mjs'
import {applyDogHit} from '../src/logic/dogFlight.mjs'
import {scoreRound} from '../src/logic/scoreSystem.mjs'

test('farm catalog is immutable and vegetation and scarecrow is optional',()=>{
  assert.ok(Object.isFrozen(objects))
  assert.equal(Object.keys(objects).length,18)
  const zones=new Set(['storage','residence','machinery','livestock','nature','crops'])
  for(const [kind,t] of Object.entries(objects)){
    assert.ok(Object.isFrozen(t)&&Object.isFrozen(t.zones))
    assert.ok(t.zones.length && t.zones.every(z=>zones.has(z)))
    assert.equal(t.requiredForClear,!['tree','bush','cropPatch','scarecrow'].includes(kind))
    for(const v of [t.w,t.d,t.h]) assert.ok(Number.isFinite(v)&&v>0)
    for(const v of [t.hp,t.points,t.impactCost]) assert.ok(Number.isSafeInteger(v)&&v>0)
  }
})

test('legacy collision, damage and score values stay compatible',()=>{
  const targets=createTargets(0)
  for(const kind of ['crate','barrel','fence','rock','car','house']){
    const t=targets.find(t=>t.kind===kind)
    const o=objects[kind]
    for(const key of ['name','w','d','h','hp']) assert.equal(o[key],t[key])
    assert.equal(o.impactCost,applyDogHit(100,{type:'impact',kind}).hpLost)
    assert.equal(o.points,scoreRound({distance:0,destroyed:[t]}).destructionPoints)
  }
})
