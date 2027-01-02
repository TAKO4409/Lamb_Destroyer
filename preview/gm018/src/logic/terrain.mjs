// DS-013-R2. Half-open zone bounds, inclusive spawn cells. One metre per cell.
const SURFACE_EFFECTS = Object.freeze({
  grass: Object.freeze({walkMultiplier:1, runMultiplier:1, slideDecelerationMultiplier:1}),
  path: Object.freeze({walkMultiplier:1, runMultiplier:1.08, slideDecelerationMultiplier:1}),
  soil: Object.freeze({walkMultiplier:0.95, runMultiplier:0.95, slideDecelerationMultiplier:1.1}),
  mud: Object.freeze({walkMultiplier:0.65, runMultiplier:0.6, slideDecelerationMultiplier:1.5}),
  hay: Object.freeze({walkMultiplier:0.8, runMultiplier:0.75, slideDecelerationMultiplier:1.25}),
  puddle: Object.freeze({walkMultiplier:0.7, runMultiplier:0.65, slideDecelerationMultiplier:0.6}),
  field: Object.freeze({walkMultiplier:0.9, runMultiplier:0.9, slideDecelerationMultiplier:1.2}),
  gravel: Object.freeze({walkMultiplier:0.95, runMultiplier:1, slideDecelerationMultiplier:1.15}),
})
const SURFACES = Object.keys(SURFACE_EFFECTS)
const SAFE_ZONE = Object.freeze({minX:-2,maxX:2,minZ:-3,maxZ:6})
const INSET_MIN=2, INSET_MAX=3, ROAD_HALF_WIDTH=1, SAFE_BUFFER=1
const SPAWN_CENTER={x:0,z:1.5}

function mulberry32(seed) {
  let a = seed >>> 0
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle(arr, rand) {
  const a = arr.slice()
  for (let i=a.length-1;i>0;i--) {
    const j=Math.floor(rand()*(i+1))
    ;[a[i],a[j]]=[a[j],a[i]]
  }
  return a
}

function inSafeZone(x,z,b=0) {
  return x>=SAFE_ZONE.minX-b && x<=SAFE_ZONE.maxX+b &&
    z>=SAFE_ZONE.minZ-b && z<=SAFE_ZONE.maxZ+b
}

export function generateTerrain({seed,halfSize}={}) {
  if (!Number.isInteger(seed)||seed<0||seed>4294967295) throw new RangeError('seed must be uint32')
  if (halfSize!==32 && halfSize!==48) throw new RangeError('invalid halfSize')
  const rand=mulberry32(seed)
  const size=2*halfSize
  const cells=new Array(size*size).fill('grass')
  const indexOf=(x,z)=>(z+halfSize)*size+(x+halfSize)
  const inBounds=(x,z)=>x>=-halfSize && x<halfSize && z>=-halfSize && z<halfSize
  const cellW=Math.floor(size/3), cellD=Math.floor(size/2)
  const slots=[]
  for(let gz=0;gz<2;gz++) for(let gx=0;gx<3;gx++) slots.push({gx,gz})

  function slotRect(slot) {
    const minXBase=-halfSize+slot.gx*cellW
    const minZBase=-halfSize+slot.gz*cellD
    return {minXBase,maxXBase:minXBase+cellW,minZBase,maxZBase:minZBase+cellD}
  }
  const slotDist=slots.map(slot=>{
    const {minXBase,maxXBase,minZBase,maxZBase}=slotRect(slot)
    return {slot,dist:Math.hypot((minXBase+maxXBase)/2-SPAWN_CENTER.x,
      (minZBase+maxZBase)/2-SPAWN_CENTER.z)}
  })
  slotDist.sort((a,b)=>a.dist-b.dist)
  const residenceSlot=slotDist[rand()<0.7?0:1].slot
  const cornerSlots=slots.filter(s=>s.gx===0||s.gx===2)
  const natureSlot=cornerSlots[Math.floor(rand()*cornerSlots.length)]
  const remainingSlots=slots.filter(s=>s!==residenceSlot&&s!==natureSlot)
  const others=shuffle(['livestock','crops','storage','machinery'],rand)
  const slotKind=new Map([[residenceSlot,'residence'],[natureSlot,'nature']])
  remainingSlots.forEach((slot,i)=>slotKind.set(slot,others[i]))

  const zones=[]
  const inset=()=>INSET_MIN+Math.floor(rand()*(INSET_MAX-INSET_MIN+1))
  for(const slot of slots) {
    const {minXBase,maxXBase,minZBase,maxZBase}=slotRect(slot)
    const minX=minXBase+inset(), maxX=maxXBase-inset()
    const minZ=minZBase+inset(), maxZ=maxZBase-inset()
    zones.push({kind:slotKind.get(slot),minX,maxX,minZ,maxZ,
      center:{x:(minX+maxX)/2,z:(minZ+maxZ)/2}})
  }

  function fillRect(minX,maxX,minZ,maxZ,surface) {
    for(let z=minZ;z<maxZ;z++) for(let x=minX;x<maxX;x++) cells[indexOf(x,z)]=surface
  }
  function fillBlobs(minX,maxX,minZ,maxZ,surface,density,blobSize) {
    for(let bz=minZ;bz<maxZ;bz+=blobSize) {
      for(let bx=minX;bx<maxX;bx+=blobSize) {
        if(rand()<density) fillRect(bx,Math.min(maxX,bx+blobSize),bz,Math.min(maxZ,bz+blobSize),surface)
      }
    }
  }
  for(const {kind,minX,maxX,minZ,maxZ} of zones) {
    const area=[minX,maxX,minZ,maxZ]
    if(kind==='crops') {
      fillRect(...area,'field')
      for(let z=minZ;z<maxZ;z+=3) fillRect(minX,maxX,z,z+1,'soil')
    } else if(kind==='livestock') {
      fillBlobs(...area,'hay',0.7,4)
      fillBlobs(...area,'mud',0.35,3)
      fillBlobs(...area,'puddle',0.15,2)
    } else if(kind==='nature') {
      fillBlobs(...area,'mud',0.5,4)
      fillBlobs(...area,'puddle',0.25,3)
    } else if(kind==='storage') fillRect(...area,'gravel')
    else if(kind==='machinery') fillBlobs(...area,'gravel',0.8,4)
    else if(kind==='residence') fillBlobs(...area,'hay',0.2,3)
  }

  function setPath(x,z) {
    if(inBounds(x,z)&&!inSafeZone(x,z)) cells[indexOf(x,z)]='path'
  }
  function paintCross(cx,cz) {
    for(let ox=-ROAD_HALF_WIDTH;ox<=ROAD_HALF_WIDTH;ox++) {
      for(let oz=-ROAD_HALF_WIDTH;oz<=ROAD_HALF_WIDTH;oz++) {
        if(Math.abs(ox)+Math.abs(oz)<=ROAD_HALF_WIDTH) setPath(cx+ox,cz+oz)
      }
    }
  }
  function paintLine(x0,z0,x1,z1) {
    const dx=x1-x0,dz=z1-z0
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))))
    for(let i=0;i<=n;i++) {
      const t=i/n
      paintCross(Math.round(x0+dx*t),Math.round(z0+dz*t))
    }
  }
  const centerCells=zones.map(({center})=>({x:Math.floor(center.x),z:Math.floor(center.z)}))
  for(const c of centerCells) paintCross(c.x,c.z)
  const upperZ=SAFE_ZONE.minZ-2,lowerZ=SAFE_ZONE.maxZ+2
  paintLine(-halfSize+1,upperZ,halfSize-2,upperZ)
  paintLine(-halfSize+1,lowerZ,halfSize-2,lowerZ)
  const trunkX=SAFE_ZONE.maxX+3
  paintLine(trunkX,upperZ,trunkX,lowerZ)
  for(const c of centerCells) paintLine(c.x,c.z,c.x,c.z<0?upperZ:lowerZ)

  const dirs=[[1,0],[-1,0],[0,1],[0,-1]]
  function bfsReachable(startX,startZ,targetSet) {
    const visited=new Uint8Array(size*size)
    const queue=[[startX,startZ]]
    visited[indexOf(startX,startZ)]=1
    let remaining=targetSet.size
    if(targetSet.has(indexOf(startX,startZ))) remaining--
    for(let head=0;head<queue.length;head++) {
      const [cx,cz]=queue[head]
      for(const [dx,dz] of dirs) {
        const nx=cx+dx,nz=cz+dz
        if(!inBounds(nx,nz)) continue
        const ni=indexOf(nx,nz)
        if(visited[ni]||cells[ni]!=='path') continue
        visited[ni]=1
        queue.push([nx,nz])
        if(targetSet.has(ni)&& --remaining===0) return {reachable:true,visited}
      }
    }
    return {reachable:remaining===0,visited}
  }

  function connectWithPath(ax,az,bx,bz) {
    const prev=new Int32Array(size*size).fill(-1)
    const queue=[[ax,az]]
    const startIdx=indexOf(ax,az)
    prev[startIdx]=startIdx
    for(let head=0;head<queue.length;head++) {
      const [cx,cz]=queue[head]
      if(cx===bx&&cz===bz) break
      for(const [dx,dz] of dirs) {
        const nx=cx+dx,nz=cz+dz
        if(!inBounds(nx,nz)||inSafeZone(nx,nz,SAFE_BUFFER)) continue
        const ni=indexOf(nx,nz)
        if(prev[ni]!==-1) continue
        prev[ni]=indexOf(cx,cz)
        queue.push([nx,nz])
      }
    }
    let cur=indexOf(bx,bz)
    if(prev[cur]===-1) return false
    while(cur!==startIdx) {
      paintCross(cur%size-halfSize,Math.floor(cur/size)-halfSize)
      cur=prev[cur]
    }
    return true
  }

  const targets=new Set(centerCells.map(c=>indexOf(c.x,c.z)))
  const start=centerCells[0]
  for(let iter=0;iter<6;iter++) {
    const {reachable,visited}=bfsReachable(start.x,start.z,targets)
    if(reachable) break
    for(const c of centerCells) {
      if(!visited[indexOf(c.x,c.z)]) {
        connectWithPath(start.x,start.z,c.x,c.z)
        paintCross(c.x,c.z)
      }
    }
  }
  for(const c of centerCells) paintCross(c.x,c.z)
  fillRect(SAFE_ZONE.minX,SAFE_ZONE.maxX+1,SAFE_ZONE.minZ,SAFE_ZONE.maxZ+1,'grass')
  if(!bfsReachable(start.x,start.z,targets).reachable) throw new RangeError('zone centers not connected')
  for(const i of targets) if(cells[i]!=='path') throw new RangeError('zone center not path')
  for(let z=SAFE_ZONE.minZ;z<=SAFE_ZONE.maxZ;z++) {
    for(let x=SAFE_ZONE.minX;x<=SAFE_ZONE.maxX;x++) {
      if(cells[indexOf(x,z)]!=='grass') throw new RangeError('safe zone not grass')
    }
  }
  return {seed,halfSize,cellSize:1,size,cells,zones}
}

export function sampleSurface(terrain,x,z) {
  if(!terrain||typeof terrain!=='object'||terrain.cellSize!==1) throw new RangeError('invalid terrain')
  const {halfSize,size,cells}=terrain
  if((halfSize!==32&&halfSize!==48)||size!==2*halfSize||!Array.isArray(cells)||cells.length!==size*size)
    throw new RangeError('invalid terrain dimensions')
  if(!Number.isFinite(x)||!Number.isFinite(z)) throw new RangeError('invalid coordinates')
  const clamp=v=>Math.max(-halfSize,Math.min(halfSize-1,Math.floor(v)))
  const surface=cells[(clamp(z)+halfSize)*size+(clamp(x)+halfSize)]
  if(!SURFACES.includes(surface)) throw new RangeError('invalid surface')
  return surface
}

export function getSurfaceEffects(kind) {
  if(!SURFACES.includes(kind)) throw new RangeError('unknown surface')
  return {...SURFACE_EFFECTS[kind]}
}
