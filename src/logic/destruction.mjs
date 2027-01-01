import {HALF_SIZE} from './mapConfig.mjs?v=gm015r1'
import {generateFarmLayout} from './farmLayout.mjs?v=gm015r1'
import {generateTerrain,sampleSurface,getSurfaceEffects} from './terrain.mjs?v=gm015r1'
import {FARM_OBJECTS} from './farmObjects.mjs?v=gm015r1'
import {PHYSICS,reflectVelocity,beginSlide,stepSlide} from './dogPhysics.mjs?v=gm015r1'
import {resolveDamage,TARGET_HP} from './damageSystem.mjs?v=gm015r1'

import {DOG_HEIGHT,DOG_RADIUS} from './actorSize.mjs?v=gm015r1'
export function createTargets(seed,terrain=generateTerrain({seed,halfSize:HALF_SIZE})){
  return generateFarmLayout({terrain}).map(({kind,x,z},id)=>{
    const {name,w,d,h,requiredForClear}=FARM_OBJECTS[kind]
    const hp=TARGET_HP[kind]
    return {id,kind,name,hp,maxHp:hp,w,d,h,x,z,requiredForClear}
  })
}

export function occupied(t,p,r=DOG_RADIUS){
  return t.hp>0 && Math.abs(t.x-p.x)<=t.w+r && Math.abs(t.z-p.z)<=t.d+r
}

// Clip the flight segment against the box expanded by the dog's hitbox.
function entry(t,a,b){
  let lo=0, hi=1, face=null, sign=0
  for(const [axis,min,max] of [
    ['x',t.x-t.w-DOG_RADIUS,t.x+t.w+DOG_RADIUS],['z',t.z-t.d-DOG_RADIUS,t.z+t.d+DOG_RADIUS],['y',(t.baseY??0)-DOG_HEIGHT,(t.baseY??0)+t.h]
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
      if(!occupied(t,a) || a.y>(t.baseY??0)+t.h || a.y<(t.baseY??0)-DOG_HEIGHT) touching.delete(t.id)
      const contact=entry(t,a,b)
      if(contact && !touching.has(t.id)) contacts.push({t,...contact})
    }
    // Resolve in travel order; never damage objects behind a survivor.
    contacts.sort((left,right)=>left.time-right.time)
    const hits=[]
    for(const {t,time,face,sign} of contacts){
      const result=resolveDamage({hp:t.hp,powerLevel,speed:speedAt ? speedAt(time) : speed})
      t.hp=result.hpAfter
      touching.add(t.id)
      hits.push({...result,time,face,sign,id:t.id,name:t.name,maxHp:t.maxHp})
      if(!result.destroyedNow) break
    }
    return hits
  }
}


// Vertical launch remains ballistic: low props may be cleared in flight.
// Reflect only the incoming normal component; retain most tangential speed.
export function createFlightMotion(targets,direction,launch,recordDistance=()=>{},terrain=null,floorAt=null){
  const sweep=flightHits(targets)
  const speed=launch.distance/launch.duration
  let sliding=false
  let velocity={x:direction.x*speed,z:direction.z*speed}
  const axes=['x','z']
  // Contact fractions describe distance, not elapsed time under friction.
  let deceleration=PHYSICS.groundDeceleration
  function sampleContact(full,fraction){
    if(fraction>=1) return full
    const target=Math.hypot(full.dx,full.dz)*fraction
    let lo=0, hi=full.elapsed
    for(let i=0;i<36;i++){
      const mid=(lo+hi)/2
      const point=stepSlide(velocity,mid,deceleration)
      if(Math.hypot(point.dx,point.dz)<target) lo=mid
      else hi=mid
    }
    return stepSlide(velocity,lo,deceleration)
  }
  function advance(position,height,dt,power,scale=1,grounded=false){
    // Height is clearance above local terrain; collision operates in world space.
    if(grounded && !sliding){
      velocity=beginSlide(velocity,PHYSICS.landingRetention)
      sliding=true
    }
    let remaining=dt
    const hits=[]
    for(let pass=0;pass<6 && remaining>1e-9;pass++){
      // Sweep only up to the first wall. A corner can reflect both axes.
      // Sample just inside the outgoing cell, including negative travel.
      const eps=1e-8
      const cellX=Math.floor(position.x+Math.sign(velocity.x)*eps)
      const cellZ=Math.floor(position.z+Math.sign(velocity.z)*eps)
      if(grounded && terrain){
        const surface=sampleSurface(terrain,cellX,cellZ)
        deceleration=PHYSICS.groundDeceleration*getSurfaceEffects(surface).slideDecelerationMultiplier
      }
      const slide=grounded && stepSlide(velocity,remaining,deceleration)
      const vx=slide ? slide.dx/remaining : velocity.x*scale
      const vz=slide ? slide.dz/remaining : velocity.z*scale
      const wallTime=(x,v)=>v ? Math.max(0,(Math.sign(v)*HALF_SIZE-x)/v) : Infinity
      const tx=wallTime(position.x,vx), tz=wallTime(position.z,vz)
      const crossing=(p,v,cell)=>v ? (cell+(v>0?1:0)-p)/v : Infinity
      const edge=slide && terrain ? Math.min(crossing(position.x,vx,cellX),crossing(position.z,vz,cellZ)) : Infinity
      const span=Math.min(remaining,tx,tz,edge)
      const wallX=tx<=span+1e-10, wallZ=tz<=span+1e-10
      const end={
        x:wallX?Math.sign(vx)*HALF_SIZE:position.x+vx*span,
        z:wallZ?Math.sign(vz)*HALF_SIZE:position.z+vz*span,
        y:position.y+(height-position.y)*span/remaining
      }
      if(floorAt){
        const clearance=position.y-floorAt(position.x,position.z)
        end.y=floorAt(end.x,end.z)+clearance+(height-clearance)*span/remaining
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
        if(!wallX && !wallZ){
          if(span===edge && slide && (velocity.x || velocity.z)) continue
          break
        }
        const normals=wallX && wallZ ? axes : [wallX?'x':'z']
        velocity=reflectVelocity(velocity,normals,PHYSICS.wallRestitution,PHYSICS.tangentRetention)
      }
    }
    advance.stopped=grounded && velocity.x===0 && velocity.z===0
    position.y=height+(floorAt?.(position.x,position.z)??0)
    return hits
  }
  return advance
}

