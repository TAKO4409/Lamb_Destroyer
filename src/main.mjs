import {advance} from './core/state.mjs'
import {normalizeMovement} from './utils/inputMath.mjs'
import {createController} from './input/controller.mjs'
import {mountControls} from './ui/controls.mjs'
import {pasture} from './scene.mjs'

export function start(T,status) {
  const renderer=new T.WebGLRenderer({antialias:true})
  const canvas=renderer.domElement
  const {scene,sheep,dog,marker,shadow}=pasture(T)
  const camera=new T.PerspectiveCamera(55,1,.1,100)
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
    renderer.setSize(innerWidth,innerHeight)
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
  }
  resize()
  addEventListener('resize',resize)
  document.body.append(canvas)
  const input=createController(normalizeMovement)
  mountControls(document.querySelector('#controls'),input)
  const arrow=document.querySelector('#arrow')
  const p=sheep.position, q=dog.position
  p.set(0,0,4)
  q.set(0,0,-2)
  dog.rotation.y=Math.PI
  let phase=advance('loading','ready'), yaw=0, drag=null, lastX=0
  canvas.onpointerdown=e=>{
    if(drag!==null || e.button!==0) return
    drag=e.pointerId
    lastX=e.clientX
    canvas.setPointerCapture(drag)
  }
  canvas.onpointermove=e=>{
    if(e.pointerId!==drag) return
    yaw-=(e.clientX-lastX)*.008
    lastX=e.clientX
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(e.pointerId===drag) drag=null
  }
  let previous=0, dash=0, flight=0, wait=0
  function reset(){
    input.reset()
    drag=null
    previous=0
    dash=0
  }
  addEventListener('blur',reset)
  addEventListener('pagehide',reset)
  document.addEventListener('visibilitychange',reset)
  const direction=new T.Vector3(0,0,-1), focus=p.clone()
  const bound=n=>Math.max(-22,Math.min(22,n))
  function frame(now){
    const dt=previous?Math.max(0,Math.min(.05,(now-previous)/1000)):0
    previous=now
    const a=input.read(), c=Math.cos(yaw), s=Math.sin(yaw)
    if(phase==='explore'){
      const strength=Math.hypot(a.x,a.y)
      if(!dash && strength){
        direction.set(a.x*c+a.y*s,0,a.y*c-a.x*s).normalize()
        sheep.rotation.y=Math.atan2(-direction.x,-direction.z)
      }
      if(a.ram && !dash) dash=.36
      const moving=dash>0
      p.addScaledVector(direction,moving?19*Math.min(dt,dash):dt*strength*(a.sprint?10:6))
      p.x=bound(p.x)
      p.z=bound(p.z)
      dash=Math.max(0,dash-dt)
      if(moving && p.distanceTo(q)<1.55 && (q.x-p.x)*direction.x+(q.z-p.z)*direction.z>=0){
        phase=advance(phase,'hit')
        dash=flight=0
      }
    } else if(phase==='flight'){
      flight=Math.min(1.4,flight+dt)
      q.addScaledVector(direction,dt*10)
      q.x=bound(q.x)
      q.z=bound(q.z)
      q.y=8*flight*(1.4-flight)
      dog.rotation.x=flight*Math.PI*2/1.4
      if(flight>=1.4){
        phase=advance(phase,'landed')
        wait=.8
      }
    } else if((wait-=dt)<=0){
      // Free practice has no destructible map or settlement rewards yet.
      do { q.set(Math.random()*32-16,0,Math.random()*32-16) } while(q.distanceTo(p)<5)
      dog.rotation.x=0
      phase=advance('loading','ready')
    }
    const exploring=phase==='explore'
    shadow.position.set(q.x,.025,q.z)
    marker.visible=exploring
    marker.position.set(q.x,2.2+.12*Math.sin(now*.005),q.z)
    focus.lerp(exploring?p:q,1-Math.exp(-9*dt))
    camera.position.set(focus.x+s*8,focus.y+5.5,focus.z+c*8)
    camera.lookAt(focus.x,focus.y+.7,focus.z)
    arrow.textContent=exploring?'➤':''
    arrow.style.transform='rotate('+(Math.atan2(q.z-p.z,q.x-p.x)+yaw)+'rad)'
    status.textContent=exploring?'狗狗 '+p.distanceTo(q).toFixed(1)+' m · '+(dash?'衝刺中':'靠近後衝撞'):
      phase==='flight'?'命中！狗狗飛行中':'落地！準備下一次'
    renderer.render(scene,camera)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
