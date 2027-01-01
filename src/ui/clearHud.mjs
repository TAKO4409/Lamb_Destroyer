// src/ui/clearHud.mjs
const mounted = new WeakMap()
const COUNT_MS = 1100
const PARTY_MS = 2000
const COLORS = ['#ffda63', '#a66bff', '#ff8fb3', '#6fe0a0', '#ffffff']
// 刷新後由下一個掛載的結算模組播放揭幕過場，換圖本身不必等動畫。
let arriving = false

// z-index 15：蓋住遊戲 HUD，但低於商店遮罩（20）。
const CSS = `
.cl007,.cl007 *,.cl007-party,.cl007-curtain{box-sizing:border-box;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none}
.cl007[hidden],.cl007 [hidden]{display:none!important}
.cl007{position:fixed;inset:0;z-index:15;display:flex;padding:calc(8px + env(safe-area-inset-top,0px)) calc(10px + env(safe-area-inset-right,0px)) calc(8px + env(safe-area-inset-bottom,0px)) calc(10px + env(safe-area-inset-left,0px));overflow:auto;overscroll-behavior:contain;background:radial-gradient(circle at 50% 30%,#4a2f7ae6,#0b0818eb 70%);pointer-events:auto;touch-action:pan-y;font:600 13px/18px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#fff;font-variant-numeric:tabular-nums}
.cl007 .cl007-dialog{width:100%;max-width:620px;margin:auto;padding:12px 16px 14px;background:linear-gradient(#38255bfa,#20193dfa 55%);border:3px solid #ffda63;border-radius:24px;box-shadow:0 7px 0 #120d26,0 18px 40px #0008;text-align:center}
.cl007 .cl007-perfect{box-shadow:0 7px 0 #120d26,0 0 0 4px #a66bff,0 0 38px #ffda63aa}
.cl007 .cl007-eyebrow{margin:0;color:#e6d9ff;font-size:12px;line-height:16px;letter-spacing:.12em}
.cl007 .cl007-title{margin:0 0 8px;color:#ffda63;font-size:30px;line-height:36px;font-weight:900;letter-spacing:.08em;text-shadow:0 3px 0 #6b3fb5}
.cl007 .cl007-perfect .cl007-title{color:#fff3b8;text-shadow:0 3px 0 #b5751f,0 0 18px #ffda63}
.cl007 .cl007-board{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr);gap:12px;align-items:stretch}
.cl007 .cl007-hero{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:8px;background:#ffffff14;border-radius:16px}
.cl007 .cl007-ring{position:relative;width:108px;height:108px;border-radius:50%;background:conic-gradient(#ffda63 calc(var(--cl007-rate,0) * 1%),#ffffff26 0)}
.cl007 .cl007-ring::before{content:'';position:absolute;inset:10px;z-index:1;border-radius:50%;background:#2a1e4d}
.cl007 .cl007-ring::after{content:'';position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 215deg,#fff 0 2deg,transparent 2deg)}
.cl007 .cl007-perfect .cl007-ring{background:conic-gradient(#ff8fb3,#ffda63,#6fe0a0,#a66bff,#ff8fb3)}
.cl007 .cl007-perfect .cl007-ring::after{display:none}
.cl007 .cl007-rate{position:absolute;inset:10px;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center}
.cl007 .cl007-percent{font-size:28px;line-height:30px;font-weight:900;color:#fff}
.cl007 .cl007-caption{font-size:11px;line-height:14px;color:#cfc8e6}
.cl007 .cl007-pieces{margin-top:6px;color:#cfc8e6}
.cl007 .cl007-pieces b{color:#fff;font-size:16px}
.cl007 .cl007-stats{display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:1fr;gap:8px}
.cl007 .cl007-stat{display:flex;flex-direction:column;justify-content:center;min-width:0;padding:5px 8px;background:#ffffff14;border-radius:14px}
.cl007 .cl007-stat:first-child{grid-column:1/-1;background:#6b3fb566;border:1px solid #ffda6366}
.cl007 .cl007-label{color:#cfc8e6}
.cl007 .cl007-value{color:#ffda63;font-size:21px;line-height:26px;font-weight:800;overflow-wrap:anywhere}
.cl007 .cl007-stat:first-child .cl007-value{font-size:30px;line-height:34px}
.cl007 .cl007-note{margin:8px 0 0;color:#cfc8e6;font-size:12px;line-height:17px}
.cl007 .cl007-actions{display:flex;gap:12px;margin-top:10px}
.cl007 button{flex:1;min-height:48px;margin:0;border:2px solid #ffffff55;border-radius:16px;background:#6b3fb5;color:#fff;box-shadow:0 4px 0 #120d26;font:800 16px/20px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
.cl007 button.cl007-refresh{flex:1.4;border-color:#fff3b8;background:#ffda63;color:#20193d}
.cl007 button:active:not([aria-disabled=true]){transform:translateY(3px);box-shadow:0 1px 0 #120d26}
.cl007 button[aria-disabled=true]{opacity:.55;cursor:default}
.cl007 button:focus-visible{outline:3px solid #fff;outline-offset:2px}
.cl007 .cl007-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.cl007-party{position:fixed;inset:0;z-index:16;overflow:hidden;pointer-events:none}
.cl007-party i{position:absolute;top:0;width:8px;height:13px;border-radius:2px;opacity:0}
.cl007-curtain{position:fixed;inset:0;z-index:15;display:flex;align-items:center;justify-content:center;pointer-events:none;background:#38255b;color:#ffda63;font:900 22px/30px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;opacity:0}
@media(max-width:480px){.cl007 .cl007-board{grid-template-columns:1fr}}
@media(orientation:landscape) and (max-height:340px){
  .cl007 .cl007-dialog{padding:6px 14px 10px}
  .cl007 .cl007-eyebrow{display:none}
  .cl007 .cl007-title{margin-bottom:4px;font-size:24px;line-height:30px}
  .cl007 .cl007-ring{width:92px;height:92px}
  .cl007 .cl007-percent{font-size:23px;line-height:26px}
  .cl007 .cl007-note{margin-top:5px}
}
@media(min-width:900px) and (min-height:600px){
  .cl007{font-size:16px;line-height:22px}
  .cl007 .cl007-dialog{max-width:780px;padding:24px 30px 28px}
  .cl007 .cl007-eyebrow{font-size:15px;line-height:20px}
  .cl007 .cl007-title{margin-bottom:18px;font-size:52px;line-height:62px}
  .cl007 .cl007-board{gap:18px}
  .cl007 .cl007-ring{width:168px;height:168px}
  .cl007 .cl007-ring::before,.cl007 .cl007-rate{inset:15px}
  .cl007 .cl007-percent{font-size:44px;line-height:48px}
  .cl007 .cl007-caption{font-size:14px;line-height:18px}
  .cl007 .cl007-pieces{margin-top:12px}
  .cl007 .cl007-pieces b{font-size:22px}
  .cl007 .cl007-value{font-size:30px;line-height:38px}
  .cl007 .cl007-stat:first-child .cl007-value{font-size:48px;line-height:56px}
  .cl007 .cl007-note{margin-top:16px;font-size:14px;line-height:20px}
  .cl007 .cl007-actions{gap:18px;margin-top:18px}
  .cl007 button{min-height:60px;font-size:20px;line-height:26px}
}
@media(prefers-reduced-motion:reduce){.cl007 button:active:not([aria-disabled=true]){transform:none}.cl007-party,.cl007-curtain{display:none}}
`

const whole = value => (Number.isFinite(value) && value > 0 ? value : 0)

// 整理整合端摘要；舊摘要缺少 percent、complete 時依件數推算。
function read(next) {
  const cleared = whole(next.cleared)
  const total = whole(next.total)
  return {
    totalScore: whole(next.totalScore),
    earnedCoins: whole(next.earnedCoins),
    rounds: whole(next.rounds),
    cleared,
    total,
    percent: Number.isFinite(next.percent) ? next.percent : total > 0 ? Math.floor(cleared * 100 / total) : 0,
    complete: typeof next.complete === 'boolean' ? next.complete : total > 0 && cleared >= total
  }
}

export function mountClearHud(root, actions) {
  mounted.get(root)?.()
  const doc = root.ownerDocument
  const view = doc.defaultView
  const previousPointerEvents = root.style.pointerEvents
  const reducedMotion = view.matchMedia('(prefers-reduced-motion: reduce)')
  const bindings = []
  const animations = new Set()
  let isOpen = false
  let pending = false // 刷新只送一次，直到整合端關閉畫面
  let active = true
  let shownKey = null // 同一份成績只慶祝一次
  let current = null
  let frame = null
  let countTimer = null
  let partyTimer = null
  let curtainTimer = null
  let party = null
  let curtain = null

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

  function animate(node, frames, options) {
    if (reducedMotion.matches || !node.animate) return
    const animation = node.animate(frames, options)
    animations.add(animation)
    animation.onfinish = () => animations.delete(animation)
  }

  const style = element(root, 'style')
  style.textContent = CSS
  const layer = element(root, 'div', 'cl007')
  layer.hidden = true
  const dialog = element(layer, 'div', 'cl007-dialog')
  dialog.setAttribute('role', 'dialog')
  dialog.setAttribute('aria-modal', 'true')
  const eyebrow = element(dialog, 'p', 'cl007-eyebrow')
  const title = element(dialog, 'h2', 'cl007-title')

  // 跳動中的數字不給讀屏，另附一段最終成績。
  const board = element(dialog, 'div', 'cl007-board')
  board.setAttribute('aria-hidden', 'true')
  const hero = element(board, 'div', 'cl007-hero')
  const ring = element(hero, 'div', 'cl007-ring')
  const rate = element(ring, 'div', 'cl007-rate')
  const percent = element(rate, 'span', 'cl007-percent')
  element(rate, 'span', 'cl007-caption', '破壞率')
  const pieces = element(hero, 'div', 'cl007-pieces', '破壞件數 ')
  const count = element(pieces, 'b')
  const stats = element(board, 'div', 'cl007-stats')
  const [score, coins, rounds] = ['本圖分數', '本圖累計獲幣', '有效衝撞回合'].map(label => {
    const stat = element(stats, 'div', 'cl007-stat')
    element(stat, 'span', 'cl007-label', label)
    return element(stat, 'span', 'cl007-value')
  })

  const spoken = element(dialog, 'p', 'cl007-sr')
  spoken.id = 'cl007-summary'
  const note = element(dialog, 'p', 'cl007-note')
  note.id = 'cl007-note'
  dialog.setAttribute('aria-describedby', 'cl007-summary cl007-note')
  const row = element(dialog, 'div', 'cl007-actions')
  const shop = element(row, 'button', 'cl007-shop', '前往商店')
  const refresh = element(row, 'button', 'cl007-refresh', '刷新地圖')
  shop.type = refresh.type = 'button'
  let lastFocus = shop

  function lock(value) {
    pending = value
    shop.setAttribute('aria-disabled', String(value))
    refresh.setAttribute('aria-disabled', String(value))
    refresh.textContent = value ? '刷新中…' : '刷新地圖'
  }

  // 商店等更高層的視窗蓋在上面時，不攔按鍵、不搶焦點。
  function covered() {
    const rect = shop.getBoundingClientRect()
    const top = doc.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
    return top !== null && !layer.contains(top)
  }

  function paint(progress) {
    const at = value => Math.round(value * progress)
    const shownPercent = at(current.percent)
    percent.textContent = `${shownPercent}%`
    ring.style.setProperty('--cl007-rate', String(shownPercent))
    count.textContent = `${at(current.cleared)} / ${current.total}`
    score.textContent = String(at(current.totalScore))
    coins.textContent = String(at(current.earnedCoins))
    rounds.textContent = String(at(current.rounds))
  }

  function stopCount() {
    view.cancelAnimationFrame(frame)
    view.clearTimeout(countTimer)
    frame = countTimer = null
  }

  function finishCount() {
    stopCount()
    if (current) paint(1)
  }

  function startCount() {
    stopCount()
    if (reducedMotion.matches) return paint(1)
    let start = null
    paint(0)
    const step = now => {
      start ??= now
      const t = Math.min(1, (now - start) / COUNT_MS)
      paint(1 - (1 - t) ** 3)
      frame = t < 1 ? view.requestAnimationFrame(step) : null
    }
    frame = view.requestAnimationFrame(step)
    // 動畫幀被暫停時仍保證停在正確數字。
    countTimer = view.setTimeout(finishCount, COUNT_MS + 150)
  }

  function stopParty() {
    view.clearTimeout(partyTimer)
    partyTimer = null
    for (const animation of animations) animation.cancel()
    animations.clear()
    party?.remove()
    party = null
  }

  function celebrate() {
    stopParty()
    if (reducedMotion.matches) return
    animate(dialog, [
      {opacity: 0, transform: 'translateY(18px) scale(.94)'},
      {opacity: 1, transform: 'translateY(-3px) scale(1.015)', offset: 0.7},
      {opacity: 1, transform: 'none'}
    ], {duration: 340, easing: 'ease-out'})
    animate(title, [
      {transform: 'scale(.4) rotate(-6deg)'},
      {transform: 'scale(1.18) rotate(2deg)', offset: 0.6},
      {transform: 'none'}
    ], {duration: 520, delay: 120, easing: 'ease-out', fill: 'backwards'})

    party = element(root, 'div', 'cl007-party')
    party.setAttribute('aria-hidden', 'true')
    const pieceCount = current.complete ? 60 : 32
    const {innerWidth: width, innerHeight: height} = view
    for (let i = 0; i < pieceCount; i++) {
      const piece = element(party, 'i')
      const side = i % 2 ? 1 : -1
      // 從左右兩側向中間噴出再落下。
      const x = side < 0 ? -12 : width + 4
      const reach = width * (0.08 + (i * 37 % 100) / 260)
      const peak = height * (0.04 + (i * 53 % 100) / 260)
      piece.style.left = `${x}px`
      piece.style.background = COLORS[i % COLORS.length]
      animate(piece, [
        {opacity: 1, transform: `translate(0,${height * 0.6}px) rotate(0deg)`},
        {opacity: 1, transform: `translate(${-side * reach}px,${peak}px) rotate(${side * 300}deg)`, offset: 0.42},
        {opacity: 0, transform: `translate(${-side * reach * 1.3}px,${height}px) rotate(${side * 640}deg)`}
      ], {duration: 1300 + i * 41 % 500, delay: i * 23 % 180, easing: 'ease-out', fill: 'backwards'})
    }
    partyTimer = view.setTimeout(stopParty, PARTY_MS)
  }

  function dropCurtain() {
    view.clearTimeout(curtainTimer)
    curtainTimer = null
    curtain?.remove()
    curtain = null
  }

  listen(shop, 'click', () => {
    if (!isOpen || pending) return
    finishCount()
    stopParty()
    actions.shop()
  })
  listen(refresh, 'click', () => {
    if (!isOpen || pending) return
    finishCount()
    stopParty()
    lock(true)
    arriving = true
    try {
      actions.refresh()
    } catch (error) {
      arriving = false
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
      // 整合端關閉畫面（進商店或拒絕刷新）：停掉所有演出。
      arriving = false
      finishCount()
      stopParty()
      lock(false)
      lastFocus = shop
      return
    }

    current = read(next)
    const key = JSON.stringify(current)
    const heading = current.complete ? '完美清圖' : '通關成功'
    title.textContent = heading
    dialog.setAttribute('aria-label', heading)
    dialog.classList.toggle('cl007-perfect', current.complete)
    eyebrow.textContent = current.complete ? '必清物件全部清空！' : '已達通關條件'
    note.textContent = current.complete
      ? '樹、灌木、作物群為選配，可以保留。'
      : '分數與金幣已入帳；刷新後，本圖剩下的物件不會保留。'
    spoken.textContent = `破壞率 ${current.percent}%，破壞件數 ${current.cleared} / ${current.total}，本圖分數 ${current.totalScore}，本圖累計獲幣 ${current.earnedCoins}，有效衝撞回合 ${current.rounds}。`

    if (key !== shownKey) {
      shownKey = key
      startCount()
      celebrate()
    } else if (!wasOpen) {
      finishCount()
    }
    if (!wasOpen && !covered()) shop.focus({preventScroll: true})
  }

  function cleanup() {
    if (!active) return
    active = false
    isOpen = false
    for (const [target, type, handler, capture] of bindings) target.removeEventListener(type, handler, capture)
    stopCount()
    stopParty()
    dropCurtain()
    layer.remove()
    style.remove()
    root.style.pointerEvents = previousPointerEvents
    mounted.delete(root)
  }

  lock(false)
  root.style.pointerEvents = 'none'
  mounted.set(root, cleanup)

  if (arriving) {
    arriving = false
    if (!reducedMotion.matches) {
      curtain = element(root, 'div', 'cl007-curtain', '新的牧場！')
      curtain.setAttribute('aria-hidden', 'true')
      curtain.animate?.([{opacity: 1}, {opacity: 1, offset: 0.35}, {opacity: 0}], {duration: 650, easing: 'ease-in'})
      curtainTimer = view.setTimeout(dropCurtain, 660)
    }
  }
  return {update, cleanup}
}
