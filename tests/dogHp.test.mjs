import test from 'node:test'
import assert from 'node:assert/strict'
import {MAX_DOG_HP_LEVEL,getMaxDogHp,getDogHpCost,applyDogHit} from '../src/logic/dogFlight.mjs'

test('dog HP and prices through cap',()=>{
  assert.equal(MAX_DOG_HP_LEVEL,11)
  const levels=Array.from({length:11},(_,i)=>i+1)
  assert.deepEqual(levels.map(getMaxDogHp),[100,110,120,130,140,150,160,170,180,190,200])
  assert.deepEqual(levels.map(getDogHpCost),[70,105,158,236,354,532,797,1196,1794,2691,null])
  for(const level of [0,12,1.5,'2']) for(const fn of [getMaxDogHp,getDogHpCost]) assert.throws(()=>fn(level),RangeError)
})
test('full charge, impact, landing and depletion',()=>{
  const hit={type:'impact',kind:'house'}
  const ram=applyDogHit(200,{type:'ram',charge:1},200)
  assert.equal(ram.hpAfter,185)
  const impact=applyDogHit(ram.hpAfter,hit,200)
  assert.equal(impact.hpAfter,165)
  assert.equal(applyDogHit(impact.hpAfter,{type:'land'},200).hpAfter,165)
  assert.deepEqual(applyDogHit(8,hit),{hpAfter:0,hpLost:8,depleted:true})
  assert.equal(applyDogHit(100,hit).hpAfter,80)
})
test('dog HP bounds and legacy default',()=>{
  for(const [hp,max] of [[101],[111,110],[201,200],[0,105],[0,90],[0,210],[-1,100],[1.5,100]])
    assert.throws(()=>applyDogHit(hp,{type:'land'},max),RangeError)
})
