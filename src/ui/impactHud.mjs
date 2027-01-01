// src/ui/impactHud.mjs
const LIFETIME = 1500
const LIMIT = 2

const CSS = `
.cl002,.cl002 *{box-sizing:border-box;pointer-events:none;-webkit-user-select:none;user-select:none}
.cl002{position:fixed;z-index:2;top:calc(62px + env(safe-area-inset-top,0px));right:calc(12px + env(safe-area-inset-right,0px));width:min(240px,calc(100vw - 24px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px)));display:flex;flex-direction:column;gap:8px;font:600 13px/18px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#fff}
.cl002 .cl002-card{padding:7px 12px;background:#20193de6;border:1px solid #ffda6399;border-radius:12px}
.cl002 .cl002-row{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-variant-numeric:tabular-nums}
.cl002 .cl002-row>*{white-space:nowrap}
.cl002 .cl002-title{display:flex;align-items:center;gap:5px;min-width:0}
.cl002 .cl002-name{min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:15px}
.cl002 .cl002-optional{flex:none;padding:0 4px;border:1px solid #ffffff66;border-radius:5px;color:#cfc8e6;font-size:10px;line-height:12px}
.cl002 .cl002-gold{color:#ffda63}
.cl002 .cl002-track{height:6px;margin:4px 0;overflow:hidden;background:#ffffff33;border-radius:3px}
.cl002 .cl002-fill{height:100%;background:#ffda63}
@media(orientation:landscape) and (max-height:400px){
  .cl002{top:calc(52px + env(safe-area-inset-top,0px));gap:4px;line-height:15px}
  .cl002 .cl002-card{padding:3px 10px}
  .cl002 .cl002-track{margin:2px 0;height:4px}
}
@media(orientation:landscape) and (max-height:350px){
  .cl002{top:calc(54px + env(safe-area-inset-top,0px));width:210px;line-height:14px;font-size:12px}
  .cl002 .cl002-card{padding:1px 9px}
  .cl002 .cl002-track{margin:1px 0}
  .cl002 .cl002-name{font-size:13px}
}
@media (hover:hover) and (pointer:fine) and (not (any-pointer:coarse)) and (min-width:900px) and (min-height:600px) and (orientation:landscape){
  .cl002{top:calc(92px + env(safe-area-inset-top,0px));width:280px;font-size:15px;line-height:20px}
  .cl002 .cl002-name{font-size:17px}
}
@media (hover:hover) and (pointer:fine) and (not (any-pointer:coarse)) and (orientation:portrait){
  .cl002{top:calc(114px + env(safe-area-inset-top,0px))}
}
`

export function mountImpactHud(root, canvas) {
  const doc = root.ownerDocument
  const view = doc.defaultView
  const previousPointerEvents = root.style.pointerEvents
  const reducedMotion = view.matchMedia('(prefers-reduced-motion: reduce)')
  const style = doc.createElement('style')
  const layer = doc.createElement('div')
  const cards = new Map()
  let mounted = true

  style.textContent = CSS
  layer.className = 'cl002'
  layer.setAttribute('role', 'status')
  layer.setAttribute('aria-live', 'polite')
  root.style.pointerEvents = 'none'
  root.append(style, layer)

  function element(className, text = '') {
    const node = doc.createElement('div')
    node.className = className
    node.textContent = text
    return node
  }

  function row(left, right) {
    const node = element('cl002-row')
    node.append(left, right)
    return node
  }

  function remove(card) {
    const entry = cards.get(card)
    if (!entry) return
    view.clearTimeout(entry.timer)
    entry.animation?.cancel()
    cards.delete(card)
    card.remove()
  }

  function onImpact(event) {
    const {name, damage, hpAfter, maxHp, destroyedNow, requiredForClear} = event.detail ?? {}
    if (![damage, hpAfter, maxHp].every(Number.isFinite) || maxHp <= 0) return

    while (cards.size >= LIMIT) remove(cards.keys().next().value)

    const hp = Math.max(0, Math.min(maxHp, hpAfter))
    const result = destroyedNow ? '已摧毀' : ''

    const track = element('cl002-track')
    const fill = element('cl002-fill')
    fill.style.width = `${hp / maxHp * 100}%`
    track.append(fill)

    const title = element('cl002-title')
    title.append(element('cl002-name', String(name ?? '')))
    // 只有明確 false 才是選配；缺欄位視為舊版資料。
    if (requiredForClear === false) title.append(element('cl002-optional', '選配'))

    const card = element('cl002-card')
    card.append(
      row(title, element('cl002-gold', `傷害 ${damage}`)),
      track,
      row(element('', `耐久 ${hp}/${maxHp}`), element('cl002-gold', result))
    )
    layer.append(card)

    const animation = reducedMotion.matches ? null : card.animate?.([
      {opacity: 0, transform: 'translateX(12px)', offset: 0},
      {opacity: 1, transform: 'none', offset: 0.1},
      {opacity: 1, transform: 'none', offset: 0.85},
      {opacity: 0, transform: 'none', offset: 1}
    ], {duration: LIFETIME, fill: 'forwards'})
    cards.set(card, {animation, timer: view.setTimeout(() => remove(card), LIFETIME)})
  }

  canvas.addEventListener('lamb:impact', onImpact)

  return function cleanup() {
    if (!mounted) return
    mounted = false
    canvas.removeEventListener('lamb:impact', onImpact)
    for (const card of [...cards.keys()]) remove(card)
    layer.remove()
    style.remove()
    root.style.pointerEvents = previousPointerEvents
  }
}
