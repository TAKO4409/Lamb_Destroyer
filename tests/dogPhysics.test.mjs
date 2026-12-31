import test from 'node:test'
import assert from 'node:assert/strict'
import {beginSlide,reflectVelocity,stepSlide} from '../src/logic/dogPhysics.mjs'
import {createFlightMotion,createTargets} from '../src/logic/destruction.mjs'
import {getLaunch} from '../src/logic/dogFlight.mjs'
import {scoreRound} from '../src/logic/scoreSystem.mjs'
import {createRoundTracker} from '../src/logic/roundTracker.mjs'
const close=(a,b)=>assert(Math.abs(a-b)<1e-8,[a,b].join(' vs '))
test('DS-005 contact, pause and stopping',()=>{
  const v=Object.freeze({x:10,z:4})
  assert.deepEqual(reflectVelocity(v,['x'],.6,.9),{x:-6,z:3.6})
  assert.deepEqual(reflectVelocity(v,['x','z'],.6,.9),{x:-6,z:-2.4})
  assert.throws(()=>reflectVelocity(v,['x','x'],.6,.9),RangeError)
  const s=beginSlide({x:10,z:0},.6)
  close(stepSlide(s,0,20).vx,6)
  close(stepSlide(s,.1,20).dx,.5)
  close(stepSlide(s,.5,20).dx,.9)
  assert(stepSlide(s,.5,20).stopped)
})
function coast(p,targets,fps,direction={x:1,z:0}){
  const move=createFlightMotion(targets,direction,getLaunch(1),()=>assert.fail('ground score'))
  const hits=[]
  for(let i=0;i<fps && !move.stopped;i++) hits.push(...move(p,0,1/fps,1,1,true))
  assert(move.stopped)
  return hits
}
for(const fps of [30,60,120]){
  test('slide and rebound '+fps,()=>{
    const p={x:0,y:0,z:0}
    coast(p,[],fps)
    close(p.x,.9)
    p.x=21.8
    coast(p,[],fps)
    close(p.x,21.748)
    p.x=p.z=21.9
    coast(p,[],fps,{x:Math.SQRT1_2,z:Math.SQRT1_2})
    close(p.x,p.z)
    assert(p.x<21.9)
    const rock=createTargets()[3]
    p.x=-9.2
    p.z=-5
    assert.equal(coast(p,[rock],fps).length,1)
    assert(p.x < -9)
    assert.equal(rock.hp,40)
  })
  test('two rounds '+fps,()=>{
    const targets=createTargets(), tracker=createRoundTracker(targets,scoreRound)
    const p={x:0,y:0,z:-2}
    for(const charge of [0,1]){
      const round=tracker.begin(), launch=getLaunch(charge)
      const move=createFlightMotion(targets,{x:0,z:-1},launch,round.recordDistance)
      for(let i=0;i<Math.round(fps*launch.duration);i++) move(p,0,1/fps,1).forEach(round.recordHit)
      for(let i=0;i<fps && !move.stopped;i++) move(p,0,1/fps,1,1,true).forEach(round.recordHit)
      assert(move.stopped)
      const result=round.finish()
      assert.equal(result.totalScore,charge?430:140)
      assert.equal(result.cleared,charge+1)
      assert.equal(round.finish(),null)
    }
  })
}
