import {HALF_SIZE} from './mapConfig.mjs'
import {generateLayout} from './mapLayout.mjs'
import {PHYSICS,reflectVelocity,beginSlide,stepSlide} from './dogPhysics.mjs'
import {resolveDamage} from './damageSystem.mjs'

// Horizontal half extents, full height. Dog position is at its feet.
const types = {
  crate: ['木箱',10,1,.7,.7,1.4],
  barrel:['木桶',15,1,.6,.6,1.5],
  fence: ['柵欄',25,1,1.8,.2,1.4],
  rock:  ['岩石',50,2,1.4,1.2,2.1],
  car:   ['汽車',100,3,2,1,1.7],
  house: ['房屋',200,4,2.4,2,4.8]
}

const extents=Object.fromEntries(Object.entries(types).map(([kind,[,,,w,d]])=>[kind,{w,d}]))

export function createTargets(seed){
  return generateLayout({seed,halfSize:HALF_SIZE,extents}).map(({kind,x,z},id)=>{
    const [name,hp,minLevel,w,d,h]=types[kind]
    return {id,kind,name,hp,maxHp:hp,minLevel,w,d,h,x,z}
  })
}

export function occupied(t,p,r=.6){
  return t.hp>0 && Math.abs(t.x-p.x)<=t.w+r && Math.abs(t.z-p.z)<=t.d+r
}

// Clip the flight segment against the box expanded by the dog's hitbox.
function entry(t,a,b){
  let lo=0, hi=1, face=null, sign=0
  for(const [axis,min,max] of [
    ['x',t.x-t.w-.6,t.x+t.w+.6],['z',t.z-t.d-.6,t.z+t.d+.6],['y',-1.5,t.h]
  ]){
    const delta=b[axis]-a[axis]
    if(!delta){
      if(a[axis]<min || a[axis]>max) return null
      continue
    }
    const u=(min-a[axis])/delta, v=(max-a[axis])/delta
    if(Math.min(u,v)>=lo){
      lo=Math.min(u,v)
      face=axis
      sign=-Math.sign(delta)
    }
    hi=Math.min(hi,Math.max(u,v))
    if(lo>hi) return null
  }
  return {time:lo,face,sign}
}

export function flightHits(targets){
  const touching=new Set()
  return function sweep(a,b,dt,powerLevel,speedAt){
    if(dt<=0) return []
    const speed=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)/dt
    const contacts=[]
    for(const t of targets){
      if(!t.hp) continue
      if(!occupied(t,a) || a.y>t.h || a.y< -1.5) touching.delete(t.id)
      const contact=entry(t,a,b)
      if(contact && !touching.has(t.id)) contacts.push({t,...contact})
    }
    // Resolve in travel order; never damage objects behind a survivor.
    contacts.sort((left,right)=>left.time-right.time)
    const hits=[]
    for(const {t,time,face,sign} of contacts){
      const result=resolveDamage({hp:t.hp,minLevel:t.minLevel,powerLevel,speed:speedAt ? speedAt(time) : speed})
      t.hp=result.hpAfter
      touching.add(t.id)
      hits.push({...result,time,face,sign,id:t.id,name:t.name,minLevel:t.minLevel,maxHp:t.maxHp})
      if(!result.destroyedNow) break
    }
    return hits
  }
}


// Vertical launch remains ballistic: all current props exceed the maximum arc.
// Reflect only the incoming normal component; retain most tangential speed.
export function createFlightMotion(targets,direction,launch,recordDistance=()=>{}){
  const sweep=flightHits(targets)
  const speed=launch.distance/launch.duration
  let sliding=false
  let velocity={x:direction.x*speed,z:direction.z*speed}
  const axes=['x','z']
  // Contact fractions describe distance, not elapsed time under friction.
  function sampleContact(full,fraction){
    if(fraction>=1) return full
    const target=Math.hypot(full.dx,full.dz)*fraction
    let lo=0, hi=full.elapsed
    for(let i=0;i<36;i++){
      const mid=(lo+hi)/2
      const point=stepSlide(velocity,mid,PHYSICS.groundDeceleration)
      if(Math.hypot(point.dx,point.dz)<target) lo=mid
      else hi=mid
    }
    return stepSlide(velocity,lo,PHYSICS.groundDeceleration)
  }
  function advance(position,height,dt,power,scale=1,grounded=false){
    if(grounded && !sliding){
      velocity=beginSlide(velocity,PHYSICS.landingRetention)
      sliding=true
    }
    let remaining=dt
    const hits=[]
    for(let pass=0;pass<6 && remaining>1e-9;pass++){
      // Sweep only up to the first wall. A corner can reflect both axes.
      const slide=grounded && stepSlide(velocity,remaining,PHYSICS.groundDeceleration)
      const vx=slide ? slide.dx/remaining : velocity.x*scale
      const vz=slide ? slide.dz/remaining : velocity.z*scale
      const wallTime=(x,v)=>v ? Math.max(0,(Math.sign(v)*HALF_SIZE-x)/v) : Infinity
      const tx=wallTime(position.x,vx), tz=wallTime(position.z,vz)
      const span=Math.min(remaining,tx,tz)
      const wallX=tx<=span+1e-10, wallZ=tz<=span+1e-10
      const end={
        x:wallX?Math.sign(vx)*HALF_SIZE:position.x+vx*span,
        z:wallZ?Math.sign(vz)*HALF_SIZE:position.z+vz*span,
        y:position.y+(height-position.y)*span/remaining
      }
      const proportion=span/remaining
      const speedAt=slide ? fraction=>{
        const contact=sampleContact(slide,proportion*fraction)
        return Math.hypot(contact.vx,contact.vz)
      } : null
      const events=sweep(position,end,span,power,speedAt)
      hits.push(...events)
      const last=events[events.length-1]
      const blocked=last && !last.destroyedNow
      const fraction=blocked ? last.time : 1
      if(!grounded) recordDistance(Math.hypot(end.x-position.x,end.z-position.z)*fraction)
      if(slide){
        const point=sampleContact(slide,proportion*fraction)
        velocity={x:point.vx,z:point.vz}
        remaining-=point.elapsed
      } else remaining-=span*fraction
      if(blocked){
        for(const k of ['x','y','z']) position[k]+=(end[k]-position[k])*fraction
        const axis=last.face
        if(!axes.includes(axis)) break
        position[axis]+=last.sign*.001
        velocity=reflectVelocity(velocity,[axis],PHYSICS.objectRestitution,PHYSICS.tangentRetention)
      } else {
        Object.assign(position,end)
        if(!wallX && !wallZ) break
        const normals=wallX && wallZ ? axes : [wallX?'x':'z']
        velocity=reflectVelocity(velocity,normals,PHYSICS.wallRestitution,PHYSICS.tangentRetention)
      }
    }
    advance.stopped=grounded && velocity.x===0 && velocity.z===0
    position.y=height
    return hits
  }
  return advance
}
