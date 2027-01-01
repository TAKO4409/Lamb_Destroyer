// src/ui/clearHud.mjs
const mounted = new WeakMap()
const STATS = [
  ['totalScore', '本圖分數'],
  ['earnedCoins', '累計獲幣'],
  ['rounds', '有效衝撞回合'],
  ['cleared', '必清物件']
]

// z-index 15：蓋住遊戲 HUD，但低於商店遮罩（20）。
const CSS = `
.cl007,.cl007 *{box-sizing:border-box;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none}
.cl007{position:fixed;inset:0;z-index:15;display:flex;padding:calc(8px + env(safe-area-inset-top,0px)) calc(10px + env(safe-area-inset-right,0px)) calc(8px + env(safe-area-inset-bottom,0px)) calc(10px + env(safe-area-inset-left,0px));overflow:auto;overscroll-behavior:contain;background:#0b0818d9;pointer-events:auto;touch-action:pan-y;font:600 13px/18px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#fff;font-variant-numeric:tabular-nums}
.cl007[hidden]{display:none}
.cl007 .cl007-dialog{width:100%;max-width:480px;margin:auto;padding:14px 16px;background:#20193d;border:2px solid #ffda63;border-radius:18px;text-align:center}
.cl007 .cl007-title{margin:0 0 10px;color:#ffda63;font-size:24px;line-height:30px}
.cl007 .cl007-stats{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0}
.cl007 .cl007-stat{min-width:0;padding:7px 8px;background:#2d2252;border:1px solid #ffffff26;border-radius:12px}
.cl007 dt{color:#cfc8e6}
.cl007 dd{margin:0;color:#ffda63;font-size:20px;line-height:26px;overflow-wrap:anywhere}
.cl007 .cl007-note{margin:8px 0 0;color:#cfc8e6;font-size:12px;line-height:17px}
.cl007 .cl007-actions{display:flex;gap:10px;margin-top:12px}
.cl007 button{flex:1;min-height:48px;margin:0;border:1px solid #ffffff55;border-radius:12px;background:#38255b;color:#fff;font:700 16px/20px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
.cl007 button.cl007-refresh{border-color:#ffda63;background:#ffda63;color:#20193d}
.cl007 button:active:not([aria-disabled=true]){filter:brightness(1.2);transform:scale(.97)}
.cl007 button[aria-disabled=true]{opacity:.55;cursor:default}
.cl007 button:focus-visible{outline:3px solid #fff;outline-offset:2px}
@media(prefers-reduced-motion:reduce){.cl007 button:active:not([aria-disabled=true]){transform:none}}
`

export function mountClearHud(root, actions) {
  mounted.get(root)?.()
  const doc = root.ownerDocument
  const view = doc.defaultView
  const previousPointerEvents = root.style.pointerEvents
  const reducedMotion = view.matchMedia('(prefers-reduced-motion: reduce)')
  const bindings = []
  let animation = null
  let isOpen = false
  let pending = false // 刷新只送一次，直到整合端關閉畫面
  let active = true

  function element(parent, tag, className = '', text = '') {
    const node = doc.createElement(tag)
    node.className = className
    node.textContent = text
    parent.append(node)
    return node
  }

  function listen(target, type, handler, capture = false) {
    target.addEventListener(type, handler, capture)
    bindings.push([target, type, handler, capture])
  }

  const style = element(root, 'style')
  style.textContent = CSS
  const layer = element(root, 'div', 'cl007')
  layer.hidden = true
  const dialog = element(layer, 'div', 'cl007-dialog')
  dialog.setAttribute('role', 'dialog')
  dialog.setAttribute('aria-modal', 'true')
  dialog.setAttribute('aria-label', '牧場清空')
  element(dialog, 'h2', 'cl007-title', '牧場清空！')
  const list = element(dialog, 'dl', 'cl007-stats')
  const values = new Map(STATS.map(([key, label]) => {
    const stat = element(list, 'div', 'cl007-stat')
    element(stat, 'dt', '', label)
    return [key, element(stat, 'dd')]
  }))
  const note = element(dialog, 'p', 'cl007-note', '樹、灌木、作物群為選配，可以保留。')
  note.id = 'cl007-note'
  dialog.setAttribute('aria-describedby', note.id)
  const row = element(dialog, 'div', 'cl007-actions')
  const shop = element(row, 'button', 'cl007-shop', '前往商店')
  const refresh = element(row, 'button', 'cl007-refresh', '刷新牧場')
  shop.type = refresh.type = 'button'
  let lastFocus = shop

  function lock(value) {
    pending = value
    shop.setAttribute('aria-disabled', String(value))
    refresh.setAttribute('aria-disabled', String(value))
  }

  // 商店等更高層的視窗蓋在上面時，不攔按鍵、不搶焦點。
  function covered() {
    const rect = shop.getBoundingClientRect()
    const top = doc.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
    return top !== null && !layer.contains(top)
  }

  listen(shop, 'click', () => {
    if (isOpen && !pending) actions.shop()
  })
  listen(refresh, 'click', () => {
    if (!isOpen || pending) return
    lock(true)
    try {
      actions.refresh()
    } catch (error) {
      lock(false)
      throw error
    }
  })
  listen(layer, 'contextmenu', e => e.preventDefault())
  listen(doc, 'focusin', e => {
    if (!isOpen) return
    if (layer.contains(e.target)) lastFocus = e.target
    else if (!covered()) lastFocus.focus({preventScroll: true})
  })
  listen(doc, 'keydown', e => {
    if (!isOpen || covered()) return
    e.stopPropagation()
    if (e.key === 'Tab') {
      e.preventDefault()
      const next = doc.activeElement === shop ? refresh : shop
      next.focus()
    } else if (e.repeat && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
    }
  }, true)

  function update(next) {
    if (!active || !next) return
    const wasOpen = isOpen
    isOpen = next.open === true
    layer.hidden = !isOpen
    if (!isOpen) {
      animation?.cancel()
      lock(false)
      lastFocus = shop
      return
    }
    for (const [key, node] of values) {
      node.textContent = key === 'cleared' ? `${next.cleared} / ${next.total}` : String(next[key])
    }
    if (wasOpen) return
    if (!reducedMotion.matches && dialog.animate) {
      animation = dialog.animate(
        [{opacity: 0, transform: 'translateY(14px)'}, {opacity: 1, transform: 'none'}],
        {duration: 220, easing: 'ease-out'}
      )
    }
    if (!covered()) shop.focus({preventScroll: true})
  }

  function cleanup() {
    if (!active) return
    active = false
    isOpen = false
    for (const [target, type, handler, capture] of bindings) target.removeEventListener(type, handler, capture)
    animation?.cancel()
    layer.remove()
    style.remove()
    root.style.pointerEvents = previousPointerEvents
    mounted.delete(root)
  }

  lock(false)
  root.style.pointerEvents = 'none'
  mounted.set(root, cleanup)
  return {update, cleanup}
}
