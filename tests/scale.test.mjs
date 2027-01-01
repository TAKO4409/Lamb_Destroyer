import test from 'node:test'
import assert from 'node:assert/strict'
import {SHEEP_HEIGHT,DOG_HEIGHT,DOG_RADIUS} from '../src/logic/actorSize.mjs'
import {FARM_OBJECTS as catalog} from '../src/logic/farmObjects.mjs'
import {flightHits} from '../src/logic/destruction.mjs'

test('tractor, barn and livestock shed use full height and horizontal half sizes',()=>{
  for(const [kind,size] of [['tractor',[4.2,2.2,2.8]],['barn',[8.8,6.4,6.4]],['cowshed',[6.4,4.8,3.6]]]){
    const {w,d,h}=catalog[kind]
    assert.deepEqual([2*w,2*d,h],size)
  }
  assert.ok(DOG_HEIGHT<SHEEP_HEIGHT && catalog.tractor.h/SHEEP_HEIGHT>2.5)
})
test('swept dog contacts tractor body once and can clear a low hay bale',()=>{
  for(const kind of ['tractor','hayBale']){
    const t={...catalog[kind],kind,id:0,x:0,z:0}
    const sweep=flightHits([t])
    const p=x=>({x,y:.75,z:0})
    const x=-t.w-DOG_RADIUS
    assert.equal(sweep(p(x-1),p(x-.01),.1,1).length,0)
    assert.equal(sweep(p(x-.01),p(x+.1),.01,1).length,kind==='tractor'?1:0)
    assert.equal(sweep(p(x+.1),p(x+.2),.01,1).length,0)
  }
})
