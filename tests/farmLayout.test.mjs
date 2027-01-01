import test from 'node:test'
import assert from 'node:assert/strict'
import {generateTerrain} from '../src/logic/terrain.mjs'
import {FARM_OBJECTS as catalog} from '../src/logic/farmObjects.mjs'
import {generateFarmLayout,shouldSpawnScarecrow} from '../src/logic/farmLayout.mjs'

function checkItem(p,items,t) {
  const {x,z,w,d,zones}=p
  const h=t.halfSize
  assert.ok(zones.some(kind=>t.zones.some(a=>a.kind===kind &&
    x-w>=a.minX-1e-8 && x+w<=a.maxX+1e-8 && z-d>=a.minZ-1e-8 && z+d<=a.maxZ+1e-8)))
  assert.ok(Math.max(Math.abs(x)+w,Math.abs(z)+d)<=h-3)
  for(let i=Math.floor(x-w);i<x+w-1e-9;i++) for(let j=Math.floor(z-d);j<z+d-1e-9;j++){
    assert.ok(i< -2 || i>2 || j< -3 || j>6)
    assert.notEqual(t.cells[(j+h)*t.size+i+h],'path')
    if(['windmill','scarecrow'].includes(p.kind)) assert.notEqual(t.cells[(j+h)*t.size+i+h],'puddle')
  }
  const others=items.filter(q=>p!==q)
  assert.ok(others.every(q=>Math.max(Math.abs(x-q.x)-w-q.w,Math.abs(z-q.z)-d-q.d)>=1.5-1e-8))
  const lanes=[[x+w,x+w+3,z-.75,z+.75],[x-w-3,x-w,z-.75,z+.75],
    [x-.75,x+.75,z+d,z+d+3],[x-.75,x+.75,z-d-3,z-d]]
  assert.ok(lanes.some(([l,r,a,b])=>others.every(q=>
    q.x+q.w<=l || q.x-q.w>=r || q.z+q.d<=a || q.z-q.d>=b)))
}

for(const halfSize of [32,48]) test('farm placement 101 seeds halfSize '+halfSize,()=>{
  const kinds=Object.keys(catalog).filter(k=>!['windmill','scarecrow'].includes(k))
  const counts=kinds.map(()=>new Set())
  const totals=[],required=[],optional=[]
  for(const seed of [...Array(100).keys(),4294967295]){
    const terrain=generateTerrain({seed,halfSize})
    const snapshot=JSON.stringify(terrain)
    const result=generateFarmLayout({terrain})
    assert.deepEqual(result,generateFarmLayout({terrain}))
    assert.equal(JSON.stringify(terrain),snapshot)
    assert.equal(result.filter(p=>p.kind==='windmill').length,1)
    assert.equal(result.filter(p=>p.kind==='scarecrow').length,+shouldSpawnScarecrow(seed))
    const items=result.map(p=>({...p,...catalog[p.kind]}))
    for(const item of items) checkItem(item,items,terrain)
    kinds.forEach((kind,i)=>counts[i].add(items.filter(p=>p.kind===kind).length))
    totals.push(items.length)
    required.push(items.filter(p=>p.requiredForClear).length)
    optional.push(items.filter(p=>!p.requiredForClear).length)
  }
  for(const list of [totals,required,optional]) console.log(halfSize,Math.min(...list),Math.max(...list),list.reduce((a,b)=>a+b)/list.length)
  for(const [i,set] of counts.entries()) assert.ok(!set.has(0)&&set.size>1,kinds[i])
  const [min,max]=halfSize===32?[17,32]:[60,100]
  assert.equal(Math.min(...totals),min)
  assert.equal(Math.max(...totals),max)
})
