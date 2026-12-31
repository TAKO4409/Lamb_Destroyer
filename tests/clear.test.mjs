import test from 'node:test'
import assert from 'node:assert/strict'
import {createProgression} from '../src/core/progression.mjs'
import {advance} from '../src/core/state.mjs'
import {createRoundTracker} from '../src/logic/roundTracker.mjs'
import {scoreRound} from '../src/logic/scoreSystem.mjs'

test('legacy wallet, six upgrades, HP cap and persistence',()=>{
  let raw=JSON.stringify({version:1,coins:8000,carryMills:932,levels:{speed:2,force:3,power:4,income:2,stamina:3}})
  const load=()=>createProgression(()=>({getItem:()=>raw,setItem:(_,s)=>{raw=s}}))
  const p=load()
  assert.equal(p.snapshot().maxDogHp,100)
  assert.equal(p.view(true).items.length,6)
  for(let i=0;i<11;i++) p.buy('dogHp')
  assert.equal(load().snapshot().maxDogHp,200)
  assert.equal(load().view(true).coins,67)
  assert.equal(JSON.parse(raw).carryMills,932)
  assert.equal(load().staminaLevel,3)
})
test('last target pays once, first round on next map pays again',()=>{
  const p=createProgression(()=>null)
  const round=createRoundTracker([{id:0,kind:'crate',hp:1}],scoreRound).begin()
  round.recordHit({id:0,destroyedNow:true})
  const result=round.finish()
  assert.equal(round.finish(),null)
  assert.equal(p.settle(result,2),4)
  assert.equal(p.settle(result,2),0)
  assert.equal(advance('settle','finish',1),'explore')
  assert.equal(advance('settle','finish',result.total-result.cleared),'cleared')
  assert.equal(advance('cleared','restart'),'explore')
  p.beginMap()
  assert.equal(p.settle(result,2),4)
  assert.equal(p.view(false).coins,8)
})
