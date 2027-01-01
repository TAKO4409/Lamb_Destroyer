import test from 'node:test'
import assert from 'node:assert/strict'
import {createTargets,createFlightMotion} from '../src/logic/destruction.mjs'
import {generateTerrain} from '../src/logic/terrain.mjs'
import {HALF_SIZE} from '../src/logic/mapConfig.mjs'
import {createRoundTracker} from '../src/logic/roundTracker.mjs'
import {scoreRound} from '../src/logic/scoreSystem.mjs'
import {applyDogHit} from '../src/logic/dogFlight.mjs'
import {advance} from '../src/core/state.mjs'

test('optional vegetation scores once but cannot trigger or prevent completion',()=>{
  const targets=createTargets(0)
  const sample=['bush','tree','rock','cropPatch'].map(k=>targets.find(t=>t.kind===k))
  const tracker=createRoundTracker(sample,scoreRound)
  const hit=t=>({id:t.id,destroyedNow:true})
  let round=tracker.begin()
  round.recordHit(hit(sample[0]))
  const first=round.finish()
  assert.equal(first.cleared,0)
  assert.equal(first.total,1)
  assert.equal(first.destructionPoints,40)
  round=tracker.begin()
  for(const i of [0,1,2,2]) round.recordHit(hit(sample[i]))
  const result=round.finish()
  assert.equal(result.count,2)
  assert.equal(result.destructionPoints,580)
  assert.equal(result.cleared,1)
  assert.equal(advance('settle','finish',result.total-result.cleared),'cleared')
  assert.equal(round.finish(),null)
  for(const t of targets) assert.ok(applyDogHit(100,{type:'impact',kind:t.kind}).hpLost>0)
})

test('crossing grass to puddle or mud and reflecting at farm boundary',()=>{
  const terrain=generateTerrain({seed:1,halfSize:HALF_SIZE})
  function stop(fps,surface,wall=false){
    const p={x:wall?HALF_SIZE-.25:-.25,y:0,z:0}
    terrain.cells.fill('grass')
    terrain.cells.fill(surface,HALF_SIZE*terrain.size+HALF_SIZE,(HALF_SIZE+1)*terrain.size)
    const move=createFlightMotion([],{x:1,z:0},{distance:10,duration:1},()=>{},terrain)
    for(let i=0;i<fps&&!move.stopped;i++){
      move(p,0,1/fps,1,1,true)
      assert.ok(p.x<=HALF_SIZE)
    }
    assert.ok(move.stopped)
    return p.x
  }
  for(const fps of [30,60,120]){
    for(const [kind,m] of [['grass',1],['mud',1.5],['puddle',.6]]){
      assert.ok(Math.abs(stop(fps,kind)-.65/m)<1e-7)
      assert.ok(Math.abs(stop(fps,kind,true)-stop(60,kind,true))<1e-7)
    }
  }
})

test('windmill required, rare scarecrow optional, both score once',()=>{
  const targets=createTargets(44)
  const mill=targets.find(t=>t.kind==='windmill'), rare=targets.find(t=>t.kind==='scarecrow')
  assert.equal(mill.w,2.4)
  for(const t of [mill,rare]){
    const round=createRoundTracker([mill,rare],scoreRound).begin()
    for(let i=0;i<2;i++)round.recordHit({id:t.id,destroyedNow:true})
    const result=round.finish()
    assert.equal(result.total,1)
    assert.equal(result.cleared,t===mill?1:0)
    assert.equal(result.destructionPoints,t===mill?3000:5000)
    assert.equal(applyDogHit(100,{type:'impact',kind:t.kind}).hpLost,t===mill?25:6)
  }
})
