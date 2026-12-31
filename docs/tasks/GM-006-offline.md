# GM-006｜DS-005 反彈與地面滑行回歸審查

基準 9781d3ba52eb049d02dbe0a0225973ac41f658c9（dev/physics-01）。離線版已附全部 11 份原始碼。

## 1. 目標檔名

play.html、src/core/state.mjs、src/logic/damageSystem.mjs、src/logic/destruction.mjs、src/logic/dogFlight.mjs、src/logic/dogPhysics.mjs、src/logic/roundTracker.mjs、src/logic/scoreSystem.mjs、src/logic/spawn.mjs、src/main.mjs、tests/dogPhysics.test.mjs

## 2. 輸入與輸出規格

請核對 stepSlide 的零秒、跨停止點與浮點邊界，牆角雙軸反彈，滑行途中碰撞時間和瞬時傷害，連續碰撞上限、背景恢復、停下後安全定位與 HP 歸零重生。核對滑行破壞仍計件、只計空中水平距離、停止後只結算一次、模組快取。按阻斷、重大、一般列出重現條件、函式、證據與修正建議。標示實測或推測，最後判定是否適合手機試玩部署。

## 3. 明確禁止事項

只讀，不改檔、不推送、不部署。不要把整合端 Node 結果當作自己實測。無須審查貨幣或通關刷新。缺檔時說明缺少項目。

## 4. 驗收範例

1. 無障礙滿蓄力水平速度 10 m/s，落地後 6 m/s，0.3 秒滑 0.9 m。從 x=21.8 朝正 x 滑，撞牆後停在 x≈21.748。30、60、120 FPS 結果一致。
2. 初始朝向輕撞再滿蓄力，預期 +140、+290，累計 430、清空 2/12。滑行不增加飛行分。整合端已通過 7 項 Node 測試，實機未測。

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
  const {start} = await import('./src/main.mjs?v=ds005')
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

## src/core/state.mjs

```
const transitions = {
  loading: { ready: 'explore', fail: 'error' },
  explore: { hit: 'flight' },
  flight: { landed: 'settle' },
  settle: { practiceNext: 'explore' },
  cleared: { restart: 'explore' },
  error: { retry: 'loading' }
}

export function advance(state, event, remaining) {
  if (state === 'settle' && event === 'finish') {
    if (!Number.isSafeInteger(remaining) || remaining < 0) {
      throw new RangeError('Missing or invalid destructible count')
    }
    return remaining === 0 ? 'cleared' : 'explore'
  }
  const next = transitions[state]
  return next && Object.hasOwn(next, event) ? next[event] : state
}

```

## src/logic/damageSystem.mjs

```
/** 單次碰撞，回傳剩餘耐久、實扣值與本次摧毀事件。 */
export function resolveDamage(params) {
  const {hp, minLevel, powerLevel, speed} = params ?? {}
  if (!Number.isSafeInteger(hp) || hp < 0 ||
      !Number.isSafeInteger(minLevel) || minLevel <= 0 ||
      !Number.isSafeInteger(powerLevel) || powerLevel <= 0 ||
      !Number.isFinite(speed) || speed < 0) {
    throw new RangeError('Invalid input to resolveDamage')
  }
  if (hp === 0) return {hpAfter:0, damage:0, destroyedNow:false}
  const baseDamage = Math.floor(speed * 2 * powerLevel)
  const floorHp = powerLevel >= minLevel ? 0 : 1
  const hpAfter = Math.max(floorHp, hp - baseDamage)
  return {hpAfter, damage:hp-hpAfter, destroyedNow:hpAfter===0}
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

## src/logic/dogFlight.mjs

```
/** DS-003. Units: metres, seconds and HP. */
export function getLaunch(charge) {
  if (!Number.isFinite(charge)) throw new RangeError('Invalid charge')
  const c = Math.min(1, Math.max(0, charge))
  return {
    distance: 4 + 10 * c,
    duration: 0.6 + 0.8 * c,
    peak: 0.45 + 0.8 * c,
    ramCost: 5 + Math.round(10 * c)
  }
}

export function sampleFlight(launch, elapsed) {
  if (!launch || typeof launch !== 'object' ||
      ![launch.distance, launch.duration, launch.peak, launch.ramCost].every(v=>Number.isFinite(v) && v>0) ||
      !Number.isInteger(launch.ramCost) || !Number.isFinite(elapsed)) {
    throw new RangeError('Invalid trajectory')
  }
  const u = Math.min(1, Math.max(0, elapsed / launch.duration))
  return {distance: launch.distance * u, height: launch.peak * (4 * u * (1-u))}
}

const IMPACT_COST = Object.freeze({crate:2, barrel:3, fence:5, rock:10, car:15, house:20})

export function applyDogHit(hp, event) {
  if (!Number.isInteger(hp) || hp < 0 || hp > 100 || !event || typeof event !== 'object') {
    throw new RangeError('Invalid HP or event')
  }
  let cost
  if (event.type === 'ram') {
    cost = getLaunch(event.charge).ramCost
  } else if (event.type === 'impact') {
    if (typeof event.kind !== 'string' || !Object.hasOwn(IMPACT_COST,event.kind)) {
      throw new RangeError('Unknown impact kind')
    }
    cost = IMPACT_COST[event.kind]
  } else if (event.type === 'land') {
    cost = 0
  } else throw new RangeError('Unknown event')
  const hpAfter = Math.max(0,hp-cost)
  return {hpAfter, hpLost:hp-hpAfter, depleted:hpAfter===0}
}

```

## src/logic/dogPhysics.mjs

```
// DS-005. Horizontal velocity in m/s, deceleration in m/s².
export const PHYSICS = Object.freeze({
  wallRestitution: 0.6,
  objectRestitution: 0.5,
  tangentRetention: 0.9,
  landingRetention: 0.6,
  groundDeceleration: 20,
})

function assertFiniteComponent(value, name) {
  if (!Number.isFinite(value)) throw new RangeError(name+' must be finite')
}

function assertUnitCoefficient(value, name) {
  if (!Number.isFinite(value) || value < 0 || value > 1)
    throw new RangeError(name+' must be in [0, 1]')
}

function assertVelocity(velocity, name) {
  if (!velocity || typeof velocity !== 'object') throw new RangeError(name)
  assertFiniteComponent(velocity.x, name+'.x')
  assertFiniteComponent(velocity.z, name+'.z')
}

function assertResultFinite(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) throw new RangeError('non-finite result')
}

const VALID_AXES = new Set(['x','z'])

export function reflectVelocity(velocity, axes, restitution, tangentRetention) {
  assertVelocity(velocity,'velocity')
  assertUnitCoefficient(restitution,'restitution')
  assertUnitCoefficient(tangentRetention,'tangentRetention')
  if (!Array.isArray(axes) || axes.length === 0 || axes.length > 2) throw new RangeError('axes')
  const seen = new Set()
  for (const axis of axes) {
    if (!VALID_AXES.has(axis) || seen.has(axis)) throw new RangeError('invalid or duplicate axis')
    seen.add(axis)
  }
  const x = seen.has('x') ? -velocity.x * restitution : velocity.x * tangentRetention
  const z = seen.has('z') ? -velocity.z * restitution : velocity.z * tangentRetention
  assertResultFinite(x,z)
  return {x,z}
}

export function beginSlide(velocity, retention) {
  assertVelocity(velocity,'velocity')
  assertUnitCoefficient(retention,'retention')
  const x = velocity.x * retention
  const z = velocity.z * retention
  assertResultFinite(x,z)
  return {x,z}
}

export function stepSlide(velocity, dt, deceleration) {
  assertVelocity(velocity,'velocity')
  if (!Number.isFinite(dt) || dt < 0) throw new RangeError('dt')
  if (!Number.isFinite(deceleration) || deceleration <= 0) throw new RangeError('deceleration')
  const speed = Math.hypot(velocity.x,velocity.z)
  assertFiniteComponent(speed,'speed')
  if (speed === 0 || dt === 0) {
    return {dx:0,dz:0,vx:velocity.x,vz:velocity.z,elapsed:0,stopped:speed===0}
  }
  const dirX = velocity.x / speed
  const dirZ = velocity.z / speed
  const stopTime = speed / deceleration
  const elapsed = Math.min(dt,stopTime)
  const remainingSpeed = dt >= stopTime ? 0 : Math.max(0,speed-deceleration*elapsed)
  const distance = (speed+remainingSpeed)*0.5*elapsed
  const dx = dirX*distance, dz = dirZ*distance
  const vx = dirX*remainingSpeed, vz = dirZ*remainingSpeed
  assertResultFinite(dx,dz)
  assertResultFinite(vx,vz)
  const stopped = remainingSpeed <= 0
  return {dx,dz,vx:stopped?0:vx,vz:stopped?0:vz,elapsed,stopped}
}

```

## src/logic/roundTracker.mjs

```
// One tracker per map. A round starts only after an actual ram.
export function createRoundTracker(targets, scoreRound) {
  const kinds = new Map(targets.map(t => [t.id, t.kind]))
  const cleared = new Set(targets.filter(t => t.hp === 0).map(t => t.id))
  let active = null
  let totalScore = 0
  let rounds = 0
  return {
    begin() {
      if (active) throw new Error('Flight already in progress')
      const current = {distance:0, destroyed:new Map()}
      active = current
      return {
        recordDistance(metres) {
          if (active !== current) return
          if (!Number.isFinite(metres) || metres < 0) throw new RangeError('Invalid distance')
          current.distance += metres
        },
        recordHit({id,destroyedNow}) {
          if (active !== current || destroyedNow !== true || cleared.has(id) || !kinds.has(id)) return
          current.destroyed.set(id, {id,kind:kinds.get(id)})
        },
        finish() {
          if (active !== current) return null
          const result = scoreRound({distance:current.distance, destroyed:[...current.destroyed.values()]})
          if (!Number.isSafeInteger(result?.score) || result.score < 0) throw new RangeError('Invalid score')
          active = null
          for (const id of current.destroyed.keys()) cleared.add(id)
          totalScore += result.score
          rounds++
          return {...result, rounds,totalScore,cleared:cleared.size,total:kinds.size}
        }
      }
    }
  }
}

```

## src/logic/scoreSystem.mjs

```
const OBJECT_POINTS = Object.freeze({
  crate: 100, barrel: 150, fence: 250, rock: 500, car: 1000, house: 3000
})

function getMultiplier(count) {
  if (count <= 2) return 1
  if (count <= 4) return 1.5
  if (count <= 7) return 2
  return 3
}

/** Score a single flight, including reflected horizontal travel. */
export function scoreRound(params) {
  const { distance, destroyed } = params ?? {}
  if (!Number.isFinite(distance) || distance < 0) {
    throw new RangeError('distance must be a non-negative finite number')
  }
  if (!Array.isArray(destroyed)) throw new RangeError('destroyed must be an array')

  const seen = new Map()
  for (const item of destroyed) {
    if (!item || typeof item !== 'object' || !Number.isSafeInteger(item.id) ||
        item.id < 0 || typeof item.kind !== 'string' || !Object.hasOwn(OBJECT_POINTS, item.kind)) {
      throw new RangeError('invalid destroyed object entry')
    }
    if (seen.has(item.id)) {
      if (seen.get(item.id) !== item.kind) throw new RangeError('conflicting kind for id ' + item.id)
      continue
    }
    seen.set(item.id, item.kind)
  }
  const distancePoints = distance * 10
  let destructionPoints = 0
  for (const kind of seen.values()) destructionPoints += OBJECT_POINTS[kind]

  const count = seen.size
  const multiplier = getMultiplier(count)
  const score = Math.round((distancePoints + destructionPoints) * multiplier)
  if (!Number.isSafeInteger(score)) throw new RangeError('final score is not a safe integer')
  return {distancePoints, destructionPoints, count, multiplier, score}
}

```

## src/logic/spawn.mjs

```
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
  function burst(model){
    for(let k=0;k<8;k++){
      const chip=chips[cursor++%chips.length]
      const angle=k*Math.PI/4
      chip.mesh.material=model.children[k%model.children.length].material
      chip.mesh.position.copy(model.position)
      chip.mesh.position.y=.8
      chip.mesh.scale.set(.17,.12,.3)
      chip.mesh.visible=true
      chip.v.set(3*Math.cos(angle),2+k%3,3*Math.sin(angle))
      chip.life=.68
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
        const model=models[hit.id]
        if(hit.destroyedNow) burst(model)

        model.visible=!hit.destroyedNow
        model.rotation.z=hit.hpAfter<hit.maxHp ? .07 : 0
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

## tests/dogPhysics.test.mjs

```
import test from 'node:test'
import assert from 'node:assert/strict'
import {beginSlide,reflectVelocity,stepSlide} from '../src/logic/dogPhysics.mjs'
import {createFlightMotion,createTargets} from '../src/logic/destruction.mjs'
import {getLaunch} from '../src/logic/dogFlight.mjs'
import {scoreRound} from '../src/logic/scoreSystem.mjs'
import {createRoundTracker} from '../src/logic/roundTracker.mjs'
const close=(a,b)=>assert(Math.abs(a-b)<1e-8,[a,b].join(' vs '))
test('DS-005 contact, pause and stopping',()=>{
  const v=Object.freeze({x:10,z:4})
  assert.deepEqual(reflectVelocity(v,['x'],.6,.9),{x:-6,z:3.6})
  assert.deepEqual(reflectVelocity(v,['x','z'],.6,.9),{x:-6,z:-2.4})
  assert.throws(()=>reflectVelocity(v,['x','x'],.6,.9),RangeError)
  const s=beginSlide({x:10,z:0},.6)
  close(stepSlide(s,0,20).vx,6)
  close(stepSlide(s,.1,20).dx,.5)
  close(stepSlide(s,.5,20).dx,.9)
  assert(stepSlide(s,.5,20).stopped)
})
function coast(p,targets,fps,direction={x:1,z:0}){
  const move=createFlightMotion(targets,direction,getLaunch(1),()=>assert.fail('ground score'))
  const hits=[]
  for(let i=0;i<fps && !move.stopped;i++) hits.push(...move(p,0,1/fps,1,1,true))
  assert(move.stopped)
  return hits
}
for(const fps of [30,60,120]){
  test('slide and rebound '+fps,()=>{
    const p={x:0,y:0,z:0}
    coast(p,[],fps)
    close(p.x,.9)
    p.x=21.8
    coast(p,[],fps)
    close(p.x,21.748)
    p.x=p.z=21.9
    coast(p,[],fps,{x:Math.SQRT1_2,z:Math.SQRT1_2})
    close(p.x,p.z)
    assert(p.x<21.9)
    const rock=createTargets()[3]
    p.x=-9.2
    p.z=-5
    assert.equal(coast(p,[rock],fps).length,1)
    assert(p.x < -9)
    assert.equal(rock.hp,40)
  })
  test('two rounds '+fps,()=>{
    const targets=createTargets(), tracker=createRoundTracker(targets,scoreRound)
    const p={x:0,y:0,z:-2}
    for(const charge of [0,1]){
      const round=tracker.begin(), launch=getLaunch(charge)
      const move=createFlightMotion(targets,{x:0,z:-1},launch,round.recordDistance)
      for(let i=0;i<Math.round(fps*launch.duration);i++) move(p,0,1/fps,1).forEach(round.recordHit)
      for(let i=0;i<fps && !move.stopped;i++) move(p,0,1/fps,1,1,true).forEach(round.recordHit)
      assert(move.stopped)
      const result=round.finish()
      assert.equal(result.totalScore,charge?430:140)
      assert.equal(result.cleared,charge+1)
      assert.equal(round.finish(),null)
    }
  })
}

```

GM-006 END 11/11
