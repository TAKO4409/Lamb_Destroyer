// DS-008-R1. Object dimensions are half extents. Probe dimensions are full lengths.
const KINDS=['house','car','rock','fence','barrel','crate']
const COUNT_RANGES=Object.freeze({
  crate:[6,12],barrel:[5,10],fence:[4,8],rock:[3,6],car:[2,5],house:[2,4]
})
const SAFE_ZONE={minX:-2,maxX:2,minZ:-3,maxZ:6}
const EDGE_MARGIN=3, GAP=1.5, APPROACH_DEPTH=3, APPROACH_WIDTH=1.5
const MAX_ATTEMPTS=400, GRID_STEP=.5, MAX_GRID_STEPS=512

function mulberry32(seed){
  let a=seed>>>0
  return function next(){
    a=(a+0x6d2b79f5)>>>0
    let t=a
    t=Math.imul(t^(t>>>15),t|1)
    t^=t+Math.imul(t^(t>>>7),t|61)
    return ((t^(t>>>14))>>>0)/4294967296
  }
}

function withinBounds(rect,halfSize){
  return Math.abs(rect.x)+rect.w<=halfSize-EDGE_MARGIN &&
    Math.abs(rect.z)+rect.d<=halfSize-EDGE_MARGIN
}

function rectIntersectsSafeZone(r){
  return !(r.x+r.w<=SAFE_ZONE.minX || r.x-r.w>=SAFE_ZONE.maxX ||
    r.z+r.d<=SAFE_ZONE.minZ || r.z-r.d>=SAFE_ZONE.maxZ)
}

function rectanglesOverlap(a,b,gap){
  const xGap=Math.abs(a.x-b.x)-(a.w+b.w)
  const zGap=Math.abs(a.z-b.z)-(a.d+b.d)
  return !(xGap>=gap || zGap>=gap)
}

function probeFree(probe,placed,halfSize,ignoreRect){
  if(Math.abs(probe.x)+probe.w/2>halfSize || Math.abs(probe.z)+probe.d/2>halfSize) return false
  for(const other of placed){
    if(other===ignoreRect) continue
    const xGap=Math.abs(probe.x-other.x)-(probe.w/2+other.w)
    const zGap=Math.abs(probe.z-other.z)-(probe.d/2+other.d)
    if(xGap<0 && zGap<0) return false
  }
  return true
}

function hasApproach(rect,placed,halfSize){
  const {x,z,w,d}=rect
  const probes=[
    {x:x+w+APPROACH_DEPTH/2,z,w:APPROACH_DEPTH,d:APPROACH_WIDTH},
    {x:x-w-APPROACH_DEPTH/2,z,w:APPROACH_DEPTH,d:APPROACH_WIDTH},
    {x,z:z+d+APPROACH_DEPTH/2,w:APPROACH_WIDTH,d:APPROACH_DEPTH},
    {x,z:z-d-APPROACH_DEPTH/2,w:APPROACH_WIDTH,d:APPROACH_DEPTH}
  ]
  return probes.some(p=>probeFree(p,placed,halfSize,rect))
}

function canPlace(rect,placed,halfSize){
  if(!withinBounds(rect,halfSize) || rectIntersectsSafeZone(rect)) return false
  return !placed.some(other=>rectanglesOverlap(rect,other,GAP))
}

function allAccessible(placed,halfSize){
  return placed.every(rect=>hasApproach(rect,placed,halfSize))
}

function validateInputs({seed,halfSize,extents}){
  if(!Number.isInteger(seed)||seed<0||seed>4294967295) throw new RangeError('invalid seed')
  if(!Number.isFinite(halfSize)||halfSize<=0) throw new RangeError('invalid halfSize')
  if(!extents||typeof extents!=='object'||Array.isArray(extents)) throw new RangeError('invalid extents')
  for(const kind of KINDS){
    const e=extents[kind]
    if(!e||typeof e!=='object'||!Number.isFinite(e.w)||e.w<=0||!Number.isFinite(e.d)||e.d<=0)
      throw new RangeError('invalid half extents for '+kind)
  }
}

export function generateLayout(options){
  const {seed,halfSize=32,extents}=options??{}
  validateInputs({seed,halfSize,extents})
  const rand=mulberry32(seed)
  const placed=[], counts={}
  for(const kind of KINDS){
    const [min,max]=COUNT_RANGES[kind]
    counts[kind]=min+Math.floor(rand()*(max-min+1))
  }
  for(const kind of KINDS){
    const {w,d}=extents[kind]
    const maxX=halfSize-EDGE_MARGIN-w, maxZ=halfSize-EDGE_MARGIN-d
    if(maxX<0 || maxZ<0) throw new RangeError('halfSize too small for '+kind)
    for(let i=0;i<counts[kind];i++){
      const rect={kind,w,d,x:0,z:0}
      function attempt(x,z){
        rect.x=x
        rect.z=z
        if(!canPlace(rect,placed,halfSize)) return false
        placed.push(rect)
        if(allAccessible(placed,halfSize)) return true
        placed.pop()
        return false
      }
      let success=false
      for(let j=0;j<MAX_ATTEMPTS && !success;j++){
        success=attempt((rand()*2-1)*maxX,(rand()*2-1)*maxZ)
      }
      if(!success){
        const rangeX=2*maxX, rangeZ=2*maxZ
        const stepsX=Math.min(MAX_GRID_STEPS,Math.ceil(rangeX/GRID_STEP))
        const stepsZ=Math.min(MAX_GRID_STEPS,Math.ceil(rangeZ/GRID_STEP))
        for(let ix=0;ix<=stepsX && !success;ix++){
          const x=-maxX+(stepsX===0?0:rangeX*ix/stepsX)
          for(let iz=0;iz<=stepsZ && !success;iz++){
            const z=-maxZ+(stepsZ===0?0:rangeZ*iz/stepsZ)
            success=attempt(x,z)
          }
        }
      }
      if(!success) throw new RangeError('unable to place '+kind+' #'+(i+1))
    }
  }
  return placed.map(({kind,x,z})=>({kind,x,z}))
}
