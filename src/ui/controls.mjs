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

  function releaseRam(fire=false) {
    if(ramId!==null) input.release(fire)
    ramId = null
    ram.classList.remove('cl001-active')
  }

  function end(e) {
    if (e.pointerId === stickId) releaseStick()
    if (e.pointerId === ramId) releaseRam(e.type==='pointerup')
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
    input.hold()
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
