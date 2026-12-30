import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeMovement as move } from '../src/utils/inputMath.mjs'
import { createController } from '../src/input/controller.mjs'

function check(v, x, y) {
  assert.ok(Math.abs(v.x-x) < 1e-12 && Math.abs(v.y-y) < 1e-12)
}

test('DS-001 diagonal and radial remapping', () => {
  check(move(1,1,0), Math.SQRT1_2, Math.SQRT1_2)
  check(move(.56,0,.12), .5, 0)
  check(move(-.3,.4), -.3, .4)
})
test('dead zone and invalid arguments', () => {
  for (const args of [[0,0],[.12,0,.12],[0,.01,.12],[NaN,1],[1,Infinity],
    ['1',1],[1,1,-1],[1,1,1],[1,1,null],[1,1,NaN]]) check(move(...args),0,0)
})
test('finite coordinates with overflowing hypotenuse retain direction', () => {
  check(move(Number.MAX_VALUE,-Number.MAX_VALUE),Math.SQRT1_2,-Math.SQRT1_2)
})
test('controller combines real joystick math, keyboard and ram', () => {
  const target = Object.assign(new EventTarget(), {document:new EventTarget()})
  const input = createController(move,target)
  const key = (type,code) => target.dispatchEvent(Object.assign(new Event(type),{code}))
  input.move(.11,0)
  check(input.read(),0,0)
  input.move(0,-.56)
  input.ram()
  const frame = input.read()
  check(frame,0,-.5)
  assert.equal(frame.ram,true)
  assert.equal(input.read().ram,false)
  key('keydown','KeyW')
  key('keydown','KeyD')
  check(input.read(),Math.SQRT1_2,-Math.SQRT1_2)
  key('keyup','KeyW')
  key('keyup','KeyD')
  check(input.read(),0,-.5)
  input.dispose()
})
