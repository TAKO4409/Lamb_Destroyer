import test from 'node:test'
import assert from 'node:assert/strict'
import {generateTerrain,sampleSurface,getSurfaceEffects} from '../src/logic/terrain.mjs'

const effects={grass:[1,1,1],path:[1,1.08,1],soil:[.95,.95,1.1],mud:[.65,.6,1.5],
  hay:[.8,.75,1.25],puddle:[.7,.65,.6],field:[.9,.9,1.2],gravel:[.95,1,1.15]}
for(const h of [32,48]) test('terrain 101 seeds halfSize '+h,()=>{
  const slots={residence:new Set(),nature:new Set(),storage:new Set(),livestock:new Set(),machinery:new Set(),crops:new Set()}
  const patterns=new Set()
  for(const seed of [...Array(100).keys(),4294967295]){
    const args={seed,halfSize:h}, t=generateTerrain(args)
    assert.deepEqual(t,generateTerrain(args))
    const {size:n,cells,zones}=t
    assert.equal(n,2*h)
    assert.deepEqual(new Set(cells),new Set(Object.keys(effects)))
    assert.equal(zones.length,6)
    assert.deepEqual(new Set(zones.map(z=>z.kind)),new Set(Object.keys(slots)))
    patterns.add(zones.map(z=>z.kind).join())
    const at=(x,z)=>sampleSurface(t,x,z)
    for(let x=-2;x<=2;x++) for(let z=-3;z<=6;z++) assert.equal(at(x,z),'grass')
    let trunk=false
    for(let x=-h;x<h-2;x++){
      if(x>=-4&&x<=2) continue
      let ok=true
      for(let z=-5;z<=8;z++) for(let i=0;i<3;i++) if(at(x+i,z)!=='path') ok=false
      if(ok){trunk=true;break}
    }
    assert.ok(trunk)
    const seen=new Set([cells.indexOf('path')])
    for(const i of seen){
      for(const j of [i-n,i+n,...(i%n?[i-1]:[]),...(i%n<n-1?[i+1]:[])])
        if(cells[j]==='path') seen.add(j)
    }
    for(const a of zones){
      assert.ok(-h<=a.minX&&a.minX<a.maxX&&a.maxX<=h&&-h<=a.minZ&&a.minZ<a.maxZ&&a.maxZ<=h)
      for(const b of zones) if(a!==b) assert.ok(a.maxX<=b.minX||b.maxX<=a.minX||a.maxZ<=b.minZ||b.maxZ<=a.minZ)
      const {x,z}=a.center
      assert.ok(seen.has((Math.floor(z)+h)*n+Math.floor(x)+h))
      slots[a.kind].add(Math.floor((x+h)/Math.floor(n/3))+(z>=0?3:0))
    }
  }
  assert.deepEqual(slots.residence,new Set([1,4]))
  assert.deepEqual(slots.nature,new Set([0,2,3,5]))
  for(const set of Object.values(slots)) assert.ok(set.size>=2)
  console.log(h,patterns.size,'layouts',Object.values(slots).map(s=>s.size))
})
test('surface effects and sampling boundaries',()=>{
  for(const [kind,[walkMultiplier,runMultiplier,slideDecelerationMultiplier]] of Object.entries(effects))
    assert.deepEqual(getSurfaceEffects(kind),{walkMultiplier,runMultiplier,slideDecelerationMultiplier})
  const t=generateTerrain({seed:0,halfSize:32})
  t.cells[0]='mud'
  t.cells[1]='soil'
  t.cells[4095]='puddle'
  assert.equal(sampleSurface(t,-100,-32),'mud')
  assert.equal(sampleSurface(t,-31,-32),'soil')
  assert.equal(sampleSurface(t,32,100),'puddle')
  for(const patch of [{size:63},{halfSize:24},{cellSize:2},{cells:[]}])
    assert.throws(()=>sampleSurface({...t,...patch},0,0),RangeError)
  assert.throws(()=>sampleSurface(t,NaN,0),RangeError)
  assert.throws(()=>getSurfaceEffects('constructor'),RangeError)
  for(const seed of [-1,1.5,2**32]) assert.throws(()=>generateTerrain({seed,halfSize:32}),RangeError)
})
