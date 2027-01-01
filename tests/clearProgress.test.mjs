import test from 'node:test'
import assert from 'node:assert/strict'
import {getClearProgress as progress} from '../src/logic/clearProgress.mjs'
import {advance} from '../src/core/state.mjs'
import {createRoundTracker} from '../src/logic/roundTracker.mjs'
import {FARM_OBJECTS} from '../src/logic/farmObjects.mjs'

test('DS-019: rounded thresholds, empty maps and safe integer extremes',()=>{
  for(const [cleared,total,threshold,percent,canFinish,complete] of [
    [0,0,0,0,false,false],[24,41,25,58,false,false],[25,41,25,60,true,false],
    [30,51,31,58,false,false],[31,51,31,60,true,false],[51,51,31,100,true,true],
    [3,5,3,60,true,false],[9007199254740990,9007199254740991,5404319552844595,99,true,false]
  ]){
    const input=Object.freeze({cleared,total})
    assert.deepEqual(progress(input),{cleared,total,threshold,percent,canFinish,complete})
    assert.notEqual(progress(input),progress(input))
  }
})
test('invalid counts rejected',()=>{
  for(const input of [null,undefined,{}, {cleared:-1,total:1},{cleared:2,total:1},{cleared:0,total:2**53},{cleared:.5,total:1}])
    assert.throws(()=>progress(input),RangeError)
})
test('optional props do not unlock finish, windmill can remain at 60%',()=>{
  const targets=['crate','car','barn','house','windmill','tree','bush','cropPatch','scarecrow']
    .map((kind,id)=>({id,kind,...FARM_OBJECTS[kind]}))
  const tracker=createRoundTracker(targets,()=>({score:0}))
  function hit(...ids){
    const round=tracker.begin()
    for(const id of ids) round.recordHit({id,destroyedNow:true})
    return progress(round.finish())
  }
  assert.equal(hit(5,6,7,8).cleared,0)
  assert.equal(hit(0,1).canFinish,false)
  const p=hit(2)
  assert.equal(p.percent,60)
  assert.ok(p.canFinish && !p.complete)
  assert.equal(advance('settle','finish',2),'explore')
  assert.equal(advance('explore','cashOut'),'cleared')
  assert.equal(advance('flight','cashOut'),'flight')
  assert.ok(hit(3,4).complete)
})
