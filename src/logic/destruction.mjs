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

export function createTargets(){
  return [
    ['crate',0,-3.7],['barrel',0,-16],['fence',7,-6],
    ['rock',-7,-5],['car',10,3],['house',-12,7],
    ['house',13,-14],['car',-12,-12],['rock',6,12],
    ['barrel',-5,10],['crate',4,6],['fence',-13,0]
  ].map(([kind,x,z],id)=>{
    const [name,hp,minLevel,w,d,h]=types[kind]
    return {id,kind,name,hp,maxHp:hp,minLevel,w,d,h,x,z}
  })
}

export function occupied(t,p,r=.6){
  return t.hp>0 && Math.abs(t.x-p.x)<=t.w+r && Math.abs(t.z-p.z)<=t.d+r
}

// Clip the flight segment against the box expanded by the dog's hitbox.
function entry(t,a,b){
  let lo=0, hi=1
  for(const [axis,min,max] of [
    ['x',t.x-t.w-.6,t.x+t.w+.6],['z',t.z-t.d-.6,t.z+t.d+.6],['y',-1.5,t.h]
  ]){
    const delta=b[axis]-a[axis]
    if(!delta){
      if(a[axis]<min || a[axis]>max) return null
      continue
    }
    const u=(min-a[axis])/delta, v=(max-a[axis])/delta
    lo=Math.max(lo,Math.min(u,v))
    hi=Math.min(hi,Math.max(u,v))
    if(lo>hi) return null
  }
  return lo
}

export function flightHits(targets){
  const touching=new Set()
  return function sweep(a,b,dt,powerLevel){
    if(dt<=0) return []
    const speed=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)/dt
    const hits=[]
    for(const t of targets){
      if(!t.hp) continue
      const time=entry(t,a,b)
      if(time!==null && !touching.has(t.id)){
        const result=resolveDamage({hp:t.hp,minLevel:t.minLevel,powerLevel,speed})
        t.hp=result.hpAfter
        hits.push({...result,time,id:t.id,name:t.name,minLevel:t.minLevel,maxHp:t.maxHp})
      }
      if(t.hp && occupied(t,b) && b.y<=t.h && b.y>=-1.5) touching.add(t.id)
      else touching.delete(t.id)
    }
    return hits.sort((a,b)=>a.time-b.time)
  }
}
