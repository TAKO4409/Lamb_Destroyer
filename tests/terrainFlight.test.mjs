import test from 'node:test'
import assert from 'node:assert/strict'
import {createFlightMotion,flightHits} from '../src/logic/destruction.mjs'
import {shouldSpawnScarecrow} from '../src/logic/farmLayout.mjs'

test('swept collision respects raised and sunken foundations',()=>{
  for(const baseY of [-.58,.58]){
    const hay={id:1,hp:150,h:.5,x:2,z:0,w:.6,d:.4,baseY}
    const sweep=flightHits([hay])
    const pass=y=>sweep({x:0,y,z:0},{x:4,y,z:0},.25,1)
    assert.equal(pass(baseY+.51).length,0)
    assert.equal(pass(baseY+.49)[0].destroyedNow,true)
  }
})
test('flight clearance, landing and slide track changing terrain',()=>{
  const floor=(x,z)=>.3-.05*x
  const p={x:0,y:.3,z:0}
  let distance=0
  const step=createFlightMotion([],{x:1,z:0},{distance:4,duration:.6},m=>distance+=m,null,floor)
  for(let i=1;i<=60;i++){
    const u=i/60, height=1.8*u*(1-u)
    step(p,height,.01,1)
    assert.ok(Math.abs(p.y-floor(p.x,0)-height)<1e-8)
  }
  for(let i=0;i<100&&!step.stopped;i++){
    step(p,0,.01,1,1,true)
    assert.equal(p.y,floor(p.x,0))
  }
  assert.ok(step.stopped&&p.x>4&&Math.abs(distance-4)<1e-8)
})
test('scarecrow roll stays independent of layout and within 4–6 percent',()=>{
  let hits=0
  for(let seed=0;seed<10000;seed++) hits+=shouldSpawnScarecrow(seed)
  assert.ok(hits>=400&&hits<=600)
  assert.equal(shouldSpawnScarecrow(44),true)
  assert.equal(shouldSpawnScarecrow(0),false)
})

test('footprint blocks ground movement but a flight above the roof clears it',async()=>{
  const {occupied}=await import('../src/logic/destruction.mjs')
  const t={id:0,hp:150,w:.6,d:.4,h:.5,baseY:.35,x:0,z:0}
  assert.equal(occupied(t,{x:0,z:0}),true)
  const sweep=flightHits([t])
  const pass=y=>sweep({x:-2,z:0,y},{x:2,z:0,y},.4,1)
  assert.equal(pass(.86).length,0)
  assert.equal(pass(.84).length,1)
  assert.equal(occupied(t,{x:0,z:0}),false)
})
