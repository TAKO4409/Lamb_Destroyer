import test from 'node:test'
import assert from 'node:assert/strict'
import {getDefaultPitch,stepView,getViewPose} from '../src/logic/viewMath.mjs'
import {findRescue} from '../src/logic/rescue.mjs'
import {createTargets,occupied} from '../src/logic/destruction.mjs'
import {HALF_SIZE} from '../src/logic/mapConfig.mjs'
const close=(a,b)=>assert(Math.abs(a-b)<1e-6)
const max=Number.MAX_VALUE
for(const [mode,y,z] of [['first',0,0],['back',4.8,8],['overhead',12,6]]){
 test(mode+' default, drag, wrap, zoom and limits',()=>{
  const pitch=getDefaultPitch(mode)
  const pose=getViewPose({mode,yaw:0,pitch})
  close(pose.offset.y,y)
  close(pose.offset.z,z)
  const drag={mode,yaw:0,pitch,dx:1,dy:1,sensitivity:1}
  close(stepView(drag).yaw,-.008)
  close(stepView(drag).pitch,pitch+.008)
  const across=stepView({...drag,yaw:-Math.PI+.004})
  close(across.yaw,Math.PI-.004)
  for(const dy of [-max,max]){
   const next=stepView({...drag,yaw:max,dx:-max,dy,sensitivity:2})
   assert(Number.isFinite(next.yaw)&&Math.abs(next.pitch)<Math.PI/2)
   const {offset,direction}=getViewPose({mode,...next})
   close(Math.hypot(...Object.values(direction)),1)
   const radius=Math.hypot(y,z)
   for(const k of ['x','y','z']) close(offset[k],-radius*direction[k])
   for(const zoom of [.82,1]) assert(.7+offset.y*zoom>=.7)
   if(mode!=='first') assert.notEqual(offset.y,y)
  }
  assert.throws(()=>stepView({...drag,sensitivity:3}),RangeError)
  assert.throws(()=>stepView({...drag,dy:NaN}),RangeError)
 })
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function verify(args){
 const before=structuredClone(args)
 const p=findRescue(args)
 assert(p)
 assert.deepEqual(findRescue(args),p)
 assert.deepEqual(args,before)
 assert(distance(args[args.actor],p)>=1)
 assert(distance(args[args.actor==='dog'?'sheep':'dog'],p)>=2.5)
 assert(Math.max(Math.abs(p.x),Math.abs(p.z))<=HALF_SIZE-1.5)
 assert(!args.targets.some(t=>occupied(t,p,1.5)))
 assert([[1,0],[-1,0],[0,1],[0,-1]].some(([x,z])=>{
   for(let i=0;i<=30;i++){
    const q={x:p.x+x*i/10,z:p.z+z*i/10}
    if(Math.max(Math.abs(q.x),Math.abs(q.z))>HALF_SIZE-.48||args.targets.some(t=>occupied(t,q,.48))) return false
   }
   return true
 }))
 return p
}
for(const actor of ['sheep','dog']){
 test(actor+' live crate, destroyed crate, corner and blocked map',()=>{
  const args={actor,sheep:{x:0,z:0},dog:{x:0,z:-6},targets:[]}
  const crate={kind:'crate',x:1,z:args[actor].z,w:.7,d:.7,hp:300}
  assert.notDeepEqual(verify({...args,targets:[crate]}),verify(args))
  assert.deepEqual(verify({...args,targets:[{...crate,hp:0}]}),verify(args))
  verify({...args,[actor]:{x:32,z:-32}})
  assert.equal(findRescue({...args,targets:[{...crate,w:70,d:70}]}),null)
 })
 test(actor+' rescue from obstacles on 100 generated maps',()=>{
  for(let seed=0;seed<100;seed++){
   const targets=createTargets(seed)
   const {x,z}=targets[seed%targets.length]
   verify({actor,sheep:{x:0,z:4},dog:{x:0,z:-2},targets,[actor]:{x,z}})
  }
 })
}
