// src/ui/dogHud.mjs
const mounted = new WeakMap()
const WIDTH = 96, HEIGHT = 26, GAP = 4
const HINT_HALF = 175, HINT_BOTTOM = 58 // 頂部中央方向提示的保留區
// 固定在角落的面板；血條遇到時往下讓開，避免蓋住分數或被按鈕擋住。
const CORNER_PANELS = '.cl004-status,.cl004-finish,.cl005-entry,.cl008-gear'
const CORNER_REACH = 180 // 面板最低處以下不必量測

const CSS = `
.cl003,.cl003 *{box-sizing:border-box;pointer-events:none;-webkit-user-select:none;user-select:none}
.cl003{position:fixed;inset:0;z-index:2;font:600 13px/18px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#fff;font-variant-numeric:tabular-nums}
.cl003 [hidden]{display:none!important}
.cl003 .cl003-safe{position:absolute;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}
.cl003 .cl003-anchor{position:absolute;left:0;top:0;width:${WIDTH}px;height:${HEIGHT}px}
.cl003 .cl003-hp{height:100%;padding:2px 6px 3px;background:#20193de6;border:1px solid #ffffff55;border-radius:8px;text-align:center;font-size:10px;line-height:11px;--hp:#4ade80}
.cl003 .cl003-hp[data-level=mid]{--hp:#facc15}
.cl003 .cl003-hp[data-level=low]{--hp:#f87171}
.cl003 .cl003-hptrack{position:relative;height:5px;margin-top:2px;overflow:hidden;background:#ffffff33;border-radius:3px}
.cl003 .cl003-hptrack::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent 30%,#20193d 30%,#20193d calc(30% + 1px),transparent calc(30% + 1px),transparent 60%,#20193d 60%,#20193d calc(60% + 1px),transparent calc(60% + 1px))}
.cl003 .cl003-hpfill{height:100%;background:var(--hp)}
.cl003 .cl003-charge{position:absolute;bottom:calc(20px + env(safe-area-inset-bottom,0px));left:calc(164px + env(safe-area-inset-left,0px));right:calc(140px + env(safe-area-inset-right,0px));max-width:220px;margin:0 auto;padding:5px 11px 7px;background:#20193de6;border:1px solid #ffda6399;border-radius:12px}
.cl003 .cl003-row{display:flex;justify-content:space-between;gap:8px;white-space:nowrap}
.cl003 .cl003-percent,.cl003 .cl003-full .cl003-label{color:#ffda63}
.cl003 .cl003-track{height:7px;margin-top:3px;overflow:hidden;background:#ffffff33;border-radius:4px}
.cl003 .cl003-fill{height:100%;background:#ffda63}
.cl003 .cl003-full{border-color:#ffda63}
@media(orientation:portrait){
  .cl003 .cl003-charge{left:8px;right:8px;bottom:calc(188px + env(safe-area-inset-bottom,0px))}
}
@media (hover:hover) and (pointer:fine) and (not (any-pointer:coarse)){
  .cl003 .cl003-hp{padding:1px 6px 2px;font-size:13px;line-height:13px}
  .cl003 .cl003-hptrack{height:6px}
  .cl003 .cl003-charge{left:calc(164px + env(safe-area-inset-left,0px));right:calc(190px + env(safe-area-inset-right,0px));bottom:calc(20px + env(safe-area-inset-bottom,0px))}
}
@media (hover:hover) and (pointer:fine) and (not (any-pointer:coarse)) and (min-width:900px) and (min-height:600px) and (orientation:landscape){
  .cl003 .cl003-charge{max-width:320px;padding:9px 16px 11px;font-size:17px;line-height:24px}
  .cl003 .cl003-track{height:12px;margin-top:5px}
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

  function progress(track, label) {
    track.setAttribute('role', 'progressbar')
    track.setAttribute('aria-label', label)
    track.setAttribute('aria-valuemin', '0')
  }

  style.textContent = CSS
  layer.className = 'cl003'
  const safe = element(layer, 'cl003-safe')
  const anchor = element(layer, 'cl003-anchor')
  const health = element(anchor, 'cl003-hp')
  const hpText = element(health, 'cl003-hptext')
  const hpTrack = element(health, 'cl003-hptrack')
  const hpFill = element(hpTrack, 'cl003-hpfill')
  const charge = element(layer, 'cl003-charge')
  const row = element(charge, 'cl003-row')
  const label = element(row, 'cl003-label', '蓄力')
  const percentText = element(row, 'cl003-percent')
  const track = element(charge, 'cl003-track')
  const fill = element(track, 'cl003-fill')
  progress(hpTrack, '狗狗生命')
  progress(track, '蓄力')
  track.setAttribute('aria-valuemax', '100')

  let hp = null // 收到第一筆生命值前不顯示血條
  let full = false
  let point = {visible: false}
  let placed = ''
  let insets = {top: 0, right: 0, left: 0}

  function setHealth(next, max) {
    const ratio = next / max
    hpText.textContent = `${next}/${max}`
    hpFill.style.width = `${ratio * 100}%`
    health.dataset.level = ratio > 0.6 ? 'full' : ratio > 0.3 ? 'mid' : 'low'
    hpTrack.setAttribute('aria-valuemax', String(max))
    hpTrack.setAttribute('aria-valuenow', String(next))
  }

  function pulse(node) {
    if (reducedMotion.matches || !node.animate) return
    const animation = node.animate(
      [{transform: 'scale(1)'}, {transform: 'scale(1.12)'}, {transform: 'scale(1)'}],
      {duration: 180}
    )
    animations.add(animation)
    animation.onfinish = animation.oncancel = () => animations.delete(animation)
  }

  function readInsets() {
    const css = view.getComputedStyle(safe)
    insets = {top: parseFloat(css.paddingTop) || 0, right: parseFloat(css.paddingRight) || 0, left: parseFloat(css.paddingLeft) || 0}
  }

  // 直接定位，不加過渡，避免落後於狗狗。
  function place() {
    anchor.hidden = !point.visible || hp === null
    if (anchor.hidden) return
    const width = view.innerWidth
    const minX = insets.left + GAP
    const maxX = width - insets.right - WIDTH - GAP
    let x = Math.max(minX, Math.min(maxX, point.x - WIDTH / 2))
    let y = point.y - HEIGHT - GAP
    let minY = insets.top + GAP
    const underHint = x + WIDTH > width / 2 - HINT_HALF && x < width / 2 + HINT_HALF
    if (underHint && y < insets.top + HINT_BOTTOM) {
      minY = insets.top + HINT_BOTTOM
      // 往下避開提示會蓋到狗頭時，改放在狗頭旁邊。
      if (minY - y > 12) x = Math.max(minX, Math.min(maxX, point.x - 34 - WIDTH))
    }
    y = Math.max(minY, y)
    if (y < insets.top + CORNER_REACH) y = belowPanels(x, y)
    const next = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`
    if (next !== placed) anchor.style.transform = placed = next
  }

  function belowPanels(x, y) {
    const boxes = [...doc.querySelectorAll(CORNER_PANELS)]
      .map(node => node.getBoundingClientRect())
      .filter(box => box.width && x < box.right + GAP && x + WIDTH > box.left - GAP)
      .sort((a, b) => a.top - b.top)
    for (const box of boxes) {
      if (y < box.bottom + GAP && y + HEIGHT > box.top - GAP) y = box.bottom + GAP
    }
    return y
  }

  function onAnchor(event) {
    const d = event.detail
    point = d?.visible === true && Number.isFinite(d.x) && Number.isFinite(d.y)
      ? {visible: true, x: d.x, y: d.y} : {visible: false}
    place()
  }

  function onDog(event) {
    const detail = event.detail ?? {}
    if (Number.isFinite(detail.hp) && Number.isFinite(detail.maxHp) && detail.maxHp > 0) {
      const next = Math.max(0, Math.min(detail.maxHp, detail.hp))
      setHealth(next, detail.maxHp)
      const lost = hp !== null && next < hp
      const first = hp === null
      hp = next
      if (first) place()
      if (lost) pulse(health)
    }
    const charging = detail.charging === true
    const percent = charging && Number.isFinite(detail.percent)
      ? Math.max(0, Math.min(100, detail.percent)) : 0
    const nowFull = percent === 100
    charge.hidden = !charging
    charge.classList.toggle('cl003-full', nowFull)
    label.textContent = nowFull ? '蓄力完成' : '蓄力'
    percentText.textContent = `${percent}%`
    fill.style.width = `${percent}%`
    track.setAttribute('aria-valuenow', String(percent))
    if (nowFull && !full) pulse(charge)
    full = nowFull
  }

  charge.hidden = anchor.hidden = true
  root.style.pointerEvents = 'none'
  root.append(style, layer)
  readInsets()
  function onResize() {
    readInsets()
    place()
  }
  view.addEventListener('resize', onResize)
  canvas.addEventListener('lamb:dog', onDog)
  canvas.addEventListener('lamb:dogAnchor', onAnchor)

  let active = true
  function cleanup() {
    if (!active) return
    active = false
    view.removeEventListener('resize', onResize)
    canvas.removeEventListener('lamb:dog', onDog)
    canvas.removeEventListener('lamb:dogAnchor', onAnchor)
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
