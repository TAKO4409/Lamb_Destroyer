import test from 'node:test'
import assert from 'node:assert/strict'
import {guardPlay} from '../src/input/playGestures.mjs'

function fixture(){
  const vv=Object.assign(new EventTarget(),{width:844,height:390,scale:1,offsetLeft:0,offsetTop:0})
  let next,layer,clears=0
  const view=Object.assign(new EventTarget(),{
    visualViewport:vv,
    requestAnimationFrame(fn){next=fn;return 1},
    cancelAnimationFrame(){next=null}
  })
  const doc=Object.assign(new EventTarget(),{
    defaultView:view,body:{append(el){layer=el},classList:{add(){},remove(){}}},
    createElement:()=>Object.assign(new EventTarget(),{style:{},setAttribute(){},append(){},remove(){}})
  })
  const canvas={dataset:{},ownerDocument:doc,closest:()=>true}
  const transitions=[]
  const cleanup=guardPlay(canvas,on=>transitions.push(on),()=>clears++)
  function scale(value){
    vv.scale=value
    vv.dispatchEvent(new Event('resize'))
    next?.()
  }
  function down(isPrimary){
    view.dispatchEvent(Object.assign(new Event('pointerdown'),{pointerType:'touch',isPrimary}))
    return clears
  }
  function blocked(...targets){
    const event=Object.assign(new Event('touchmove',{cancelable:true}),{touches:targets.map(target=>({target}))})
    return !doc.dispatchEvent(event)
  }
  return {layer,canvas,transitions,cleanup,scale,down,blocked}
}

test('keep secondary touch and menu scrolling, clear stale primary drag',()=>{
  const {down,blocked,canvas,cleanup}=fixture()
  assert.equal(down(false),0)
  assert.equal(down(true),1)
  assert.equal(blocked(canvas),false)
  assert.equal(blocked({},{}),false)
  assert.equal(blocked({},canvas),true)
  cleanup()
  assert.equal(blocked({},canvas),false)
})

test('allow pinch back, suspend and restore once per zoom cycle',()=>{
  const {layer,canvas,transitions,scale,blocked,cleanup}=fixture()
  scale(1.65)
  scale(1.4)
  assert.equal(layer.hidden,false)
  assert.equal(blocked(canvas,canvas),false)
  scale(1)
  assert.equal(layer.hidden,true)
  assert.equal(blocked(canvas,canvas),true)
  cleanup()
  scale(2)
  assert.equal(canvas.dataset.viewport,undefined)
  assert.deepEqual(transitions,[true,false])
})
