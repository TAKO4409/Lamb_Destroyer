# GM-007｜物件受擊視覺與動畫復位補審

請 Gemini 核對已部署的 75bc9326b03d4cba0599b7bfd2df7478b5264fd5，確認 5 份檔案及文末標記後審查。

## 1. 目標檔名
play.html、src/main.mjs、src/scene.mjs、src/camera.mjs、src/logic/destruction.mjs。本次僅 play.html 與 src/main.mjs 有異動，其餘為依賴參照。

## 2. 輸入與輸出規格
追蹤 hit 到 showImpact、updateShake、burst、畫面更新及 cleanup。檢查連擊、同幀多次命中、零傷害、破壞中斷、背景切換、WebGL 恢復、碎屑池重用與共享資源、撞擊位置、相機遮擋及模組版本。確認視覺不改碰撞、HP、分數。列出核心結論、阻斷與剩餘風險、交接需求。每項缺陷給出函式、觸發方式與證據。區分推測、靜態確認和實測，判定能否保留此試玩版。

## 3. 明確禁止事項
只讀，不修改、不推送、不部署。不把前次整合測試列為自己實測。缺檔時指出缺少的檔名。

## 4. 驗收範例
1. 房屋連續受擊仍直立，未摧毀時可見短暫碎屑。岩石固定。不得改變目標位置或造成額外傷害。
2. 木箱、木桶、柵欄、汽車受擊後約 0.18 秒復位，連擊不累積角度，晃動中摧毀不再顯示或殘留動畫。

## play.html

```
<!doctype html>
<html lang="zh-Hant"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>紫毛小羊大暴走 · 牧場試跑</title>
<style>
body{margin:0;background:#172538;color:white;font:bold 15px system-ui;overflow:hidden;user-select:none}
canvas{display:block;touch-action:none}
#hud,#rotate{position:fixed;top:calc(12px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);background:#20193de0;border-radius:22px;padding:9px 18px;white-space:nowrap;pointer-events:none;z-index:2}
#arrow{display:inline-block;color:#ffda63;margin-right:10px}
#rotate{display:none;top:22%}
@media(orientation:portrait){#rotate{display:block}}
</style>
<div id="hud"><span id="arrow"></span><span id="status">牧場載入中…</span></div>
<div id="rotate">請把手機橫放</div><div id="controls"></div>
<script type="module">
const status = document.querySelector('#status')
function load(url){
  return new Promise((resolve,reject)=>{
    const s = document.createElement('script')
    const timer = setTimeout(()=>{s.remove(); reject()},8000)
    s.onload = ()=>{clearTimeout(timer); window.THREE ? resolve() : reject()}
    s.onerror = ()=>{clearTimeout(timer); reject()}
    s.src = url
    document.head.append(s)
  })
}
try {
  const {start} = await import('./src/main.mjs?v=shake1')
  await load('https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js')
    .catch(()=>load('https://unpkg.com/three@0.160.0/build/three.min.js'))
  const cleanup=start(window.THREE,status)
  function onExit(event){
    if(event.persisted) return
    window.removeEventListener('pagehide',onExit)
    cleanup()
  }
  window.addEventListener('pagehide',onExit)
} catch(e) {
  status.textContent = '載入失敗 · ' + (e?.message || '請檢查網路再重新整理')
}
</script></html>

```

## src/main.mjs

```
import {mountScoreHud} from './ui/scoreHud.mjs'
import {scoreRound} from './logic/scoreSystem.mjs'
import {createRoundTracker} from './logic/roundTracker.mjs'
import {mountDogHud} from './ui/dogHud.mjs'
import {getLaunch,sampleFlight,applyDogHit} from './logic/dogFlight.mjs'
import {createFollowCamera} from './camera.mjs'
import {findSpawn,safeLanding} from './logic/spawn.mjs?v=2f004b33'
import {mountImpactHud} from './ui/impactHud.mjs'
import {createTargets,createFlightMotion,occupied} from './logic/destruction.mjs?v=ds005'
import {advance} from './core/state.mjs'
import {normalizeMovement} from './utils/inputMath.mjs'
import {createController} from './input/controller.mjs?v=2f004b33'
import {mountControls} from './ui/controls.mjs?v=2f004b33'
import {pasture} from './scene.mjs?v=cam1'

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
  const {scene,scenery,sheep,dog,marker,shadow,buildTarget}=pasture(T)
  releases.push(()=>{
    const resources=new Set()
    scene.traverse(obj=>{
      if(obj.geometry) resources.add(obj.geometry)
      if(obj.material) resources.add(obj.material)
    })
    for(const resource of resources) resource.dispose()
  })
  const targets=createTargets()
  const tracker=createRoundTracker(targets,scoreRound)
  let round=null
  const models=targets.map(buildTarget)
  // Reuse a bounded pool. Debris is visual only and never participates in damage.
  const chips=Array.from({length:24},()=>{
    const mesh=new T.Mesh(models[0].children[0].geometry,models[0].children[0].material)
    mesh.visible=false
    scene.add(mesh)
    return {mesh,v:new T.Vector3(),life:0}
  })
  let cursor=0
  function burst(model,origin=model.position,count=8){
    for(let k=0;k<count;k++){
      const chip=chips[cursor++%chips.length]
      const angle=k*Math.PI/4
      chip.mesh.material=model.children[k%model.children.length].material
      chip.mesh.position.copy(origin)
      chip.mesh.position.y=.8
      chip.mesh.scale.set(.17,.12,.3)
      chip.mesh.visible=true
      chip.v.set(3*Math.cos(angle),2+k%3,3*Math.sin(angle))
      chip.life=.68
    }
  }
  // Visual effects only. Keep collision boxes and root positions fixed.
  const shake=new Map()
  const amplitude={crate:.045,barrel:.045,fence:.018,car:.012}
  function showImpact(hit,contact){
    const model=models[hit.id]
    const kind=targets[hit.id].kind
    shake.delete(model)
    model.rotation.z=0
    model.visible=!hit.destroyedNow
    if(hit.destroyedNow) burst(model)
    else if(kind==='house') burst(model,contact,3)
    else if(amplitude[kind]) shake.set(model,{age:0,amount:amplitude[kind]})
  }
  function updateShake(dt){
    for(const [model,effect] of shake){
      effect.age+=dt
      const t=effect.age/.18
      if(t>=1){
        model.rotation.z=0
        shake.delete(model)
      } else {
        model.rotation.z=effect.amount*Math.sin(4*Math.PI*t)*(1-t)
      }
    }
  }
  const level=document.createElement('button')
  level.type='button'
  level.style.cssText='position:fixed;top:calc(10px + env(safe-area-inset-top));left:calc(10px + env(safe-area-inset-left));padding:10px;color:white;background:#38255b;border:0;border-radius:15px;touch-action:manipulation'
  let noSpace=false
  let power=1, moveDog
  const label=()=>{level.textContent='測試 Lv.'+power}
  label()
  level.onclick=()=>{power=power%4+1; label(); level.blur()}
  document.body.append(level)
  releases.push(()=>level.remove())
  const camera=new T.PerspectiveCamera(55,1,.1,100)
  const follow=createFollowCamera(T,camera,[...scenery,...models])
  releases.push(follow.dispose)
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
  const scoreRoot=document.createElement('div')
  document.body.append(scoreRoot)
  releases.push(()=>scoreRoot.remove())
  releases.push(mountScoreHud(scoreRoot,canvas,{
    rounds:0,totalScore:0,cleared:targets.filter(t=>t.hp===0).length,total:targets.length
  }))
  const dogRoot=document.createElement('div')
  document.body.append(dogRoot)
  releases.push(()=>dogRoot.remove())
  releases.push(mountDogHud(dogRoot,canvas))
  const impactRoot=document.createElement('div')
  document.body.append(impactRoot)
  releases.push(()=>impactRoot.remove())
  releases.push(mountImpactHud(impactRoot,canvas))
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
  let hp=100, charge=0, launch
  let lastHud=''
  function updateHud(){
    const charging=phase==='explore' && !dash && input.charging
    const percent=charging ? Math.round(input.charge*100) : 0
    const key=[hp,charging,percent,phase].join('/')
    if(lastHud===key) return
    lastHud=key
    canvas.dispatchEvent(new CustomEvent('lamb:dog',{detail:{hp,maxHp:100,charging,percent,phase}}))
  }
  let previous=0, dash=0, flight=0, wait=0
  function reset(){
    input.reset()
    updateHud()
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
  function land(){
    hp=applyDogHit(hp,{type:'land'}).hpAfter
    dog.rotation.x=0
    phase=advance(phase,'landed')
    const result=round.finish()
    round=null
    if(result) canvas.dispatchEvent(new CustomEvent('lamb:round',{detail:result}))
    wait=.8
  }
  function frame(now){
    if(stopped || lost) return
    const dt=previous?Math.max(0,Math.min(.05,(now-previous)/1000)):0
    previous=now
    const a=input.read(), c=Math.cos(yaw), s=Math.sin(yaw)
    if(phase!=='explore' || dash) input.cancelCharge()
    if(phase==='explore'){
      const strength=Math.hypot(a.x,a.y)
      if(!dash && strength){
        direction.set(a.x*c+a.y*s,0,a.y*c-a.x*s).normalize()
        sheep.rotation.y=Math.atan2(-direction.x,-direction.z)
      }
      if(a.ram && !dash){ charge=input.charge; dash=.36 }
      const moving=dash>0
      const oldX=p.x, oldZ=p.z
      p.addScaledVector(direction,moving?19*Math.min(dt,dash):dt*strength*(a.sprint?10:6))
      p.x=bound(p.x)
      p.z=bound(p.z)
      // Slide along solid props without allowing sheep damage.
      const intendedZ=p.z
      p.z=oldZ
      if(targets.some(t=>occupied(t,p,.48))) p.x=oldX
      p.z=intendedZ
      if(targets.some(t=>occupied(t,p,.48))) p.z=oldZ
      dash=Math.max(0,dash-dt)
      // A second ram may begin less than one frame away from the stopped dog.
      if(moving && p.distanceTo(q)<1.55 && (q.x-oldX)*direction.x+(q.z-oldZ)*direction.z>=0){
        if((q.x-p.x)*direction.x+(q.z-p.z)*direction.z<0) p.set(oldX,0,oldZ)
        phase=advance(phase,'hit')
        launch=getLaunch(charge)
        hp=applyDogHit(hp,{type:'ram',charge}).hpAfter
        round=tracker.begin()
        moveDog=createFlightMotion(targets,direction,launch,round.recordDistance)
        level.disabled=true
        dash=flight=0
      }
    } else if(phase==='flight'){
      const grounded=flight>=launch.duration
      const step=grounded ? dt : Math.min(launch.duration-flight,dt)
      if(!grounded) flight=Math.min(launch.duration,flight+step)
      const height=grounded ? 0 : sampleFlight(launch,flight).height
      const hits=moveDog(q,height,step,power,1,grounded)
      for(const hit of hits){
        round.recordHit(hit)
        hp=applyDogHit(hp,{type:'impact',kind:targets[hit.id].kind}).hpAfter
        showImpact(hit,q)
        canvas.dispatchEvent(new CustomEvent('lamb:impact',{bubbles:true,detail:{...hit,powerLevel:power}}))
      }
      dog.rotation.x=flight*Math.PI*2/launch.duration
      if(grounded) dog.rotation.x=0
      if(grounded && moveDog.stopped) land()
    } else if(phase==='settle' && !noSpace && (wait-=dt)<=0){
      level.disabled=false
      const spawn=hp===0 ? findSpawn(p,targets) : safeLanding(q,targets)
      if(spawn){
        if(hp===0) hp=100
        q.set(spawn.x,0,spawn.z)
        dog.rotation.x=0
        phase=advance(phase,'practiceNext')
      } else {
        noSpace=true
        level.textContent='重新試玩'
        level.onclick=()=>location.reload()
      }
    }
    updateHud()
    const exploring=phase==='explore'
    shadow.position.set(q.x,.025,q.z)
    marker.visible=exploring
    marker.position.set(q.x,2.2+.12*Math.sin(now*.005),q.z)
    focus.lerp(exploring?p:q,1-Math.exp(-9*dt))
    follow.update(focus,exploring?p:q,yaw,dt)
    arrow.textContent=exploring?'➤':''
    arrow.style.transform='rotate('+(Math.atan2(q.z-p.z,q.x-p.x)+yaw)+'rad)'
    status.textContent=noSpace?'找不到安全位置':exploring?'狗狗 '+p.distanceTo(q).toFixed(1)+' m · '+(dash?'衝刺中':'靠近後衝撞'):
      phase==='flight'?(flight>=launch.duration?'落地滑行中':'命中！狗狗飛行中'):'落地！準備下一次'
    updateShake(dt)
    for(const chip of chips){
      if(!chip.mesh.visible) continue
      chip.life-=dt
      chip.v.y-=15*dt
      chip.mesh.position.addScaledVector(chip.v,dt)
      chip.mesh.rotation.x+=dt*9
      chip.mesh.rotation.y+=dt*6
      chip.mesh.visible=chip.life>0 && chip.mesh.position.y>0
    }
    renderer.render(scene,camera)
    frameId=requestAnimationFrame(frame)
  }
  frameId=requestAnimationFrame(frame)
}

```

## src/scene.mjs

```
export function pasture(T) {
  const scene = new T.Scene()
  scene.background = new T.Color(0xa8e1fe)
  scene.fog = new T.Fog(0xa8e1fe,28,68)
  scene.add(new T.HemisphereLight(0xfff8ec,0xb5c8aa,1.9))
  const sun = new T.DirectionalLight(0xffefd1,2)
  sun.position.set(5,10,4)
  scene.add(sun)
  const ball = new T.SphereGeometry(1,14,10)
  const box = new T.BoxGeometry()
  const materials = new Map()
  function part(parent,color,x,y,z,w,h,d,geo=ball) {
    if (!materials.has(color)) materials.set(color,new T.MeshLambertMaterial({color}))
    const m = new T.Mesh(geo,materials.get(color))
    m.position.set(x,y,z)
    m.scale.set(w,h,d)
    parent.add(m)
    return m
  }
  part(scene,0x8fcf65,0,-.1,0,100,.2,100,box)
  const startOfScenery=scene.children.length
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16, x=Math.cos(a), z=Math.sin(a)
    part(scene,i%2?0x509f71:0x6eaf77,x*38,0,z*38,9,4+i%6,9)
    part(scene,0x95603f,x*26,1,z*26,.5,2,.5,box)
    part(scene,i%2?0x388864:0x579740,x*26,3,z*26,1.8,2.6,1.8)
  }
  for(const s of [-1,1]){
    for(let i=-23;i<=23;i+=2){
      part(scene,0xb78048,s*23,.45,i,.23,.9,.23,box)
      part(scene,0xb78048,i,.45,s*23,.23,.9,.23,box)
    }
    part(scene,0xe3ad6c,s*23,.6,0,.14,.22,46,box)
    part(scene,0xe3ad6c,0,.6,s*23,46,.22,.14,box)
  }
  const scenery=scene.children.slice(startOfScenery)
  for(let i=0;i<90;i++) part(scene,0x7ac159,21*Math.sin(i*31),.001,21*Math.cos(i*17),.65,.012,.26)
  function animal(lamb){
    const body=new T.Group()
    scene.add(body)
    const coat=lamb?0x9951df:0xd88436, face=lamb?0x483353:0xf3ac52
    part(body,coat,0,.75,0,.59,.53,.81)
    if(lamb) for(let i=0;i<10;i++){
      const a=i*Math.PI/5
      part(body,i%2?0xb379f6:0xa76bed,.4*Math.cos(a),.92,.59*Math.sin(a),.34,.42,.34)
    }
    part(body,face,0,1,-.69,.5,.5,.47)
    part(body,0xfff2db,0,.86,-1.05,.28,.21,.2)
    part(body,0x302439,0,.94,-1.21,.115,.08,.08)
    for(const s of [-1,1]){
      for(const z of [-.4,.4]) part(body,face,s*.31,.3,z,.135,.3,.135)
      part(body,0x231829,s*.2,1.1,-1.11,.065,.085,.06)
      part(body,lamb?coat:0x743e24,s*.48,1,-.64,.15,lamb?.17:.38,.22)
      if(lamb) part(body,0xffdb90,s*.45,1.3,-.69,1,1,1,new T.TorusGeometry(.23,.09,7,18,5)).rotation.y=s*1.3
    }
    part(body,0xfff6e6,0,.98,.73,.19,lamb?.2:.4,.18).rotation.x=.65
    return body
  }
  const sheep=animal(true),dog=animal(false)
  const shadow=part(scene,0x61964a,0,.02,0,.64,.018,.85)
  const marker=part(scene,0xffb51d,0,0,0,1,1,1,new T.ConeGeometry(.25,.48,5))
  marker.rotation.z=Math.PI
  function buildTarget(t){
    const g=new T.Group()
    scene.add(g)
    g.position.set(t.x,0,t.z)
    const wood=0xab5628, trim=0xf1b45c, dark=0x38344c
    const block=(color,x,y,z,w,h,d)=>part(g,color,x,y,z,w,h,d,box)
    switch(t.kind){
      case 'crate':
        block(wood,0,.7,0,1.38,1.38,1.38)
        for(const s of [-1,1]){
          block(trim,0,.7,.71,1.75,.13,.06).rotation.z=s*.78
          block(trim,0,.7+s*.61,0,1.44,.15,1.44)
        }
        break
      case 'barrel':
        for(const [y,h,r,col] of [[.75,1.5,.57,wood],[.26,.15,.61,dark],[1.24,.15,.61,dark]])
          part(g,col,0,y,0,1,1,1,new T.CylinderGeometry(r,r,h,12))
        break
      case 'fence':
        for(const s of [-1,1]){
          block(wood,1.5*s,.7,0,.24,1.4,.32)
          block(trim,0,.78+s*.32,.02,3.6,.2,.26)
        }
        break
      case 'rock':
        part(g,0x727889,0,.8,0,1.45,1.3,1.25,new T.DodecahedronGeometry(1))
        break
      case 'car':
        block(0xd24838,0,.68,0,4,.8,1.94)
        block(0x426483,-.18,1.32,0,2.25,.65,1.66)
        block(0xff7053,-.18,1.68,0,2.4,.14,1.75)
        for(const s of [-1,1]) for(const k of [-1,1])
          part(g,dark,k*1.24,.41,s*.96,.43,.43,.18)
        break
      case 'house':
        block(0xffda94,0,1.55,0,4.8,3.1,4)
        block(wood,0,1,2,1.05,2,.12)
        for(const s of [-1,1]){
          block(0x48778e,s*1.5,1.65,2,.9,.95,.12)
          block(0xc54534,s*1.25,3.86,0,3,.24,4.4).rotation.z=-s*.54
        }
        break
    }
    return g
  }
  return {scene,scenery,sheep,dog,marker,shadow,buildTarget}
}

```

## src/camera.mjs

```
// Only scenery and props participate. Do not mutate shared game materials.
export function createFollowCamera(T, camera, obstacles) {
  const ray = new T.Ray()
  const point = new T.Vector3()
  const aim = new T.Vector3()
  const offset = new T.Vector3()
  let zoom = 1
  const entries = obstacles.map(root => {
    const parts = []
    root.traverse(node => {
      if (node.isMesh) parts.push({node, original: node.material})
    })
    return {root, parts, box: new T.Box3(), tilt: NaN, alpha: 1}
  })

  function fade(entry, alpha) {
    if (alpha === entry.alpha) return
    entry.alpha = alpha
    for (const part of entry.parts) {
      if (alpha === 1) {
        part.node.material = part.original
        continue
      }
      if (!part.ghost) {
        part.ghost = part.original.clone()
        part.ghost.transparent = true
        part.ghost.depthWrite = false
      }
      part.ghost.opacity = alpha
      part.node.material = part.ghost
    }
  }

  function update(focus, subject, yaw, dt) {
    aim.copy(focus)
    aim.y += .7
    offset.set(Math.sin(yaw)*8, 4.8, Math.cos(yaw)*8)
    // Test the full boom even during zoom, so the camera never hunts.
    ray.origin.copy(subject)
    ray.origin.y += .85
    ray.direction.copy(aim).add(offset).sub(ray.origin)
    const distance = ray.direction.length()
    ray.direction.normalize()
    let desired = 1
    for (const entry of entries) {
      const {root, box} = entry
      if (!root.visible) {
        fade(entry, 1)
        continue
      }
      // Static map. Only the damage tilt can change an obstacle's bounds.
      if (entry.tilt !== root.rotation.z) {
        box.setFromObject(root).expandByScalar(.55)
        entry.tilt = root.rotation.z
      }
      const blocked = box.containsPoint(ray.origin) ||
        (ray.intersectBox(box, point) && point.distanceTo(ray.origin) <= distance)
      if (blocked) {
        desired = .82
        fade(entry, Math.max(.055, entry.alpha - dt*16))
      } else {
        fade(entry, Math.min(1, entry.alpha + dt*3.5))
      }
    }
    zoom += (desired-zoom)*(1-Math.exp(-dt*(desired<zoom ? 12 : 5)))
    camera.position.copy(aim).addScaledVector(offset,zoom)
    camera.lookAt(aim)
  }

  function dispose() {
    for (const entry of entries) {
      fade(entry,1)
      for (const part of entry.parts) part.ghost?.dispose()
    }
  }
  return {update, dispose}
}

```

## src/logic/destruction.mjs

```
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
      const wallTime=(x,v)=>v ? Math.max(0,(Math.sign(v)*22-x)/v) : Infinity
      const tx=wallTime(position.x,vx), tz=wallTime(position.z,vz)
      const span=Math.min(remaining,tx,tz)
      const wallX=tx<=span+1e-10, wallZ=tz<=span+1e-10
      const end={
        x:wallX?Math.sign(vx)*22:position.x+vx*span,
        z:wallZ?Math.sign(vz)*22:position.z+vz*span,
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

```

GM-007 END 5/5
