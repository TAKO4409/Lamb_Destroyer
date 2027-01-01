// src/ui/menu.mjs
const mounted = new WeakMap()
const DEFAULTS = {quality: 'medium', volume: 70, mode: 'back', sensitivity: 1}
const DEPTH = {play: 0, title: 0, settings: 1, help: 2}
const QUALITY = [['low', '流暢'], ['medium', '均衡'], ['high', '精緻']]
const VIEWS = [['first', '第一人稱'], ['back', '背後視角'], ['overhead', '斜俯視']]
const HELP = [
  ['移動', '拖動左下搖桿移動小羊；鍵盤使用 WASD。'],
  ['走路與跑步', '點一下跑步鍵切換（鍵盤 Shift）。跑步會持續消耗體力，體力至少 15 才能開跑。'],
  ['蓄力衝撞與體力', '按住衝撞鍵（鍵盤空白鍵）蓄力，放開衝出；輕點是快速衝撞。蓄力越久越有力，體力消耗也越多。走路或站著休息會恢復體力。'],
  ['轉動視角', '在遊戲畫面上左右滑動調整水平方向，上下滑動調整俯仰；滑鼠拖曳也可以。'],
  ['狗狗生命與反彈', '衝撞狗狗、狗狗撞到物件都會扣生命；撞到沒被破壞的物件或圍牆會反彈。生命歸零後，這回合結束時狗狗會在安全位置回滿生命。'],
  ['分數與金幣', '飛行距離只計分數，不給金幣；破壞物件才能賺錢。'],
  ['六項升級', '衝刺速度、衝撞力道、破壞力、破壞收益、體力上限、狗狗生命上限，都能在商店購買。'],
  ['必清物件', '清完必清物件即可刷新牧場，保留金幣與升級。樹、灌木、作物群可保留。'],
  ['卡住了', '到設定裡按「狗狗脫困」或「小羊脫困」。需在探索中、角色靜止且未蓄力。']
]

const CSS = `
.cl008,.cl008 *{box-sizing:border-box;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none}
.cl008{font:700 14px/20px ui-rounded,-apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#fff;pointer-events:none}
.cl008 [hidden]{display:none!important}
.cl008 button{margin:0;min-width:44px;min-height:44px;padding:6px 14px;border:2px solid #ffffff40;border-radius:16px;background:#4c2f86;box-shadow:0 4px 0 #1b1233,inset 0 2px 0 #ffffff26;color:#fff;font:inherit;cursor:pointer;touch-action:manipulation;transition:transform .08s,filter .08s}
.cl008 button:active:not([aria-disabled=true]){transform:translateY(3px);filter:brightness(1.2);box-shadow:0 1px 0 #1b1233}
.cl008 button:focus-visible,.cl008 input:focus-visible,.cl008 .cl008-body:focus-visible{outline:3px solid #fff;outline-offset:2px}
.cl008 button[aria-pressed=true],.cl008 button.cl008-primary{border-color:#fff3bd;background:#ffda63;color:#2b1d52;box-shadow:0 4px 0 #b9862a,inset 0 2px 0 #ffffffaa}
.cl008 button[aria-disabled=true]{opacity:.5;cursor:default}

.cl008 .cl008-gear{position:fixed;z-index:3;top:calc(60px + env(safe-area-inset-top,0px));left:calc(10px + env(safe-area-inset-left,0px));padding:0 8px;font-size:13px;pointer-events:auto}
.cl008 .cl008-toast{position:fixed;z-index:3;top:calc(60px + env(safe-area-inset-top,0px));left:calc(64px + env(safe-area-inset-left,0px));max-width:200px;padding:4px 10px;background:#20193df2;border:1px solid #ffda6399;border-radius:12px;font-size:12px;line-height:16px}

.cl008 .cl008-screen{position:fixed;inset:0;z-index:30;pointer-events:auto;touch-action:pan-y;outline:0}
.cl008 .cl008-backdrop{position:absolute;inset:0;overflow:hidden;background:linear-gradient(160deg,#6d4bc0,#2b1d52 55%,#171031)}
.cl008 .cl008-cover{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:left center;pointer-events:none}
.cl008 .cl008-dim{position:absolute;inset:0;background:#0b0818cc}

.cl008 .cl008-title{position:absolute;inset:0;display:flex;justify-content:flex-end;overflow:auto;overscroll-behavior:contain;padding:calc(10px + env(safe-area-inset-top,0px)) calc(20px + env(safe-area-inset-right,0px)) calc(10px + env(safe-area-inset-bottom,0px)) calc(20px + env(safe-area-inset-left,0px))}
.cl008 .cl008-menu{display:flex;flex-direction:column;gap:11px;width:min(320px,46%);min-width:230px;margin:auto 0;padding:14px 16px 18px;background:#20193dd9;border:2px solid #ffffff33;border-radius:26px;box-shadow:0 8px 24px #0006;text-align:center}
.cl008 h1{margin:0;color:#ffda63;font-size:clamp(28px,5vw,42px);line-height:1.15;text-shadow:0 2px 0 #b9862a,0 5px 0 #1b1233}
.cl008 .cl008-en{margin:-4px 0 2px;font-size:13px;letter-spacing:.18em}
.cl008 .cl008-menu button{min-height:46px;font-size:17px}

.cl008 .cl008-panelwrap{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:calc(8px + env(safe-area-inset-top,0px)) calc(10px + env(safe-area-inset-right,0px)) calc(8px + env(safe-area-inset-bottom,0px)) calc(10px + env(safe-area-inset-left,0px))}
.cl008 .cl008-panel{display:flex;flex-direction:column;width:100%;max-width:680px;max-height:100%;overflow:hidden;background:#20193d;border:2px solid #ffda6399;border-radius:22px}
.cl008 .cl008-head{flex:none;display:flex;align-items:center;gap:12px;padding:7px 12px 9px;border-bottom:1px solid #ffffff22}
.cl008 h2{margin:0;color:#ffda63;font-size:20px;line-height:26px}
.cl008 .cl008-body{min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:10px 12px 14px}
.cl008 .cl008-notice{margin:0 0 8px;padding:5px 10px;border-radius:10px;background:#ffda6322;color:#ffda63;text-align:center}
.cl008 .cl008-grid{display:grid;grid-template-columns:1fr;gap:10px}
.cl008 .cl008-group{min-width:0;padding:8px 10px 12px;background:#2d2252;border:1px solid #ffffff26;border-radius:16px}
.cl008 .cl008-label{display:flex;justify-content:space-between;gap:8px;margin-bottom:6px}
.cl008 output{color:#ffda63;font-variant-numeric:tabular-nums}
.cl008 .cl008-choices{display:flex;gap:6px}
.cl008 .cl008-choices button{flex:1;min-width:0;padding:4px}
.cl008 .cl008-slide{display:flex;align-items:center;gap:8px}
.cl008 input[type=range]{flex:1;min-width:0;height:44px;margin:0;accent-color:#ffda63;touch-action:pan-y}
.cl008 .cl008-wide{margin-top:12px}
.cl008 .cl008-wide>button{width:100%}
.cl008 .cl008-rescue{display:flex;gap:8px;margin-top:12px}
.cl008 .cl008-rescue button{flex:1}
.cl008 .cl008-reason{margin:8px 0 0;color:#cfc8e6;text-align:center;font-size:12px}
.cl008 h3{margin:0 0 2px;color:#ffda63;font-size:15px}
.cl008 .cl008-body section p{margin:0 0 12px;font-weight:500;line-height:21px}
@media(min-width:600px) and (orientation:landscape){.cl008 .cl008-grid{grid-template-columns:1fr 1fr}}
@media(max-height:340px){.cl008 .cl008-menu{gap:8px;padding:8px 14px 12px}.cl008 .cl008-menu button{min-height:44px}}
@media(orientation:portrait){
  .cl008 .cl008-title{justify-content:center}
  .cl008 .cl008-menu{width:100%;max-width:340px;margin:auto 0 0}
  .cl008 .cl008-gear{top:calc(112px + env(safe-area-inset-top,0px));left:auto;right:calc(10px + env(safe-area-inset-right,0px))}
  .cl008 .cl008-toast{top:calc(162px + env(safe-area-inset-top,0px));left:auto;right:calc(10px + env(safe-area-inset-right,0px))}
}
@media(prefers-reduced-motion:reduce){.cl008 button{transition:none}.cl008 button:active:not([aria-disabled=true]){transform:none}}
@media (hover:hover) and (pointer:fine) and (not (any-pointer:coarse)) and (min-width:900px) and (min-height:600px) and (orientation:landscape){
  .cl008{font-size:17px;line-height:24px}
  .cl008 .cl008-gear{top:calc(72px + env(safe-area-inset-top,0px));min-height:48px;padding:0 12px;font-size:16px}
  .cl008 .cl008-toast{top:calc(72px + env(safe-area-inset-top,0px));left:calc(88px + env(safe-area-inset-left,0px));max-width:280px;font-size:14px;line-height:20px}
  .cl008 .cl008-title{padding-right:calc(5vw + env(safe-area-inset-right,0px))}
  .cl008 .cl008-menu{width:min(440px,40%);min-width:340px;gap:16px;padding:28px 30px 34px}
  .cl008 h1{font-size:56px}
  .cl008 .cl008-en{font-size:17px}
  .cl008 .cl008-menu button{min-height:60px;font-size:21px}
  .cl008 .cl008-panel{max-width:920px}
  .cl008 .cl008-head{padding:12px 18px}
  .cl008 h2{font-size:26px;line-height:32px}
  .cl008 h3{font-size:19px}
  .cl008 .cl008-body{padding:18px 20px 22px}
  .cl008 .cl008-grid{gap:16px}
  .cl008 .cl008-group{padding:14px 16px 18px}
  .cl008 .cl008-panel button{min-height:52px}
  .cl008 .cl008-reason{font-size:14px}
  .cl008 .cl008-body section p{line-height:27px}
}
@media (hover:hover) and (pointer:fine) and (not (any-pointer:coarse)) and (orientation:portrait){
  .cl008 .cl008-gear{top:calc(60px + env(safe-area-inset-top,0px));left:calc(10px + env(safe-area-inset-left,0px));right:auto}
  .cl008 .cl008-toast{top:calc(60px + env(safe-area-inset-top,0px));left:calc(70px + env(safe-area-inset-left,0px));right:auto}
}
`

export function mountMenu(root, initial, actions) {
  mounted.get(root)?.()
  const doc = root.ownerDocument
  const view = doc.defaultView
  const previousPointerEvents = root.style.pointerEvents
  const bindings = []
  const locks = new Map() // key -> 計時器，擋掉連點
  const returnFocus = {}
  const scrolls = {}
  let state = {screen: 'title', settings: {...DEFAULTS}, inGame: false, canRescue: false, notice: ''}
  let shown = null
  let lastVolume = DEFAULTS.volume
  let openedByKeyboard = false
  let swallowGearUntil = 0
  let active = true

  function element(parent, tag, className = '', text = '') {
    const node = doc.createElement(tag)
    if (className) node.className = className
    node.textContent = text
    parent.append(node)
    return node
  }

  function listen(target, type, handler, capture = false) {
    target.addEventListener(type, handler, capture)
    bindings.push([target, type, handler, capture])
  }

  function button(parent, text, onClick, className = '') {
    const node = element(parent, 'button', className, text)
    node.type = 'button'
    listen(node, 'click', event => {
      if (node.getAttribute('aria-disabled') !== 'true') onClick(event)
    })
    return node
  }

  function once(key, run) {
    if (locks.has(key)) return
    locks.set(key, view.setTimeout(() => {
      locks.delete(key)
      render()
    }, 800))
    run()
    render()
  }

  // 先反映在畫面上，整合端之後以 update 覆蓋為準。
  function change(partial) {
    if (Object.entries(partial).every(([key, value]) => state.settings[key] === value)) return
    state = {...state, settings: {...state.settings, ...partial}}
    render()
    actions.change(partial)
  }

  function open(name, event) {
    openedByKeyboard = event.detail === 0
    actions[name]()
  }

  const style = element(root, 'style')
  style.textContent = CSS
  const layer = element(root, 'div', 'cl008')

  // 遊戲中的入口
  const gear = button(layer, '設定', event => {
    if (event.detail && view.performance.now() < swallowGearUntil) return
    open('settings', event)
    if (event.detail) gear.blur() // 觸控／滑鼠操作後不留焦點，避免擋住鍵盤移動
  }, 'cl008-gear')
  const toast = element(layer, 'div', 'cl008-toast')
  toast.setAttribute('role', 'status')

  const screen = element(layer, 'div', 'cl008-screen')
  screen.setAttribute('role', 'dialog')
  screen.setAttribute('aria-modal', 'true')
  screen.tabIndex = -1
  const backdrop = element(screen, 'div', 'cl008-backdrop')
  const cover = element(backdrop, 'img', 'cl008-cover')
  cover.alt = ''
  cover.draggable = false
  cover.hidden = true
  listen(cover, 'load', () => { cover.hidden = false })
  listen(cover, 'error', () => { cover.hidden = true })
  if (initial.cover) cover.src = initial.cover
  const dim = element(screen, 'div', 'cl008-dim')

  // 封面
  const title = element(screen, 'div', 'cl008-title')
  const menu = element(title, 'div', 'cl008-menu')
  element(menu, 'h1', '', '小羊破壞者')
  element(menu, 'p', 'cl008-en', 'LAMB DESTROYER')
  const start = button(menu, '開始遊戲', () => once('start', () => actions.start()), 'cl008-primary')
  const titleSettings = button(menu, '設定', event => open('settings', event))
  const titleHelp = button(menu, '玩法說明', event => open('help', event))
  const titleNotice = element(menu, 'div', 'cl008-notice')
  titleNotice.setAttribute('role', 'status')

  function panel(heading) {
    const wrap = element(screen, 'div', 'cl008-panelwrap')
    const box = element(wrap, 'div', 'cl008-panel')
    const head = element(box, 'div', 'cl008-head')
    const back = button(head, '返回', () => actions.back())
    element(head, 'h2', '', heading)
    const body = element(box, 'div', 'cl008-body')
    return {wrap, back, body}
  }

  // 設定
  const settings = panel('設定')
  const notice = element(settings.body, 'p', 'cl008-notice')
  notice.setAttribute('role', 'status')
  const grid = element(settings.body, 'div', 'cl008-grid')

  function group(label) {
    const box = element(grid, 'div', 'cl008-group')
    box.setAttribute('role', 'group')
    box.setAttribute('aria-label', label)
    const row = element(box, 'div', 'cl008-label')
    element(row, 'span', '', label)
    return {box, row}
  }

  function choices(label, key, options) {
    const row = element(group(label).box, 'div', 'cl008-choices')
    return options.map(([value, text]) => {
      const node = button(row, text, () => change({[key]: value}))
      return {node, value}
    })
  }

  function slider(label, min, max, step, onInput) {
    const {box, row} = group(label)
    const output = element(row, 'output')
    const line = element(box, 'div', 'cl008-slide')
    const input = element(line, 'input')
    input.type = 'range'
    input.min = min
    input.max = max
    input.step = step
    input.setAttribute('aria-label', label)
    listen(input, 'input', () => onInput(Number(input.value)))
    return {input, output, line}
  }

  const quality = choices('畫質', 'quality', QUALITY)
  const views = choices('視角', 'mode', VIEWS)
  const volume = slider('背景音樂音量', 0, 100, 1, value => change({volume: value}))
  const mute = button(volume.line, '靜音', () => {
    change({volume: state.settings.volume > 0 ? 0 : lastVolume})
  })
  const sensitivity = slider('鏡頭靈敏度', 0.5, 2, 0.1, value => {
    change({sensitivity: Math.round(value * 10) / 10})
  })

  const wide = element(settings.body, 'div', 'cl008-wide')
  const settingsHelp = button(wide, '玩法說明', event => open('help', event))
  const rescueBox = element(settings.body, 'div')
  const rescueRow = element(rescueBox, 'div', 'cl008-rescue')
  const rescues = [['dog', '狗狗脫困'], ['sheep', '小羊脫困']].map(([actor, text]) =>
    button(rescueRow, text, () => once('rescue', () => actions.rescue(actor))))
  const reason = element(rescueBox, 'p', 'cl008-reason')

  // 玩法說明
  const help = panel('玩法說明')
  help.body.tabIndex = 0
  for (const [heading, text] of HELP) {
    const section = element(help.body, 'section')
    element(section, 'h3', '', heading)
    element(section, 'p', '', text)
  }

  function setText(node, text) {
    if (node.textContent !== text) node.textContent = text
    node.hidden = !text
  }

  function render() {
    const {settings: s, inGame, canRescue} = state
    const name = state.screen
    const playing = name === 'play'

    gear.hidden = !(playing && inGame)
    setText(toast, playing && inGame ? state.notice : '')
    screen.hidden = playing
    backdrop.hidden = inGame
    dim.hidden = !inGame
    title.hidden = name !== 'title'
    settings.wrap.hidden = name !== 'settings'
    help.wrap.hidden = name !== 'help'
    screen.setAttribute('aria-label', name === 'help' ? '玩法說明' : name === 'settings' ? '設定' : '小羊破壞者主選單')
    setText(titleNotice, name === 'title' ? state.notice : '')
    setText(notice, name === 'settings' ? state.notice : '')
    start.setAttribute('aria-disabled', String(locks.has('start')))

    for (const {node, value} of quality) node.setAttribute('aria-pressed', String(s.quality === value))
    for (const {node, value} of views) node.setAttribute('aria-pressed', String(s.mode === value))
    if (Number(volume.input.value) !== s.volume) volume.input.value = String(s.volume)
    volume.output.textContent = s.volume > 0 ? `${s.volume}%` : '靜音'
    mute.textContent = s.volume > 0 ? '靜音' : '開聲'
    mute.setAttribute('aria-pressed', String(s.volume === 0))
    if (s.volume > 0) lastVolume = s.volume
    if (Number(sensitivity.input.value) !== s.sensitivity) sensitivity.input.value = String(s.sensitivity)
    sensitivity.output.textContent = `${s.sensitivity.toFixed(1)}×`

    rescueBox.hidden = !inGame
    const blocked = !canRescue || locks.has('rescue')
    for (const node of rescues) node.setAttribute('aria-disabled', String(blocked))
    setText(reason, canRescue ? '' : '目前無法脫困：需在探索中、角色靜止且未蓄力。')
  }

  function focusables() {
    return [...screen.querySelectorAll('button,input,[tabindex="0"]')]
      .filter(node => node.getClientRects().length > 0)
  }

  function moveFocus(from, to) {
    if (to === 'play') {
      // 鍵盤開啟的才把焦點還給入口。
      if (openedByKeyboard && !gear.hidden) gear.focus({preventScroll: true})
      else if (layer.contains(doc.activeElement)) doc.activeElement.blur()
      return
    }
    const goingBack = from !== null && DEPTH[to] < DEPTH[from]
    const remembered = goingBack ? returnFocus[to] : null
    const target = remembered?.getClientRects().length ? remembered
      : to === 'settings' ? settings.back
      : to === 'help' ? help.back
      : from === null ? screen : start
    target.focus({preventScroll: true})
  }

  function update(next) {
    if (!active || !next) return
    const from = shown
    const to = Object.hasOwn(DEPTH, next.screen) ? next.screen : state.screen
    const leaving = from !== null && from !== to
    if (leaving) {
      if (layer.contains(doc.activeElement)) returnFocus[from] = doc.activeElement
      if (from === 'settings') scrolls.settings = settings.body.scrollTop
    }
    state = {
      screen: to,
      settings: {...state.settings, ...next.settings},
      inGame: next.inGame === true,
      canRescue: next.canRescue === true,
      notice: next.notice ?? ''
    }
    shown = to
    render()
    if (from === to) return
    if (to === 'help') help.body.scrollTop = 0
    if (to === 'settings') settings.body.scrollTop = from === 'help' ? scrolls.settings ?? 0 : 0
    moveFocus(from, to)
  }

  // 另一指按住搖桿時，第二指不一定產生 click。
  listen(gear, 'pointerup', event => {
    if (event.pointerType !== 'touch' || event.isPrimary) return
    const rect = gear.getBoundingClientRect()
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) return
    swallowGearUntil = view.performance.now() + 500
    openedByKeyboard = false
    actions.settings()
  })
  listen(layer, 'contextmenu', event => event.preventDefault())
  listen(doc, 'keydown', event => {
    if (shown === 'play') return
    event.stopPropagation() // 選單開著時，按鍵不傳到遊戲
    if (event.key === 'Escape') {
      event.preventDefault()
      if (!event.repeat && shown !== 'title') actions.back()
    } else if (event.key === 'Tab') {
      event.preventDefault()
      const list = focusables()
      const index = list.indexOf(doc.activeElement)
      const step = event.shiftKey ? -1 : 1
      const next = index < 0 ? (step > 0 ? 0 : list.length - 1) : (index + step + list.length) % list.length
      list[next]?.focus()
    } else if (event.repeat && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
    }
  }, true)

  function cleanup() {
    if (!active) return
    active = false
    for (const [target, type, handler, capture] of bindings) target.removeEventListener(type, handler, capture)
    for (const timer of locks.values()) view.clearTimeout(timer)
    locks.clear()
    layer.remove()
    style.remove()
    root.style.pointerEvents = previousPointerEvents
    mounted.delete(root)
  }

  root.style.pointerEvents = 'none'
  mounted.set(root, cleanup)
  update(initial)
  return {update, cleanup}
}
