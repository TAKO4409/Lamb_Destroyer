import test from 'node:test'
import assert from 'node:assert/strict'
import {createProgression} from '../src/core/progression.mjs'

function memory(raw=null){
  return {getItem:()=>raw,setItem:(_,s)=>{raw=s}}
}
test('reward once, purchase and reload',()=>{
  const db=memory(), p=createProgression(()=>db)
  for(const rounds of [1,1,2,1]) p.settle({rounds,score:rounds===1?140:290},1)
  assert.equal(p.view(true).coins,55)
  p.buy('power')
  p.buy('force')
  p.buy('force')
  const restored=createProgression(()=>db)
  assert.equal(restored.view(false).coins,5)
  assert.equal(restored.snapshot().distanceMultiplier,1.12)
})
test('purchase does not affect active dash',()=>{
  const db=memory(), p=createProgression(()=>db)
  p.settle({rounds:1,score:800},1)
  const locked=p.snapshot()
  p.buy('income')
  p.settle({rounds:2,score:140},locked.incomeLevel)
  assert.equal(p.view(false).reward.coins,18)
  p.settle({rounds:3,score:140},p.snapshot().incomeLevel)
  assert.equal(p.view(false).reward.coins,22)
})
test('invalid or inaccessible saves remain untouched',()=>{
  for(const raw of ['bad','{"version":2}','{"version":1,"coins":-1}']){
    const db=memory(raw), p=createProgression(()=>db)
    p.settle({rounds:1,score:140},1)
    assert.equal(db.getItem(),raw)
    assert.ok(p.view(false).notice)
  }
  const p=createProgression(()=>{throw Error()})
  assert.ok(p.view(false).notice)
})
test('conflicting save and failed write warn the player',()=>{
  const db=memory(), p=createProgression(()=>db)
  db.setItem(null,'other')
  p.settle({rounds:1,score:140},1)
  assert.equal(db.getItem(),'other')
  assert.ok(p.view(false).notice)
  const q=createProgression(()=>({getItem:()=>null,setItem(){throw Error()}}))
  q.settle({rounds:1,score:140},1)
  assert.ok(q.view(false).notice)
})
