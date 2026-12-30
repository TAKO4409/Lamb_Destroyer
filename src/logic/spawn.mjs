import {occupied} from './destruction.mjs'

export function findSpawn(sheep, targets, random=Math.random){
  function safe(x,z){
    return Math.abs(x)<=16 && Math.abs(z)<=16 &&
      Math.hypot(x-sheep.x,z-sheep.z)>=5 &&
      !targets.some(t=>occupied(t,{x,z},1.6))
  }
  for(let i=0;i<32;i++){
    const x=random()*32-16, z=random()*32-16
    if(safe(x,z)) return {x,z}
  }
  // Prefer the centre, then expand in rings without relying on the RNG.
  for(let r=0;r<=16;r++){
    for(let x=-r;x<=r;x++){
      for(let z=-r;z<=r;z++){
        if(Math.max(Math.abs(x),Math.abs(z))===r && safe(x,z)) return {x,z}
      }
    }
  }
  return null
}

// Keep the exact landing whenever there is space for the dog and a run-up.
// Otherwise search nearby rings in 10 cm steps, never teleport a living dog.
export function safeLanding(point, targets){
  function free(p,r){
    return Math.abs(p.x)<=22 && Math.abs(p.z)<=22 && !targets.some(t=>occupied(t,p,r))
  }
  function reachable(p){
    if(!free(p,.65)) return false
    for(let i=0;i<16;i++){
      const angle=i*Math.PI/8
      let clear=true
      for(let k=1;k<=10;k++){
        if(!free({x:p.x+.3*k*Math.cos(angle),z:p.z+.3*k*Math.sin(angle)},.48)){
          clear=false
          break
        }
      }
      if(clear) return true
    }
    return false
  }
  if(reachable(point)) return {x:point.x,z:point.z}
  for(let ring=1;ring<=40;ring++){
    for(let i=0;i<32;i++){
      const angle=i*Math.PI/16
      const p={x:point.x+.1*ring*Math.cos(angle),z:point.z+.1*ring*Math.sin(angle)}
      if(reachable(p)) return p
    }
  }
  return null
}
