import test from 'node:test'
import assert from 'node:assert/strict'
import {generateElevation as generate,sampleElevation as sample} from '../src/logic/elevation.mjs'
import {generateTerrain} from '../src/logic/terrain.mjs'
import {generateFarmLayout} from '../src/logic/farmLayout.mjs'
import {FARM_OBJECTS as objects} from '../src/logic/farmObjects.mjs'

test('negative-coordinate puddles and mud',()=>{
  const terrain={seed:1,size:64,halfSize:32,cellSize:1,cells:Array(4096).fill('grass')}
  const ref=generate({terrain})
  for(const [w,d] of [[1,1],[1,3],[3,3],[5,5]]){
    terrain.cells.fill('grass')
    for(let i=0;i<w;i++)for(let j=0;j<d;j++) terrain.cells[64*(12+j)+12+i]='puddle'
    const f=generate({terrain})
    let wet=0
    for(let i=0;i<=2*w;i++)for(let j=0;j<=2*d;j++)wet+=sample(f,-20+i/2,-20+j/2).waterY!==null
    assert.equal(wet,(2*w-1)*(2*d-1))
    const p=sample(f,-20+w/2,-20+d/2)
    assert.ok(p.waterY-p.groundY>=.08&&p.waterY-p.groundY<=.18)
  }
  terrain.cells.fill('mud')
  for(let x=-20;x<=-18;x+=.5)for(let z=-20;z<=-18;z+=.5){
    const delta=sample(ref,x,z).groundY-sample(generate({terrain}),x,z).groundY
    assert.ok(delta>=.05&&delta<=.12)
  }
})
for(const h of [32,48])test('101 maps halfSize '+h,()=>{
  let wet=0,pads=0
  for(const seed of [...Array(100).keys(),4294967295]){
    const terrain=generateTerrain({seed,halfSize:h})
    const footprints=generateFarmLayout({terrain}).map(p=>({...p,...objects[p.kind]}))
    const f=generate({terrain,footprints})
    assert.deepEqual(f,generate({terrain,footprints}))
    assert.equal(f.heights.length,(4*h+1)**2)
    assert.equal(f.water.length,4*h*h)
    assert.ok(f.heights.every(Number.isFinite))
    // Include banks, the outer transition and spawn/pad seams (seeds 70 and 83).
    const stride=f.gridSize+1
    let peak=0
    for(let i=0;i<f.heights.length;i++){
      if(i%stride) peak=Math.max(peak,Math.abs(f.heights[i]-f.heights[i-1]))
      if(i>=stride) peak=Math.max(peak,Math.abs(f.heights[i]-f.heights[i-stride]))
    }
    assert.ok(peak<=.20+1e-9,JSON.stringify({h,seed,peak}))
    for(const x of [-100,-h,0,h,100])for(const z of [-100,-h,0,h,100])sample(f,x,z)
    const dry=new Set()
    for(const {x,z,w,d} of [...footprints,{x:.5,z:2,w:2.5,d:5}]){
      const y=sample(f,x,z).groundY
      for(let i=Math.floor(2*(x-w));i<=Math.ceil(2*(x+w));i++)for(let j=Math.floor(2*(z-d));j<=Math.ceil(2*(z+d));j++)
        assert.ok(Math.abs(sample(f,i/2,j/2).groundY-y)<1e-6)
      for(let i=Math.floor(x-w);i<x+w;i++)for(let j=Math.floor(z-d);j<z+d;j++)dry.add((j+h)*2*h+i+h)
    }
    pads+=footprints.length
    for(const [k,y] of f.water.entries()){
      if(terrain.cells[k]!=='puddle'||dry.has(k)){assert.equal(y,null);continue}
      wet++
      const x=k%(2*h)-h,z=Math.floor(k/(2*h))-h
      assert.equal(sample(f,x+.5,z+.5).waterY,y)
      assert.notEqual(y,null)
      for(const [a,b] of [[1,0],[0,1],[-1,0],[0,-1]]){
        const other=f.water[k+a+b*2*h]
        if(other!=null)assert.equal(other,y)
        else for(const t of [-.5,0,.5])assert.ok(sample(f,x+.5+a*.5+b*t,z+.5+b*.5+a*t).groundY>=y-1e-9)
      }
    }
  }
  console.log({h,wet,pads})
})

test('open pasture has visible broad grades without sharp ridges',()=>{
  for(const halfSize of [32,48]) for(const seed of [0,42,0xffffffff]){
    const terrain=generateTerrain({halfSize,seed})
    terrain.cells.fill('grass')
    const {heights,gridSize}=generate({terrain})
    const lo=Math.min(...heights), hi=Math.max(...heights)
    assert.ok(lo>=-1.5 && hi<=1.5 && hi-lo>1.5)
    const stride=gridSize+1
    for(let i=0;i<heights.length;i++){
      // Outside the spawn pad and its transition, limit rise per half metre.
      if(Math.abs(i%stride-gridSize/2)<22 && Math.abs(Math.floor(i/stride)-gridSize/2)<22) continue
      if(i%stride) assert.ok(Math.abs(heights[i]-heights[i-1])<.05)
      if(i>=stride) assert.ok(Math.abs(heights[i]-heights[i-stride])<.05)
    }
  }
})
