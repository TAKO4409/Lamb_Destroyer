# GM-001 · 牧場試跑整合驗收

直接使用下方完整原始碼，無須連線讀取其他檔案。基準 0af77e677292ac3304165d653993d3620acda249。若無法讀取請列出缺檔。

1. **目標檔名**　只讀 play.html、src/main.mjs、src/scene.mjs、src/ui/controls.mjs、src/input/controller.mjs、src/utils/inputMath.mjs、src/core/state.mjs 和 .github/workflows/deploy-pages.yml。index.html 是舊對照頁。
2. **輸入／輸出規格**　檢查 Pages 子路徑、模組 MIME、Three.js r160 雙 CDN、WebGL、iPhone Safari 和 Android Chrome 橫向安全區、雙指與鏡頭、背景恢復、命中追蹤和再生成。回報阻斷／重大／一般，附檔案位置、證據、重現步驟、預期及修正建議，最後列出部署前必測項。
3. **明確禁止事項**　不修改、不推送、不部署。區分靜態推測、已實測、未測。開發分支尚未上線。破壞、升級和通關不在本輪。
4. **驗收範例**　844×390 首個 CDN 失敗、備援成功時僅一個畫布，左指推上、右指按衝撞後放開，仍維持搖桿，命中後追蹤、落地再生成。667×375 觸控取消或切換背景後無卡鍵，卸載再掛載一次只觸發一次衝撞。


請先核對 8 個檔案區塊和文末標記。未執行的項目列為未測，離線可完成靜態審查。

## 1. play.html

Git blob `908cf8c2c09f7cc23a7a35c39e014da3d96547e2`

```html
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
  const {start} = await import('./src/main.mjs')
  await load('https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js')
    .catch(()=>load('https://unpkg.com/three@0.160.0/build/three.min.js'))
  start(window.THREE,status)
} catch(e) {
  status.textContent = '載入失敗 · ' + (e?.message || '請檢查網路再重新整理')
}
</script></html>
```

## 2. src/main.mjs

Git blob `5a832b2bf753aada366ef9c194602118e7c436fd`

```js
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
```

## 3. src/scene.mjs

Git blob `36e8729183375e8be232589c136bb5df791be7f2`

```js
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
  return {scene,sheep,dog,marker,shadow}
}
```

## 4. src/ui/controls.mjs

Git blob `e20a71c6cb22c046de8cc1ff27439c548f9ffa1b`

```js
const CSS = `
.cl001,.cl001 *{box-sizing:border-box;pointer-events:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
.cl001{position:fixed;inset:0;z-index:1}
.cl001 .cl001-stick,.cl001 .cl001-ram{position:absolute;bottom:calc(20px + env(safe-area-inset-bottom,0px));border:2px solid #ffffff66;border-radius:50%;pointer-events:auto;touch-action:none}
.cl001 .cl001-stick{left:calc(24px + env(safe-area-inset-left,0px));width:128px;height:128px;background:#10182788}
.cl001 .cl001-knob{position:absolute;left:50%;top:50%;width:56px;height:56px;margin:-28px 0 0 -28px;border-radius:50%;background:#ffffffaa}
.cl001 .cl001-ram{right:calc(32px + env(safe-area-inset-right,0px));width:96px;height:96px;display:flex;align-items:center;justify-content:center;background:#7c3aedcc;color:#fff;font:700 20px -apple-system,BlinkMacSystemFont,sans-serif}
.cl001 .cl001-stick.cl001-active{border-color:#fff;background:#101827cc}
.cl001 .cl001-ram.cl001-active{border-color:#fff;background:#a855f7;transform:scale(.92)}
`

export function mountControls(root, input) {
  const doc = root.ownerDocument
  const view = doc.defaultView
  const previousPointerEvents = root.style.pointerEvents
  const layer = doc.createElement('div')
  layer.className = 'cl001'
  layer.innerHTML = `<style>${CSS}</style>
<div class="cl001-stick" role="group" aria-label="移動搖桿"><div class="cl001-knob"></div></div>
<div class="cl001-ram" role="button" aria-label="衝撞">衝撞</div>`
  root.style.pointerEvents = 'none'
  root.appendChild(layer)

  const stick = layer.querySelector('.cl001-stick')
  const knob = layer.querySelector('.cl001-knob')
  const ram = layer.querySelector('.cl001-ram')
  const bindings = []
  let stickId = null
  let ramId = null
  let mounted = true

  function listen(target, type, handler) {
    target.addEventListener(type, handler)
    bindings.push([target, type, handler])
  }

  function claim(e, element) {
    if (e.pointerType === 'mouse' && e.button !== 0) return false
    e.preventDefault()
    try { element.setPointerCapture(e.pointerId) } catch {}
    element.classList.add('cl001-active')
    return true
  }

  function update(e) {
    const rect = stick.getBoundingClientRect()
    const radius = rect.width / 2
    if (!radius) return
    const x = (e.clientX - rect.left - radius) / radius
    const y = (e.clientY - rect.top - rect.height / 2) / radius
    // 等比例限制半徑，避免手指滑出圓盤後方向偏移。
    const divisor = Math.max(1, Math.hypot(x, y))
    input.move(x / divisor, y / divisor)
    const travel = (radius - knob.offsetWidth / 2) / divisor
    knob.style.transform = `translate(${x * travel}px,${y * travel}px)`
  }

  function releaseStick() {
    if (stickId === null) return
    stickId = null
    stick.classList.remove('cl001-active')
    knob.style.transform = ''
    input.move(0, 0)
  }

  function releaseRam() {
    ramId = null
    ram.classList.remove('cl001-active')
  }

  function end(e) {
    if (e.pointerId === stickId) releaseStick()
    if (e.pointerId === ramId) releaseRam()
  }

  function releaseAll() {
    releaseStick()
    releaseRam()
  }

  listen(stick, 'pointerdown', e => {
    if (stickId !== null || !claim(e, stick)) return
    stickId = e.pointerId
    update(e)
  })
  listen(view, 'pointermove', e => {
    if (e.pointerId === stickId) update(e)
  })
  listen(ram, 'pointerdown', e => {
    if (ramId !== null || !claim(e, ram)) return
    ramId = e.pointerId
    input.ram()
  })

  for (const element of [stick, ram]) {
    listen(element, 'lostpointercapture', end)
    listen(element, 'contextmenu', e => e.preventDefault())
  }
  listen(view, 'pointerup', end)
  listen(view, 'pointercancel', end)
  listen(view, 'blur', releaseAll)
  listen(view, 'pagehide', releaseAll)
  listen(doc, 'visibilitychange', () => {
    if (doc.visibilityState === 'hidden') releaseAll()
  })

  return function cleanup() {
    if (!mounted) return
    mounted = false
    for (const [target, type, handler] of bindings) target.removeEventListener(type, handler)
    releaseAll()
    layer.remove()
    root.style.pointerEvents = previousPointerEvents
  }
}
```

## 5. src/input/controller.mjs

Git blob `a3160c691fc6308ea952c90f4647a2bb6b0468a8`

```js
// Screen axes: right +x, down +y. Camera pointer belongs to the scene.
export function createController(normalizeMovement, target = window) {
  const keys = new Set()
  let stick = [0, 0]
  let pending = false
  function reset() {
    keys.clear()
    stick = [0, 0]
    pending = false
  }
  function press(e) {
    if (e.ctrlKey || e.altKey || e.metaKey || e.target?.closest?.('input,textarea,button,[contenteditable]')) return
    if (e.code === 'Space') {
      e.preventDefault()
      if (!e.repeat) pending = true
    }
    keys.add(e.code)
  }
  const release = e => keys.delete(e.code)
  const bindings = [[target,'keydown',press], [target,'keyup',release],
    [target,'blur',reset], [target.document,'visibilitychange',reset]]
  for (const [obj,type,fn] of bindings) obj.addEventListener(type,fn)
  return {
    move(x,y) { stick = [x,y] },
    ram() { pending = true },
    reset,
    read() {
      const x = keys.has('KeyD') - keys.has('KeyA')
      const y = keys.has('KeyS') - keys.has('KeyW')
      const vector = x || y ? normalizeMovement(x,y,0) : normalizeMovement(...stick,0.12)
      const ram = pending
      pending = false
      return { ...vector, ram, sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') }
    },
    dispose() {
      reset()
      for (const [obj,type,fn] of bindings) obj.removeEventListener(type,fn)
    }
  }
}
```

## 6. src/utils/inputMath.mjs

Git blob `bab5a09f5bc17e81c1b9e39792ce298231fc01c9`

```js
/**
 * 對二維移動輸入套用徑向死區，並將長度限制在 [0, 1]。
 * @param {number} x 有限數字
 * @param {number} y 有限數字
 * @param {number} [deadZone=0] 介於 0（含）與 1（不含）
 * @returns {{x: number, y: number}}
 */
export function normalizeMovement(x, y, deadZone = 0) {
  if (!Number.isFinite(x) || !Number.isFinite(y) ||
      !Number.isFinite(deadZone) || deadZone < 0 || deadZone >= 1) {
    return { x: 0, y: 0 };
  }

  const r = Math.hypot(x, y);
  if (r <= deadZone) return { x: 0, y: 0 };

  // 超大有限座標的斜邊可能溢位，先等比例縮小再取方向。
  if (!Number.isFinite(r)) {
    const max = Math.max(Math.abs(x), Math.abs(y));
    return normalizeMovement(x / max, y / max);
  }

  const length = (Math.min(r, 1) - deadZone) / (1 - deadZone);
  const scale = length / r;
  return { x: x * scale, y: y * scale };
}
```

## 7. src/core/state.mjs

Git blob `d9c78c1e151b32c6c5e1c4b3a3529bc9571dd140`

```js
const transitions = {
  loading: { ready: 'explore', fail: 'error' },
  explore: { hit: 'flight' },
  flight: { landed: 'settle' },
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

## 8. .github/workflows/deploy-pages.yml

Git blob `e032cb6510a2175ae7fccb0f7bdabc4cfa1bc6be`

```yaml
name: Deploy 3D test to GitHub Pages
on:
  push:
    branches: ["main"]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: "pages"
  cancel-in-progress: true
jobs:
  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4
      - name: Configure Pages
        uses: actions/configure-pages@v5
      - name: Upload site
        uses: actions/upload-pages-artifact@v3
        with:
          path: "."
      - name: Deploy
        id: deployment
        uses: actions/deploy-pages@v4
```

**GM-001 END 8/8**
