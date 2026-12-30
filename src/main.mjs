import {advance} from './core/state.mjs'
import {normalizeMovement} from './utils/inputMath.mjs'
import {createController} from './input/controller.mjs'
import {mountControls} from './ui/controls.mjs'
import {pasture} from './scene.mjs'

let activeCleanup = null

export function start(T,status) {
  activeCleanup?.()
  let dispose = null
  function cleanup(){
    const release = dispose
    dispose = null
    if(activeCleanup===cleanup) activeCleanup=null
    release?.()
  }
  try {
    mount(T,status,fn=>{dispose=fn})
    activeCleanup=cleanup
    return cleanup
  } catch(error) {
    cleanup()
    throw error
  }
}

function mount(T,status,register){
  const releases=[]
  register(()=>{ while(releases.length) releases.pop()() })
  let stopped = false
  let frameId = 0
  const renderer=new T.WebGLRenderer({antialias:true})
  releases.push(()=>renderer.dispose())
  const canvas=renderer.domElement
  const {scene,sheep,dog,marker,shadow}=pasture(T)
  releases.push(()=>{
    const resources=new Set()
    scene.traverse(obj=>{
      if(obj.geometry) resources.add(obj.geometry)
      if(obj.material) resources.add(obj.material)
    })
    for(const resource of resources) resource.dispose()
  })
  const camera=new T.PerspectiveCamera(55,1,.1,100)
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
    renderer.setSize(innerWidth,innerHeight)
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
  }
  resize()
  addEventListener('resize',resize)
  releases.push(()=>removeEventListener('resize',resize))
  document.body.append(canvas)
  releases.push(()=>canvas.remove())
  const input=createController(normalizeMovement)
  releases.push(()=>input.dispose())
  const controls=document.querySelector('#controls')
  let unmountControls=mountControls(controls,input)
  releases.push(()=>unmountControls())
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
    try { canvas.setPointerCapture(drag) } catch { drag=null }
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
  function onVisibility(){
    if(document.visibilityState==='hidden') reset()
  }
  document.addEventListener('visibilitychange',onVisibility)

  let lost=false
  function onLost(event){
    event.preventDefault()
    lost=true
    cancelAnimationFrame(frameId)
    reset()
    unmountControls()
    status.textContent='畫面暫停 · 等待 WebGL 恢復'
  }
  function onRestored(){
    if(!lost || stopped) return
    unmountControls=mountControls(controls,input)
    lost=false
    reset()
    frameId=requestAnimationFrame(frame)
  }
  canvas.addEventListener('webglcontextlost',onLost)
  canvas.addEventListener('webglcontextrestored',onRestored)
  releases.push(()=>{
    canvas.removeEventListener('webglcontextlost',onLost)
    canvas.removeEventListener('webglcontextrestored',onRestored)
    stopped=true
    cancelAnimationFrame(frameId)
    removeEventListener('blur',reset)
    removeEventListener('pagehide',reset)
    document.removeEventListener('visibilitychange',onVisibility)
    canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=null
    canvas.onpointercancel=canvas.onlostpointercapture=null
  })
  const direction=new T.Vector3(0,0,-1), focus=p.clone()
  const bound=n=>Math.max(-22,Math.min(22,n))
  function frame(now){
    if(stopped || lost) return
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
    } else if(phase==='settle' && (wait-=dt)<=0){
      // Free practice has no destructible map or settlement rewards yet.
      do { q.set(Math.random()*32-16,0,Math.random()*32-16) } while(q.distanceTo(p)<5)
      dog.rotation.x=0
      phase=advance(phase,'practiceNext')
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
    frameId=requestAnimationFrame(frame)
  }
  frameId=requestAnimationFrame(frame)
}
