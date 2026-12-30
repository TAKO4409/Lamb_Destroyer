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
