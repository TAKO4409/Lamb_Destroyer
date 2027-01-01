import test from 'node:test'
import assert from 'node:assert/strict'
import {createController} from '../src/input/controller.mjs'
import {normalizeMovement} from '../src/utils/inputMath.mjs'

test('focused buttons allow WASD and retain native Space',()=>{
  const target=Object.assign(new EventTarget(),{document:new EventTarget()})
  let tag='button'
  target.closest=selector=>selector.split(',').includes(tag)?target:null
  const input=createController(normalizeMovement,target)
  const send=(type,code)=>target.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{code}))
  for(const [code,axis,value] of [['KeyW','y',-1],['KeyA','x',-1],['KeyS','y',1],['KeyD','x',1]]){
    send('keydown',code)
    assert.equal(input.read()[axis],value)
    send('keyup',code)
    assert.equal(input.read()[axis],0)
  }
  assert.equal(send('keydown','Space'),true)
  send('keyup','Space')
  assert.equal(input.read().ram,false)
  for(tag of ['input','textarea','select','[contenteditable]']){
    send('keydown','KeyW')
    assert.equal(input.read().y,0)
    send('keyup','KeyW')
  }
  tag='canvas'
  assert.equal(send('keydown','Space'),false)
  send('keyup','Space')
  assert.equal(input.read().ram,true)
  input.dispose()
})
