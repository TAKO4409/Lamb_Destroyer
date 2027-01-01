import test from 'node:test'
import assert from 'node:assert/strict'
import {createTargets,createFlightMotion} from '../src/logic/destruction.mjs'
import {generateLayout} from '../src/logic/mapLayout.mjs'
import {findSpawn,safeLanding} from '../src/logic/spawn.mjs'
import {HALF_SIZE} from '../src/logic/mapConfig.mjs'
import {FARM_OBJECTS} from '../src/logic/farmObjects.mjs'
function legacyTargets(seed){
 const extents=FARM_OBJECTS
 return generateLayout({seed,halfSize:32,extents}).map(({kind,x,z},id)=>({...extents[kind],kind,x,z,id}))
}
const limits={crate:[6,12],barrel:[5,10],fence:[4,8],rock:[3,6],car:[2,5],house:[2,4]}
const gap=(a,b)=>Math.max(Math.abs(a.x-b.x)-a.w-b.w,Math.abs(a.z-b.z)-a.d-b.d)
test('legacy layout: seeds 0..999, 1317 and uint32 maximum',()=>{
 const seen=Object.fromEntries(Object.keys(limits).map(k=>[k,new Set()]))
 const totals=[]
 for(const seed of [...Array(1000).keys(),1317,4294967295]){
  const a=legacyTargets(seed)
  assert.deepEqual(a,legacyTargets(seed))
  totals.push(a.length)
  for(const [k,[lo,hi]] of Object.entries(limits)){
    const n=a.filter(t=>t.kind===k).length
    assert(n>=lo && n<=hi)
    seen[k].add(n)
  }
  for(const [id,t] of a.entries()){
    assert.equal(id,t.id)
    assert(Math.abs(t.x)+t.w<=29 && Math.abs(t.z)+t.d<=29)
    assert(gap(t,{x:0,z:1.5,w:2,d:4.5})>=0)
    const others=a.filter(v=>v!==t)
    assert(others.every(v=>gap(t,v)>=1.5-1e-10))
    assert([[t.w+1.5,0,1.5,.75],[-t.w-1.5,0,1.5,.75],[0,t.d+1.5,.75,1.5],[0,-t.d-1.5,.75,1.5]].some(([dx,dz,w,d])=>{
      const p={x:t.x+dx,z:t.z+dz,w,d}
      return Math.abs(p.x)+w<=32 && Math.abs(p.z)+d<=32 && others.every(v=>gap(p,v)>=0)
    }),String(seed))
  }
  const copy=structuredClone(a)
  assert(findSpawn({x:0,z:4},a,()=>.5))
  assert.deepEqual(a,copy)
 }
 for(const counts of Object.values(seen)) assert(counts.size>1)
 console.log('observed counts',Math.min(...totals),Math.max(...totals))
})
test('invalid inputs and independent instances',()=>{
 const a=createTargets(0)
 const extents=Object.fromEntries(a.map(t=>[t.kind,t]))
 for(const options of [null,{seed:-1,extents},{seed:0,halfSize:2,extents}])
   assert.throws(()=>generateLayout(options),RangeError)
 a[0].hp=0
 assert(createTargets(0)[0].hp>0)
})
test('new wall and landing',()=>{
 const p={x:HALF_SIZE-.1,y:0,z:0}
 const move=createFlightMotion([],{x:1,z:0},{distance:10,duration:1})
 move(p,0,.05,1)
 assert(Math.abs(p.x-(HALF_SIZE-.24))<1e-8)
 assert.deepEqual(safeLanding(p,[]),{x:p.x,z:0})
})

