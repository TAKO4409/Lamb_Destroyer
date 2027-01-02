// src/ui/controls.mjs
const RING = 2 * Math.PI * 29
const DENIED_MS = 900
const mounted = new WeakMap() // 同一容器只保留一組控制

const CSS = `
.cl001,.cl001 *{box-sizing:border-box;pointer-events:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
.cl001{position:fixed;inset:0;z-index:1;font-family:-apple-system,BlinkMacSystemFont,system-ui,sans-serif;font-variant-numeric:tabular-nums}
.cl001 [hidden]{display:none!important}
.cl001 .cl001-stick,.cl001 .cl001-ram{position:absolute;bottom:calc(20px + env(safe-area-inset-bottom,0px));border:2px solid #ffffff66;border-radius:50%;pointer-events:auto;touch-action:none}
.cl001 .cl001-stick{left:calc(24px + env(safe-area-inset-left,0px));width:128px;height:128px;background:#10182788}
.cl001 .cl001-knob{position:absolute;left:50%;top:50%;width:56px;height:56px;margin:-28px 0 0 -28px;border-radius:50%;background:#ffffffaa}
.cl001 .cl001-ram{right:calc(32px + env(safe-area-inset-right,0px));width:96px;height:96px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#7c3aedcc;color:#fff;font-weight:700;font-size:20px;line-height:24px}
.cl001 .cl001-cost{font-size:11px;line-height:14px}
.cl001 .cl001-stick.cl001-active{border-color:#fff;background:#101827cc}
.cl001 .cl001-ram.cl001-short{background:#4b4560d9;border-style:dashed}
.cl001 .cl001-ram.cl001-active{border-color:#fff;background:#a855f7;transform:scale(.92)}
.cl001 .cl001-ram.cl001-short.cl001-active{background:#6b6482}
.cl001 .cl001-ram.cl001-denied{border-color:#ff6b6b;background:#8f2338}
.cl001 .cl001-run{position:absolute;right:calc(74px + env(safe-area-inset-right,0px));bottom:calc(116px + env(safe-area-inset-bottom,0px));width:64px;height:64px;margin:0;padding:0;border:0;border-radius:50%;background:#20193de6;color:#fff;font:700 13px/15px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:auto;touch-action:none;--ring:#4ade80}
.cl001 .cl001-run[aria-pressed=true]{background:#6d28d9f2;box-shadow:0 0 0 3px #fff}
.cl001 .cl001-run[data-level=mid]{--ring:#facc15}
.cl001 .cl001-run[data-level=low]{--ring:#f87171}
.cl001 .cl001-run[data-level=empty]{--ring:#9ca3af;color:#cbd5e1}
.cl001 .cl001-run.cl001-denied{background:#8f2338}
.cl001 .cl001-run:active{filter:brightness(1.25)}
.cl001 .cl001-run svg{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg)}
.cl001 .cl001-run circle{fill:none;stroke-width:5}
.cl001 .cl001-bg{stroke:#ffffff2b}
.cl001 .cl001-arc{stroke:var(--ring)}
.cl001 .cl001-icon{width:28px;height:28px;object-fit:contain}
.cl001 .cl001-value{font-size:10px;line-height:12px}
.cl001 .cl001-live{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media(prefers-reduced-motion:reduce){.cl001 .cl001-ram.cl001-active{transform:none}}
.cl001 .cl001-keys{display:none}
@media (hover:hover) and (pointer:fine) and (not (any-pointer:coarse)){
  .cl001 .cl001-stick{display:none}
  .cl001 .cl001-run{left:calc(24px + env(safe-area-inset-left,0px));right:auto;bottom:calc(20px + env(safe-area-inset-bottom,0px));width:112px;height:112px;font-size:18px;line-height:20px;pointer-events:none}
  .cl001 .cl001-icon{width:42px;height:42px}
  .cl001 .cl001-value{font-size:15px;line-height:18px}
  .cl001 .cl001-ram{right:calc(24px + env(safe-area-inset-right,0px));width:150px;height:76px;border-radius:18px;font-size:22px;line-height:28px;pointer-events:none}
  .cl001 .cl001-cost{font-size:15px;line-height:20px}
  .cl001 .cl001-keys{position:absolute;left:calc(24px + env(safe-area-inset-left,0px));bottom:calc(160px + env(safe-area-inset-bottom,0px));width:230px;display:grid;grid-template-columns:auto 1fr;align-items:center;gap:5px 10px;padding:9px 12px;background:#20193de6;border:1px solid #ffda6399;border-radius:12px;color:#fff;font-size:13px;font-weight:600;line-height:18px}
  .cl001 .cl001-keys kbd{padding:0 6px;border:1px solid #ffffff66;border-radius:6px;color:#ffda63;font:inherit;text-align:center;white-space:nowrap}
}
`

export function mountControls(root, input, canvas) {
  mounted.get(root)?.()
  const doc = root.ownerDocument
  const view = doc.defaultView
  const previousPointerEvents = root.style.pointerEvents
  const layer = doc.createElement('div')
  layer.className = 'cl001'
  layer.innerHTML = `<style>${CSS}</style>
<div class="cl001-stick" role="group" aria-label="移動搖桿"><div class="cl001-knob"></div></div>
<button type="button" class="cl001-run" tabindex="-1" aria-pressed="false" aria-label="切換走路或跑步" data-level="full">
<svg viewBox="0 0 64 64" aria-hidden="true"><circle class="cl001-bg" cx="32" cy="32" r="29"/><circle class="cl001-arc" cx="32" cy="32" r="29"/></svg>
<img class="cl001-icon" alt="" draggable="false" hidden><img class="cl001-icon" alt="" draggable="false" hidden>
<span class="cl001-mode">走路</span><span class="cl001-value"></span></button>
<div class="cl001-ram" role="button" aria-label="衝撞"><span class="cl001-ramtext">衝撞</span><span class="cl001-cost"></span></div>
<div class="cl001-keys" role="note" aria-label="鍵盤與滑鼠操作"><kbd>WASD</kbd><span>移動</span><kbd>Shift</kbd><span>切換走路／跑步</span><kbd>空白鍵</kbd><span>按住蓄力，放開衝撞</span><kbd>滑鼠拖曳</kbd><span>轉動視角</span></div>
<div class="cl001-live" role="status"></div>`
  root.style.pointerEvents = 'none'
  root.appendChild(layer)

  const find = selector => layer.querySelector(selector)
  const stick = find('.cl001-stick')
  const knob = find('.cl001-knob')
  const ram = find('.cl001-ram')
  const ramText = find('.cl001-ramtext')
  const cost = find('.cl001-cost')
  const run = find('.cl001-run')
  const arc = find('.cl001-arc')
  const mode = find('.cl001-mode')
  const value = find('.cl001-value')
  const live = find('.cl001-live')
  const icons = [...layer.querySelectorAll('.cl001-icon')] // [走路, 跑步]
  const bindings = []
  const loaded = [false, false]
  const denied = {run: null, ram: null} // 各自的提示計時器
  let stamina = null
  let stickId = null
  let ramId = null
  let stickType = ''
  let ramType = ''
  let stickTouch = null // 對應的 Touch.identifier，用來偵測遺失的放開事件
  let ramTouch = null
  let lastRunPointer = -Infinity
  let active = true

  arc.style.strokeDasharray = String(RING)

  function listen(target, type, handler, options) {
    if (!target) return
    target.addEventListener(type, handler, options)
    bindings.push([target, type, handler, options])
  }

  // 只在值改變時寫入 DOM。
  function text(node, next) {
    if (node.textContent !== next) node.textContent = next
  }
  function attr(node, name, next) {
    if (node.getAttribute(name) !== next) node.setAttribute(name, next)
  }

  function render() {
    const running = stamina?.running === true
    const index = running ? 1 : 0
    icons.forEach((icon, i) => { icon.hidden = !(i === index && loaded[i]) })
    mode.hidden = loaded[index] && !denied.run
    text(mode, denied.run ? '體力' : running ? '跑步' : '走路')
    attr(run, 'aria-pressed', String(running))
    run.classList.toggle('cl001-denied', denied.run !== null)
    ram.classList.toggle('cl001-denied', denied.ram !== null)
    text(ramText, '衝撞')
    if (!stamina) return

    const {current, max, canRun, canRam} = stamina
    const ratio = Math.max(0, Math.min(1, current / max))
    const level = current <= 0 ? 'empty' : ratio <= 0.2 ? 'low' : ratio <= 0.5 ? 'mid' : 'full'
    const shown = String(Math.floor(current))
    attr(run, 'data-level', level)
    const offset = (RING * (1 - ratio)).toFixed(1)
    if (arc.dataset.offset !== offset) arc.style.strokeDashoffset = arc.dataset.offset = offset
    text(value, denied.run ? '不足' : level === 'empty' ? '耗盡' : level === 'low' ? `低 ${shown}` : shown)
    attr(run, 'aria-label',
      `目前${running ? '跑步' : '走路'}，體力 ${shown}/${max}${!running && !canRun ? '，尚不能開跑' : ''}`)
    // 僅改外觀，不停用按鍵，蓄力中的放開事件照常送出。
    ram.classList.toggle('cl001-short', !canRam)
    text(cost, denied.ram ? '體力不足' : `${canRam ? '耗' : '不足 需'} ${stamina.cost}`)
  }

  function deny(kind) {
    view.clearTimeout(denied[kind])
    denied[kind] = view.setTimeout(() => {
      denied[kind] = null
      text(live, '')
      render()
    }, DENIED_MS)
    text(live, kind === 'run' ? '體力不足，無法開跑' : '體力不足，無法衝撞')
  }

  icons.forEach((icon, i) => {
    listen(icon, 'load', () => { loaded[i] = true; render() })
    listen(icon, 'error', () => { loaded[i] = false; render() })
    icon.src = i ? './assets/ui/run.webp' : './assets/ui/walk.webp'
  })

  listen(canvas, 'lamb:stamina', e => {
    const d = e.detail
    if (!d || !Number.isFinite(d.current) || !(d.max > 0)) return
    stamina = d
    if (d.denied === 'run' || d.denied === 'ram') deny(d.denied)
    render()
  })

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
    stickTouch = null
    stick.classList.remove('cl001-active')
    knob.style.transform = ''
    input.move(0, 0)
  }

  function releaseRam(fire = false) {
    if (ramId !== null) input.release(fire)
    ramId = null
    ramTouch = null
    ram.classList.remove('cl001-active')
  }

  function end(e) {
    if (e.pointerId === stickId) releaseStick()
    if (e.pointerId === ramId) releaseRam(e.type === 'pointerup')
  }

  function releaseAll() {
    releaseStick()
    releaseRam()
  }

  listen(stick, 'pointerdown', e => {
    if (stickId !== null || !claim(e, stick)) return
    stickId = e.pointerId
    stickType = e.pointerType
    update(e)
  })
  listen(view, 'pointermove', e => {
    if (e.pointerId === stickId) update(e)
  })
  listen(ram, 'pointerdown', e => {
    if (ramId !== null || !claim(e, ram)) return
    ramId = e.pointerId
    ramType = e.pointerType
    input.hold()
  })

  // 按下即切換；preventDefault 讓按鈕不取得焦點，WASD 與空白鍵不受影響。
  listen(run, 'pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    lastRunPointer = view.performance.now()
    input.toggleRun()
  })
  // 只處理沒有指標事件的啟動（輔助技術），避免重複切換。
  listen(run, 'click', e => {
    if (e.detail === 0 && view.performance.now() - lastRunPointer > 700) input.toggleRun()
    run.blur()
  })
  listen(run, 'mousedown', e => e.preventDefault())

  // 主要指標代表畫面上沒有其他手指：仍佔用中的觸控必定是遺失了放開事件。
  listen(view, 'pointerdown', e => {
    if (e.pointerType !== 'touch' || !e.isPrimary) return
    if (stickType === 'touch') releaseStick()
    if (ramType === 'touch') releaseRam()
  }, true)

  // 只阻止「從控制區開始」的觸控所帶出的瀏覽器縮放與平移；指標事件照常送出。
  const block = e => { if (e.cancelable) e.preventDefault() }
  const ACTIVE = {passive: false}
  for (const element of [stick, ram, run]) {
    listen(element, 'touchstart', e => {
      block(e)
      const id = e.changedTouches[0]?.identifier ?? null
      if (element === stick && stickId !== null) stickTouch ??= id
      if (element === ram && ramId !== null) ramTouch ??= id
    }, ACTIVE)
    listen(element, 'touchmove', block, ACTIVE)
    listen(element, 'touchend', block, ACTIVE)
  }
  // 捏合的另一指落在畫面或 HUD 時，仍由這裡擋下；沒有手指按著控制時不干涉。
  listen(doc, 'touchmove', e => {
    if ([...e.touches].some(touch => layer.contains(touch.target))) block(e)
  }, ACTIVE)
  for (const type of ['gesturestart', 'gesturechange']) { // Safari 專有
    listen(doc, type, e => {
      if (stickId !== null || ramId !== null || layer.contains(e.target)) block(e)
    }, ACTIVE)
  }

  // 手指已離開畫面、指標事件卻沒到：稍後安全釋放（不發射衝撞）。
  function reconcile(e) {
    const live = new Set([...e.touches].map(touch => touch.identifier))
    const lostStick = stickTouch !== null && !live.has(stickTouch) ? stickId : null
    const lostRam = ramTouch !== null && !live.has(ramTouch) ? ramId : null
    if (lostStick === null && lostRam === null) return
    // 延後一拍，讓正常的 pointerup 先完成發射。
    view.setTimeout(() => {
      if (!active) return
      if (lostStick !== null && stickId === lostStick) releaseStick()
      if (lostRam !== null && ramId === lostRam) releaseRam()
    }, 0)
  }
  for (const type of ['touchstart', 'touchend', 'touchcancel']) {
    listen(view, type, reconcile, {capture: true, passive: true})
  }

  for (const element of [stick, ram]) listen(element, 'lostpointercapture', end)
  for (const element of [stick, ram, run]) listen(element, 'contextmenu', e => e.preventDefault())
  listen(view, 'pointerup', end)
  listen(view, 'pointercancel', end)
  listen(view, 'blur', releaseAll)
  listen(view, 'orientationchange', releaseAll)
  listen(view, 'pagehide', releaseAll)
  listen(doc, 'visibilitychange', () => {
    if (doc.visibilityState === 'hidden') releaseAll()
  })

  function cleanup() {
    if (!active) return
    active = false
    for (const [target, type, handler, options] of bindings) target.removeEventListener(type, handler, options)
    view.clearTimeout(denied.run)
    view.clearTimeout(denied.ram)
    releaseAll()
    layer.remove()
    root.style.pointerEvents = previousPointerEvents
    mounted.delete(root)
  }

  mounted.set(root, cleanup)
  return cleanup
}
