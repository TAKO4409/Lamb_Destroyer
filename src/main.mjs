import {guardPlay} from './input/playGestures.mjs?v=cl014'
import {getClearProgress} from './logic/clearProgress.mjs?v=cl014'
import {generateElevation,sampleElevation} from './logic/elevation.mjs?v=cl014'
import {DOG_HEIGHT,SHEEP_RADIUS,RAM_REACH} from './logic/actorSize.mjs?v=cl014'
import {getDefaultPitch,getViewPose,stepView} from './logic/viewMath.mjs?v=cl014'
import {findRescue} from './logic/rescue.mjs?v=cl014'
import {normalize} from './core/settings.mjs?v=cl014'
import {canStartRun,getMaxStamina,getRamCost,stepStamina,spendRam} from './logic/stamina.mjs?v=cl014'
import {generateTerrain,sampleSurface,getSurfaceEffects} from './logic/terrain.mjs?v=cl014'
import {HALF_SIZE} from './logic/mapConfig.mjs?v=cl014'
import {mountClearHud} from './ui/clearHud.mjs?v=cl014'
import {mountShop} from './ui/shop.mjs?v=cl014'
import {createProgression} from './core/progression.mjs?v=cl014'
import {mountScoreHud} from './ui/scoreHud.mjs?v=cl014'
import {scoreRound} from './logic/scoreSystem.mjs?v=cl014'
import {createRoundTracker} from './logic/roundTracker.mjs?v=cl014'
import {mountDogHud} from './ui/dogHud.mjs?v=cl014'
import {getLaunch,sampleFlight,applyDogHit} from './logic/dogFlight.mjs?v=cl014'
import {createFollowCamera} from './camera.mjs?v=cl014'
import {findSpawn,safeLanding} from './logic/spawn.mjs?v=cl014'
import {mountImpactHud} from './ui/impactHud.mjs?v=cl014'
import {createTargets,createFlightMotion,occupied} from './logic/destruction.mjs?v=cl014'
import {advance} from './core/state.mjs?v=cl014'
import {normalizeMovement} from './utils/inputMath.mjs?v=cl014'
import {createController} from './input/controller.mjs?v=cl014'
import {mountControls} from './ui/controls.mjs?v=cl014'
import {pasture} from './scene.mjs?v=cl014'

let activeCleanup = null

export function start(T,status,session={settings:normalize(),blocked(){}}) {
  activeCleanup?.()
  const progression=createProgression()
  const renderer=new T.WebGLRenderer({antialias:true})
  let dispose = null
  let closed=false
  function loadMap(previousSeed){
    dispose?.()
    session.blocked(false)
    progression.beginMap()
    try {
      mount(T,status,fn=>{dispose=fn},renderer,progression,loadMap,previousSeed,session)
    } catch(error){
      cleanup()
      status.textContent='牧場載入失敗，請重新整理'
      throw error
    }
  }
  function cleanup(){
    if(closed) return
    closed=true
    const release = dispose
    dispose = null
    if(activeCleanup===cleanup) activeCleanup=null
    try {release?.()} finally {renderer.dispose()}
  }
  try {
    loadMap()
    activeCleanup=cleanup
    return cleanup
  } catch(error) {
    cleanup()
    throw error
  }
}

function mount(T,status,register,renderer,progression,loadMap,previousSeed,session){
  const releases=[]
  register(()=>{ while(releases.length) releases.pop()() })
  let stopped = false
  let frameId = 0
  releases.push(()=>renderer.renderLists.dispose())
  const canvas=renderer.domElement
  const seed=Math.floor(Math.random()*4294967296)
  const mapSeed=seed===previousSeed?(seed+1)>>>0:seed
  const terrain=generateTerrain({seed:mapSeed,halfSize:HALF_SIZE})
  const targets=createTargets(mapSeed,terrain)
  const field=generateElevation({terrain,footprints:targets})
  const floorAt=(x,z)=>sampleElevation(field,x,z).groundY
  for(const t of targets) t.baseY=floorAt(t.x,t.z)
  const {scene,scenery,sheep,dog,marker,shadow,buildTarget}=pasture(T,terrain,field)
  releases.push(()=>{
    const resources=new Set()
    scene.traverse(obj=>{
      if(obj.geometry) resources.add(obj.geometry)
      if(obj.material?.map) resources.add(obj.material.map)
      if(obj.material) resources.add(obj.material)
    })
    for(const resource of resources) resource.dispose()
  })
  canvas.dataset.mapSeed=String(mapSeed)
  const required=targets.filter(t=>t.requiredForClear!==false)
  const tracker=createRoundTracker(targets,scoreRound)
  let round=null
  const models=targets.map(buildTarget)
  const mill=models.find(m=>m.userData.rotor)
  // Reuse a bounded pool. Debris is visual only and never participates in damage.
  const chipShape=new T.BoxGeometry()
  const chips=Array.from({length:24},()=>{
    const mesh=new T.Mesh(chipShape,new T.MeshLambertMaterial())
    mesh.visible=false
    scene.add(mesh)
    return {mesh,v:new T.Vector3(),life:0}
  })
  let cursor=0
  function burst(model,origin=model.position,count=8){
    for(let k=0;k<count;k++){
      const chip=chips[cursor++%chips.length]
      const angle=k*Math.PI/4
      const colors=model.children[0].geometry.attributes.color
      chip.mesh.material.color.fromBufferAttribute(colors,(k*37)%colors.count)
      chip.mesh.position.copy(origin)
      chip.mesh.position.y=model.position.y+.8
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
  let earnedCoins=0, summary=null
  let noSpace=false, moveDog
  let effects=progression.snapshot(), power=effects.powerLevel
  const retry=document.createElement('button')
  retry.type='button'
  retry.hidden=true
  retry.textContent='重新尋找安全位置'
  retry.style.cssText='position:fixed;left:45%;top:45%;z-index:4;padding:12px'
  retry.onclick=()=>{
    if(!noSpace || lost || paused || shopping) return
    const safe=findRescue({actor:'dog',sheep:p,dog:q,targets})
    if(!safe){retry.textContent='無安全位置，請重試';return}
    q.set(safe.x,floorAt(safe.x,safe.z),safe.z)
    if(hp===0) hp=maxHp
    noSpace=false
    retry.hidden=true
    phase=advance(phase,'finish',required.filter(t=>t.hp>0).length)
    reset()
  }
  document.body.append(retry)
  releases.push(()=>retry.remove())
  const camera=new T.PerspectiveCamera(55,1,.1,100)
  const follow=createFollowCamera(T,camera,[...scenery,...models])
  releases.push(follow.dispose)
  function resize(){
    renderer.setPixelRatio(({low:Math.min(devicePixelRatio*.8,1),medium:Math.min(devicePixelRatio,1.5),high:Math.min(devicePixelRatio*1.25,2)})[session.settings.quality])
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
  let progress=getClearProgress({cleared:required.filter(t=>t.hp===0).length,total:required.length})
  let lastResult=null, lastEnabled=false
  releases.push(mountScoreHud(scoreRoot,canvas,{
    rounds:0,totalScore:0,cleared:progress.cleared,total:progress.total,progress:{...progress,enabled:false}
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
  let recovering=false
  function attachControls(){
    let detach=mountControls(controls,input,canvas)
    const stopGuard=guardPlay(canvas,active=>{
      recovering=active
      reset()
      if(active) detach()
      else {
        resize()
        detach=mountControls(controls,input,canvas)
      }
    },()=>{drag=null})
    return ()=>{
      stopGuard()
      detach()
      recovering=false
    }
  }
  let unmountControls=attachControls()
  releases.push(()=>unmountControls())
  const arrow=document.querySelector('#arrow')
  const p=sheep.position, q=dog.position
  p.set(0,floorAt(0,4),4)
  q.set(0,floorAt(0,-2),-2)
  dog.rotation.y=Math.PI
  let phase=advance('loading','ready'), yaw=0, drag=null, lastX=0
  let lastY=0, paused=false, walking=false, rescueAllowed=false
  const pitches={first:getDefaultPitch('first'),back:getDefaultPitch('back'),overhead:getDefaultPitch('overhead')}
  const cameraMode=()=>session.settings.mode==='first' && phase!=='explore'?'back':session.settings.mode
  canvas.onpointerdown=e=>{
    if(recovering || paused || shopping || lost || phase==='cleared') return
    if(drag!==null || e.button!==0) return
    drag=e.pointerId
    lastX=e.clientX
    lastY=e.clientY
    try { canvas.setPointerCapture(drag) } catch { drag=null }
  }
  canvas.onpointermove=e=>{
    if(e.pointerId!==drag) return
    const mode=cameraMode()
    const next=stepView({mode,yaw,pitch:pitches[mode],dx:e.clientX-lastX,dy:e.clientY-lastY,sensitivity:session.settings.sensitivity})
    yaw=next.yaw
    pitches[mode]=next.pitch
    lastX=e.clientX
    lastY=e.clientY
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(e.pointerId===drag) drag=null
  }
  let maxHp=progression.snapshot().maxDogHp
  let hp=maxHp, charge=0, launch
  let stamina={current:getMaxStamina(progression.staminaLevel),running:false}
  function staminaHud(denied=''){
    const level=progression.staminaLevel
    const cost=getRamCost(input.charging?input.charge:0)
    canvas.dispatchEvent(new CustomEvent('lamb:stamina',{detail:{
      ...stamina,max:getMaxStamina(level),canRun:canStartRun(stamina.current,level),
      cost,canRam:stamina.current>=cost,denied,phase
    }}))
  }
  let lastHud=''
  function updateHud(){
    const charging=phase==='explore' && !dash && input.charging
    const percent=charging ? Math.round(input.charge*100) : 0
    const key=[hp,maxHp,charging,percent,phase].join('/')
    if(lastHud===key) return
    lastHud=key
    canvas.dispatchEvent(new CustomEvent('lamb:dog',{detail:{hp,maxHp,charging,percent,phase}}))
  }
  let previous=0, dash=0, flight=0, wait=0
  function reset(){
    input.reset()
    updateHud()
    drag=null
    previous=0
  }
  addEventListener('blur',reset)
  addEventListener('pagehide',reset)
  function onVisibility(){
    if(document.visibilityState==='hidden') reset()
  }
  document.addEventListener('visibilitychange',onVisibility)

  let lost=false, shopping=false
  session.game={
    orientationChanged(){
      if(stopped) return
      unmountControls()
      reset()
      if(!session.portrait && !paused && !shopping && !lost && phase!=='cleared')
        unmountControls=attachControls()
    },
    pause(){
      if(stopped || shopping || paused || lost || phase==='cleared') return false
      rescueAllowed=phase==='explore' && !dash && !input.charging && !walking
      paused=true
      unmountControls()
      reset()
      return true
    },
    resume(){
      reset()
      paused=false
      if(!lost) unmountControls=attachControls()
    },
    apply(partial){
      if(partial.quality && !lost){resize();renderer.render(scene,camera)}
    },
    canRescue(){return paused && rescueAllowed && !lost && !stopped && !document.hidden},
    rescue(actor){
      if(!this.canRescue()) return false
      const safe=findRescue({actor,sheep:p,dog:q,targets})
      if(!safe) return false
      const subject=actor==='dog'?q:p
      subject.set(safe.x,floorAt(safe.x,safe.z),safe.z)
      if(subject===p) focus.copy(p)
      return true
    }
  }
  releases.push(()=>{session.game=null})
  const shopRoot=document.createElement('div')
  document.body.append(shopRoot)
  releases.push(()=>shopRoot.remove())
  canvas.tabIndex=-1
  const clearRoot=document.createElement('div')
  document.body.append(clearRoot)
  releases.push(()=>clearRoot.remove())
  const clear=mountClearHud(clearRoot,{
    shop:()=>shopActions.open(),
    refresh(){
      if(stopped || shopping || phase!=='cleared') return
      if(lost || document.hidden){
        clear.update({open:false})
        clear.update(summary)
        return
      }
      phase=advance(phase,'restart')
      loadMap(mapSeed)
    }
  })
  releases.push(clear.cleanup)
  function canCashOut(){
    return !recovering && progress.canFinish && !progress.complete && !stopped && !lost && !paused &&
      !shopping && !document.hidden && !session.portrait &&
      ((phase==='explore' && !dash && !input.charging) || (phase==='settle' && noSpace))
  }
  function publishProgress(force=false){
    const enabled=canCashOut()
    if(!force && enabled===lastEnabled) return
    lastEnabled=enabled
    canvas.dispatchEvent(new CustomEvent('lamb:clear-progress',{detail:{...progress,enabled}}))
  }
  function showSummary(){
    // The round was already credited at landing. Never settle it a second time.
    summary={...lastResult,...progress,earnedCoins,open:true}
    retry.hidden=true
    noSpace=false
    session.blocked(true)
    unmountControls()
    reset()
    publishProgress(true)
    clear.update(summary)
  }
  function requestFinish(){
    if(stopped) return
    if(!canCashOut()) return publishProgress(true)
    if(noSpace) phase=advance(phase,'finish',progress.total-progress.cleared)
    phase=advance(phase,'cashOut')
    showSummary()
  }
  canvas.addEventListener('lamb:request-finish',requestFinish)
  releases.push(()=>canvas.removeEventListener('lamb:request-finish',requestFinish))
  const shopActions={
    open(){
      if(paused || shopping || lost || stopped || document.hidden) return
      if(summary) clear.update({open:false})
      session.blocked(true)
      shopping=true
      unmountControls()
      reset()
      progression.clearNotice()
      shop.update(progression.view(true))
    },
    close(){
      if(!shopping) return
      shopping=false
      session.blocked(phase==='cleared')
      reset()
      if(!lost && phase!=='cleared') unmountControls=attachControls()
      shop.update(progression.view(false))
      if(phase==='cleared') clear.update(summary)
      else canvas.focus({preventScroll:true})
    },
    buy(key){
      if(!shopping || lost || stopped || document.hidden) return
      progression.buy(key)
      const nextMax=progression.snapshot().maxDogHp
      if(hp>0) hp+=nextMax-maxHp
      maxHp=nextMax
      updateHud()
      shop.update(progression.view(true))
    }
  }
  const shop=mountShop(shopRoot,progression.view(false),shopActions)
  releases.push(shop.cleanup)
  function onLost(event){
    event.preventDefault()
    if(lost || stopped) return
    lost=true
    publishProgress()
    cancelAnimationFrame(frameId)
    reset()
    unmountControls()
    status.textContent='畫面暫停 · 等待 WebGL 恢復'
  }
  function onRestored(){
    if(!lost || stopped) return
    if(!session.portrait && !paused && !shopping && phase!=='cleared') unmountControls=attachControls()
    lost=false
    resize()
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
  const bound=n=>Math.max(-HALF_SIZE,Math.min(HALF_SIZE,n))
  // Project a world-space anchor above the dog, independent of its tumble.
  const anchor=new T.Vector3()
  function updateDogAnchor(){
    camera.updateMatrixWorld()
    anchor.set(q.x,q.y+DOG_HEIGHT+.21,q.z).project(camera)
    const visible=Math.abs(anchor.x)<=1 && Math.abs(anchor.y)<=1 && Math.abs(anchor.z)<=1
    canvas.dispatchEvent(new CustomEvent('lamb:dogAnchor',{detail:{
      visible,x:visible?(anchor.x+1)*innerWidth/2:0,y:visible?(1-anchor.y)*innerHeight/2:0
    }}))
  }
  function land(){
    hp=applyDogHit(hp,{type:'land'},maxHp).hpAfter
    dog.userData.pivot.rotation.x=0
    phase=advance(phase,'landed')
    const result=round.finish()
    round=null
    if(result){
      earnedCoins+=progression.settle(result,effects.incomeLevel)
      shop.update(progression.view(false))
      lastResult={...result}
      progress=getClearProgress(result)
      publishProgress(true)
    }
    if(result) canvas.dispatchEvent(new CustomEvent('lamb:round',{detail:result}))
    wait=.8
  }
  function frame(now){
    if(stopped || lost) return
    if(recovering || session.portrait || paused || shopping || document.hidden){
      publishProgress()
      previous=0
      frameId=requestAnimationFrame(frame)
      return
    }
    const dt=previous?Math.max(0,Math.min(.05,(now-previous)/1000)):0
    previous=now
    const a=input.read(), c=Math.cos(yaw), s=Math.sin(yaw)
    if(phase!=='explore' || dash) input.cancelCharge()
    if(phase==='flight'||phase==='settle'){
      stamina=stepStamina({...stamina,level:progression.staminaLevel,dt,moving:false,phase})
    }
    if(phase==='explore'){
      const strength=Math.hypot(a.x,a.y)
      if(!dash && strength){
        direction.set(a.x*c+a.y*s,0,a.y*c-a.x*s).normalize()
        sheep.rotation.y=Math.atan2(-direction.x,-direction.z)
      }
      if(!dash && !strength && session.settings.mode==='first'){
        direction.set(-s,0,-c)
        sheep.rotation.y=yaw
      }
      if(a.toggleRun && !dash){
        if(stamina.running) stamina.running=false
        else if(canStartRun(stamina.current,progression.staminaLevel)) stamina.running=true
        else staminaHud('run')
      }
      if(a.ram && !dash){
        const payment=spendRam({current:stamina.current,level:progression.staminaLevel,charge:input.charge})
        if(!payment.ok) staminaHud('ram')
        else {
          stamina.current=payment.current
          if(!stamina.current) stamina.running=false
          effects=progression.snapshot()
          power=effects.powerLevel
          charge=input.charge
          dash=.36
        }
      }
      const moving=dash>0
      const oldX=p.x, oldZ=p.z
      const ground=getSurfaceEffects(sampleSurface(terrain,p.x,p.z))
      p.addScaledVector(direction,moving?effects.dashSpeed*Math.min(dt,dash):dt*strength*(stamina.running && !input.charging?10*ground.runMultiplier:6*ground.walkMultiplier))
      p.x=bound(p.x)
      p.z=bound(p.z)
      // Slide along solid props without allowing sheep damage.
      const intendedZ=p.z
      p.z=oldZ
      if(targets.some(t=>occupied(t,p,SHEEP_RADIUS))) p.x=oldX
      p.z=intendedZ
      if(targets.some(t=>occupied(t,p,SHEEP_RADIUS))) p.z=oldZ
      walking=p.x!==oldX || p.z!==oldZ
      stamina=stepStamina({...stamina,level:progression.staminaLevel,dt,
        moving:p.x!==oldX || p.z!==oldZ,phase:moving?'dash':input.charging?'charge':'explore'})
      dash=Math.max(0,dash-dt)
      // A second ram may begin less than one frame away from the stopped dog.
      const dx=p.x-oldX, dz=p.z-oldZ
      const along=Math.max(0,Math.min(1,((q.x-oldX)*dx+(q.z-oldZ)*dz)/(dx*dx+dz*dz||1)))
      const gap=Math.hypot(q.x-oldX-dx*along,q.z-oldZ-dz*along)
      if(moving && gap<RAM_REACH && (q.x-oldX)*direction.x+(q.z-oldZ)*direction.z>=0){
        if((q.x-p.x)*direction.x+(q.z-p.z)*direction.z<0) p.set(oldX,0,oldZ)
        phase=advance(phase,'hit')
        launch=getLaunch(charge)
        launch.distance*=effects.distanceMultiplier
        hp=applyDogHit(hp,{type:'ram',charge},maxHp).hpAfter
        round=tracker.begin()
        moveDog=createFlightMotion(targets,direction,launch,round.recordDistance,terrain,floorAt)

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
        hp=applyDogHit(hp,{type:'impact',kind:targets[hit.id].kind},maxHp).hpAfter
        showImpact(hit,q)
        canvas.dispatchEvent(new CustomEvent('lamb:impact',{bubbles:true,detail:{...hit,requiredForClear:targets[hit.id].requiredForClear,powerLevel:power}}))
      }
      dog.userData.pivot.rotation.x=flight*Math.PI*2/launch.duration
      if(grounded) dog.userData.pivot.rotation.x=0
      if(grounded && moveDog.stopped) land()
    } else if(phase==='settle' && !noSpace && (wait-=dt)<=0){

      const remaining=required.filter(t=>t.hp>0).length
      const nextPhase=advance(phase,'finish',remaining)
      if(nextPhase==='cleared'){
        phase=nextPhase
        showSummary()
      } else {
        const spawn=hp===0 ? findSpawn(p,targets) : safeLanding(q,targets)
        if(spawn){
          if(hp===0) hp=maxHp
          q.set(spawn.x,floorAt(spawn.x,spawn.z),spawn.z)
          dog.userData.pivot.rotation.x=0
          phase=nextPhase
        } else {
          noSpace=true
          retry.hidden=false
        }
      }
    }
    publishProgress()
    const exploring=phase==='explore'
    p.y=floorAt(p.x,p.z)
    const underDog=sampleElevation(field,q.x,q.z)
    if(phase!=='flight') q.y=underDog.groundY
    updateHud()
    staminaHud()
    shadow.position.set(q.x,(underDog.waterY??underDog.groundY)+.025,q.z)
    if(mill?.visible) mill.userData.rotor.rotation.z=(mill.userData.rotor.rotation.z-dt*Math.PI/6)%(2*Math.PI)
    marker.visible=false // Floating HP replaces the overhead cone. Keep directional HUD.
    marker.position.set(q.x,q.y+2.2+.12*Math.sin(now*.005),q.z)
    focus.lerp(exploring?p:q,1-Math.exp(-9*dt))
    const mode=cameraMode()
    const first=mode==='first'
    sheep.visible=!first
    follow.update(focus,exploring?p:q,getViewPose({mode,yaw,pitch:pitches[mode]}),dt,first,mode,floorAt)
    updateDogAnchor()
    arrow.textContent=exploring?'➤':''
    arrow.style.transform='rotate('+(Math.atan2(q.z-p.z,q.x-p.x)+yaw)+'rad)'
    status.textContent=phase==='cleared'?(progress.complete?'必清物件已清空！':'已達通關條件！'):noSpace?'找不到安全位置':exploring?'狗狗 '+p.distanceTo(q).toFixed(1)+' m · '+(dash?'衝刺中':'靠近後衝撞'):
      phase==='flight'?(flight>=launch.duration?'落地滑行中':'命中！狗狗飛行中'):'落地！準備下一次'
    updateShake(dt)
    for(const chip of chips){
      if(!chip.mesh.visible) continue
      chip.life-=dt
      chip.v.y-=15*dt
      chip.mesh.position.addScaledVector(chip.v,dt)
      chip.mesh.rotation.x+=dt*9
      chip.mesh.rotation.y+=dt*6
      chip.mesh.visible=chip.life>0 && chip.mesh.position.y>floorAt(chip.mesh.position.x,chip.mesh.position.z)
    }
    renderer.render(scene,camera)
    frameId=requestAnimationFrame(frame)
  }
  frameId=requestAnimationFrame(frame)
}

