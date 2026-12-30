import test from 'node:test'
import assert from 'node:assert/strict'
import {advance} from '../src/core/state.mjs'
import {createController} from '../src/input/controller.mjs'

test('landing and settlement gate map completion', () => {
  let state = 'loading'
  for (const event of ['ready','hit','landed']) state = advance(state,event)
  assert.equal(state,'settle')
  assert.equal(advance(state,'finish',1),'explore')
  assert.throws(() => advance(state,'finish'),RangeError)
  assert.equal(advance(state,'finish',0),'cleared')
  assert.equal(advance('cleared','restart'),'explore')
  assert.equal(advance('explore','finish',0),'explore')
  assert.equal(advance(advance('loading','fail'),'retry'),'loading')
})

test('keyboard priority, touch fallback, single ram and cleanup', () => {
  const target = Object.assign(new EventTarget(),{document:new EventTarget()})
  const input = createController((x,y,d) => ({x,y,d}),target)
  const key = (type,code) => target.dispatchEvent(Object.assign(new Event(type),{code}))
  input.move(.5,0)
  key('keydown','KeyW')
  key('keydown','Space')
  assert.equal(input.read().ram,false)
  key('keyup','Space')
  assert.deepEqual(input.read(),{x:0,y:-1,d:0,ram:true,sprint:false})
  key('keyup','KeyW')
  assert.deepEqual(input.read(),{x:.5,y:0,d:.12,ram:false,sprint:false})
  input.ram()
  assert.equal(input.read().ram,true)
  target.dispatchEvent(new Event('blur'))
  assert.equal(input.read().x,0)
  input.dispose()
  key('keydown','KeyW')
  assert.equal(input.read().y,0)
})

test('practice restart only leaves settle and never bypasses finish validation', () => {
  assert.equal(advance('settle','practiceNext'),'explore')
  for (const state of ['loading','flight','cleared','error']) {
    assert.equal(advance(state,'practiceNext'),state)
  }
  for (const count of [undefined,-1,0.5,NaN]) {
    assert.throws(()=>advance('settle','finish',count),RangeError)
  }
})

test('visible events preserve a new input, hidden resets all controls', () => {
  const target = Object.assign(new EventTarget(),{document:new EventTarget()})
  const input = createController((x,y)=>({x,y}),target)
  function visibility(state) {
    target.document.visibilityState=state
    target.document.dispatchEvent(new Event('visibilitychange'))
  }
  input.move(.7,0)
  visibility('visible')
  assert.equal(input.read().x,.7)
  input.ram()
  target.dispatchEvent(Object.assign(new Event('keydown'),{code:'ShiftLeft'}))
  visibility('hidden')
  assert.deepEqual(input.read(),{x:0,y:0,ram:false,sprint:false})
  input.dispose()
})
