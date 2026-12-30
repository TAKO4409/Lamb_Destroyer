import test from 'node:test'
import assert from 'node:assert/strict'
import {scoreRound} from '../src/logic/scoreSystem.mjs'
import {createRoundTracker} from '../src/logic/roundTracker.mjs'
import {createFlightMotion,createTargets} from '../src/logic/destruction.mjs'
const item=(kind,id=0)=>Object.freeze({id,kind})
test('DS-004 empty and duplicate IDs',()=>{
  assert.deepEqual(scoreRound({distance:6,destroyed:[]}),
    {distancePoints:60,destructionPoints:0,count:0,multiplier:1,score:60})
  const destroyed=Object.freeze([item('crate'),item('crate'),item('barrel',1),item('fence',2)])
  assert.deepEqual(scoreRound({distance:10,destroyed}),
    {distancePoints:100,destructionPoints:500,count:3,multiplier:1.5,score:900})
  assert.equal(scoreRound({distance:.04,destroyed}).score,751)
})
test('all thresholds and object values',()=>{
  for(const [count,multiplier] of [1,1,1,1.5,1.5,2,2,2,3,3].entries()){
    const destroyed=Array.from({length:count},(_,id)=>item('crate',id))
    assert.equal(scoreRound({distance:0,destroyed}).score,100*count*multiplier)
  }
  for(const [kind,value] of Object.entries({crate:100,barrel:150,fence:250,rock:500,car:1000,house:3000})){
    assert.equal(scoreRound({distance:0,destroyed:[item(kind)]}).score,value)
  }
})
test('invalid arguments consistently throw RangeError',()=>{
  for(const x of [null,undefined,{},...[Infinity,-1,Number.MAX_VALUE].map(distance=>({distance,destroyed:[]})),
    ...[null,[null],[item('constructor')],[item('rock',-1)],[item('rock'),item('car')]].map(destroyed=>({distance:0,destroyed}))]){
    assert.throws(()=>scoreRound(x),RangeError)
  }
})
test('real flight: rebound scores distance, partial damage earns no destruction points',()=>{
  const wall=createTargets()[5]
  wall.x=wall.z=0
  const round=createRoundTracker([wall],scoreRound).begin()
  const move=createFlightMotion([wall],{x:1,z:0},{distance:10,duration:1},round.recordDistance)
  move({x:-5,y:0,z:0},1,1,1).forEach(round.recordHit)
  const result=round.finish()
  assert.equal(result.score,60)
  assert.equal(result.cleared,0)
  assert.equal(round.finish(),null)
})
