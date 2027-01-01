// DS-014: R1 placement, R2 small farm weights and R3 large farm allocation.
import { FARM_OBJECTS } from './farmObjects.mjs?v=gm013'
import { sampleSurface } from './terrain.mjs'

const ALL_KINDS = Object.keys(FARM_OBJECTS)
const EXTRA_LIMITS_BY_HALF = {
  32: { crate:2, barrel:2, fence:1, rock:1, car:1, house:1,
    hayBale:2, hayStack:1, tractor:1, trailer:1, barn:1,
    chickenCoop:1, cowshed:1, tree:2, bush:2, cropPatch:2 },
  48: { crate:5, barrel:5, fence:4, rock:4, car:2, house:2,
    hayBale:7, hayStack:6, tractor:3, trailer:3, barn:3,
    chickenCoop:5, cowshed:3, tree:12, bush:12, cropPatch:12 }
}
const TOTAL_TARGET_BY_HALF = {32:{min:16,max:32},48:{min:60,max:100}}
const EXTRA_WEIGHT_BY_HALF = {
  32: { crate:3, barrel:3, fence:2, rock:2, car:1, house:1,
    hayBale:3, hayStack:2, tractor:1, trailer:1, barn:1,
    chickenCoop:2, cowshed:1, tree:3, bush:3, cropPatch:3 },
  48: { crate:4, barrel:4, fence:3, rock:3, car:1, house:1,
    hayBale:4, hayStack:3, tractor:1, trailer:1, barn:1,
    chickenCoop:3, cowshed:1, tree:4, bush:4, cropPatch:4 }
}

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

function buildTasks(halfSize, rand) {
  const limits = EXTRA_LIMITS_BY_HALF[halfSize]
  const weights = EXTRA_WEIGHT_BY_HALF[halfSize]
  const {min,max} = TOTAL_TARGET_BY_HALF[halfSize]
  const totalTarget = min + Math.floor(rand() * (max - min + 1))
  const counts = Object.fromEntries(ALL_KINDS.map(kind => [kind,1]))
  let remaining = totalTarget - ALL_KINDS.length
  const capacity = ALL_KINDS.reduce((sum,k) => sum + limits[k],0)
  if (remaining > capacity) throw new RangeError('Insufficient farm allocation capacity')

  for (let guard=0; remaining>0 && guard<2000; guard++) {
    const eligible = ALL_KINDS.filter(k => counts[k]-1 < limits[k])
    const sum = eligible.reduce((s,k) => s+weights[k],0)
    if (!sum) break
    let r = rand()*sum
    for (const kind of eligible) {
      if (r < weights[kind]) {
        counts[kind]++
        remaining--
        break
      }
      r -= weights[kind]
    }
  }
  if (remaining !== 0) throw new RangeError('Farm allocation incomplete')
  const tasks = []
  for (const kind of ALL_KINDS) {
    for (let i=0; i<counts[kind]; i++) tasks.push({kind,required:i===0})
  }
  return tasks.sort((a,b) => {
    const oa=FARM_OBJECTS[a.kind], ob=FARM_OBJECTS[b.kind]
    if (a.required !== b.required) return a.required ? -1 : 1
    return ob.w*ob.d - oa.w*oa.d
  })
}

// Probe a 3 by 1.5 metre lane on each side, excluding the object itself.
function allAccessible(placed,halfSize) {
  return placed.every(item => {
    const {x,z,w,d} = item
    const probes = [
      [x+w+1.5,z,1.5,.75], [x-w-1.5,z,1.5,.75],
      [x,z+d+1.5,.75,1.5], [x,z-d-1.5,.75,1.5]
    ]
    return probes.some(([cx,cz,hw,hd]) =>
      Math.abs(cx)+hw <= halfSize && Math.abs(cz)+hd <= halfSize &&
      placed.every(p => p===item || Math.abs(cx-p.x)>=hw+p.w || Math.abs(cz-p.z)>=hd+p.d))
  })
}

function canPlace(candidate,placed,terrain) {
  const {x,z,w,d} = candidate
  const {halfSize} = terrain
  if (Math.abs(x)+w > halfSize-3 || Math.abs(z)+d > halfSize-3) return false
  for (let gz=Math.floor(z-d); gz<=Math.floor(z+d-1e-9); gz++) {
    for (let gx=Math.floor(x-w); gx<=Math.floor(x+w-1e-9); gx++) {
      if (gx>=-2 && gx<=2 && gz>=-3 && gz<=6) return false
      if (sampleSurface(terrain,gx+.5,gz+.5)==='path') return false
    }
  }
  for (const p of placed) {
    if (Math.abs(x-p.x)-(w+p.w)<1.5 && Math.abs(z-p.z)-(d+p.d)<1.5) return false
  }
  return allAccessible(placed.concat(candidate),halfSize)
}

export function generateFarmLayout({terrain}={}) {
  if (!terrain || !Number.isInteger(terrain.seed) || terrain.seed<0 || terrain.seed>4294967295 ||
      ![32,48].includes(terrain.halfSize) || !Array.isArray(terrain.zones))
    throw new RangeError('Invalid farm terrain')
  const rand = mulberry32(terrain.seed ^ 0x9e3779b9)
  const placed = []
  for (const {kind,required} of buildTasks(terrain.halfSize,rand)) {
    const {w,d,zones} = FARM_OBJECTS[kind]
    const options = terrain.zones.filter(zone => zones.includes(zone.kind))
    if (!options.length) throw new RangeError('No applicable zone for '+kind)
    const first = options.splice(Math.floor(rand()*options.length),1)[0]
    let found = null
    function tryPoint(x,z) {
      const candidate = {kind,x,z,w,d}
      if (canPlace(candidate,placed,terrain)) found = candidate
    }
    // Representatives may fall back to another compatible zone.
    for (const zone of required ? [first,...options] : [first]) {
      const minX=zone.minX+w, maxX=zone.maxX-w
      const minZ=zone.minZ+d, maxZ=zone.maxZ-d
      if (maxX<=minX || maxZ<=minZ) continue
      if (zone===first) {
        for (let i=0; i<200 && !found; i++)
          tryPoint(minX+rand()*(maxX-minX),minZ+rand()*(maxZ-minZ))
      }
      for (let z=minZ; z<=maxZ && !found; z++)
        for (let x=minX; x<=maxX && !found; x++) tryPoint(x,z)
      if (found) break
    }
    if (found) placed.push(found)
    else if (required) throw new RangeError('Unable to place required '+kind)
  }
  if (!allAccessible(placed,terrain.halfSize)) throw new RangeError('Farm access blocked')
  return placed.map(({kind,x,z}) => ({kind,x,z}))
}
