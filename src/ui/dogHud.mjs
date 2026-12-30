const mounted = new WeakMap()

const CSS = `
.cl003,.cl003 *{box-sizing:border-box;pointer-events:none;-webkit-user-select:none;user-select:none}
.cl003{position:fixed;inset:0;z-index:2;font:600 13px/18px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#fff;font-variant-numeric:tabular-nums}
.cl003 .cl003-panel{position:absolute;left:0;right:0;margin:0 auto;padding:5px 11px 7px;background:#20193de6;border:1px solid #ffda6399;border-radius:12px}
.cl003 .cl003-hp{top:calc(64px + env(safe-area-inset-top,0px));width:200px}
.cl003 .cl003-charge{bottom:calc(20px + env(safe-area-inset-bottom,0px));left:calc(164px + env(safe-area-inset-left,0px));right:calc(140px + env(safe-area-inset-right,0px));max-width:220px}
.cl003 [hidden]{display:none}
.cl003 .cl003-row{display:flex;justify-content:space-between;gap:8px;white-space:nowrap}
.cl003 .cl003-value,.cl003 .cl003-full .cl003-label{color:#ffda63}
.cl003 .cl003-track{height:7px;margin-top:3px;overflow:hidden;background:#ffffff33;border-radius:4px}
.cl003 .cl003-fill{height:100%;background:#ffda63}
.cl003 .cl003-hp .cl003-fill{transition:width .2s ease-out}
.cl003 .cl003-full{border-color:#ffda63}
@media(max-width:859px){
  .cl003 .cl003-hp{right:auto;margin:0;left:calc(10px + env(safe-area-inset-left,0px));width:160px}
}
@media(orientation:portrait){
  .cl003 .cl003-charge{left:8px;right:8px;bottom:calc(158px + env(safe-area-inset-bottom,0px))}
}
@media(prefers-reduced-motion:reduce){
  .cl003 .cl003-hp .cl003-fill{transition:none}
}
`

export function mountDogHud(root, canvas) {
  mounted.get(root)?.()
  const doc = root.ownerDocument
  const view = doc.defaultView
  const previousPointerEvents = root.style.pointerEvents
  const reducedMotion = view.matchMedia('(prefers-reduced-motion: reduce)')
  const style = doc.createElement('style')
  const layer = doc.createElement('div')
  const animations = new Set()

  function element(parent, className, text = '') {
    const node = doc.createElement('div')
    node.className = className
    node.textContent = text
    parent.append(node)
    return node
  }

  function meter(className, title) {
    const panel = element(layer, `cl003-panel ${className}`)
    const row = element(panel, 'cl003-row')
    const label = element(row, 'cl003-label', title)
    const value = element(row, 'cl003-value')
    const track = element(panel, 'cl003-track')
    const fill = element(track, 'cl003-fill')
    track.setAttribute('role', 'progressbar')
    track.setAttribute('aria-label', title)
    track.setAttribute('aria-valuemin', '0')
    function set(current, max, text) {
      value.textContent = text
      fill.style.width = `${current / max * 100}%`
      track.setAttribute('aria-valuemax', String(max))
      track.setAttribute('aria-valuenow', String(current))
    }
    return {panel, label, set}
  }

  style.textContent = CSS
  layer.className = 'cl003'
  const health = meter('cl003-hp', '狗狗生命')
  const charge = meter('cl003-charge', '蓄力')
  let hp = 100
  let full = false
  health.set(hp, 100, '100/100')
  charge.panel.hidden = true
  root.style.pointerEvents = 'none'
  root.append(style, layer)

  function pulse(node) {
    if (reducedMotion.matches || !node.animate) return
    const animation = node.animate(
      [{transform:'scale(1)'}, {transform:'scale(1.06)'}, {transform:'scale(1)'}],
      {duration:180}
    )
    animations.add(animation)
    animation.onfinish = animation.oncancel = () => animations.delete(animation)
  }

  function onDog(event) {
    const detail = event.detail ?? {}
    if (Number.isFinite(detail.hp) && Number.isFinite(detail.maxHp) && detail.maxHp > 0) {
      const next = Math.max(0, Math.min(detail.maxHp, detail.hp))
      health.set(next, detail.maxHp, `${next}/${detail.maxHp}`)
      if (next < hp) pulse(health.panel)
      hp = next
    }
    const charging = detail.charging === true
    const percent = charging && Number.isFinite(detail.percent)
      ? Math.max(0, Math.min(100, detail.percent)) : 0
    const nowFull = percent === 100
    charge.panel.hidden = !charging
    charge.panel.classList.toggle('cl003-full', nowFull)
    charge.label.textContent = nowFull ? '蓄力完成' : '蓄力'
    charge.set(percent, 100, `${percent}%`)
    if (nowFull && !full) pulse(charge.panel)
    full = nowFull
  }

  canvas.addEventListener('lamb:dog', onDog)
  let active = true
  function cleanup() {
    if (!active) return
    active = false
    canvas.removeEventListener('lamb:dog', onDog)
    for (const animation of animations) animation.cancel()
    animations.clear()
    layer.remove()
    style.remove()
    root.style.pointerEvents = previousPointerEvents
    mounted.delete(root)
  }
  mounted.set(root, cleanup)
  return cleanup
}
