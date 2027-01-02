const LIFETIME = 1500
const HINT_LIFETIME = 3000
const mounted = new WeakMap()

const CSS = `
.cl004,.cl004 *{box-sizing:border-box;pointer-events:none;-webkit-user-select:none;user-select:none}
.cl004{position:fixed;inset:0;z-index:2;font:600 12px/15px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#fff;font-variant-numeric:tabular-nums}
.cl004 [hidden]{display:none!important}
.cl004 .cl004-panel{position:absolute;background:#20193de6;border:1px solid #ffda6399;border-radius:12px}
.cl004 .cl004-row{display:flex;justify-content:space-between;align-items:baseline;gap:8px;white-space:nowrap}
.cl004 .cl004-gold{color:#ffda63}
.cl004 .cl004-status{top:calc(6px + env(safe-area-inset-top,0px));right:calc(12px + env(safe-area-inset-right,0px));min-width:130px;padding:4px 10px}
.cl004 .cl004-bar{position:relative;margin-top:2px}
.cl004 .cl004-track{height:3px;overflow:hidden;background:#ffffff33;border-radius:2px}
.cl004 .cl004-mark{position:absolute;top:-2px;bottom:-2px;width:2px;margin-left:-1px;background:#fff}
.cl004 .cl004-finish{position:absolute;top:calc(60px + env(safe-area-inset-top,0px));left:calc(66px + env(safe-area-inset-left,0px));min-height:44px;margin:0;padding:0 14px;border:2px solid #fff;border-radius:14px;background:#ffda63;color:#20193d;font:800 13px/16px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;white-space:nowrap;cursor:pointer;pointer-events:auto;touch-action:none;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none}
.cl004 .cl004-finish[aria-disabled=true]{border-color:#ffffff55;background:#4b4560e6;color:#cfc8e6;cursor:default}
.cl004 .cl004-finish:active:not([aria-disabled=true]){transform:scale(.95)}
.cl004 .cl004-finish:focus-visible{outline:3px solid #fff;outline-offset:2px}
.cl004 .cl004-finish small{display:block;font-size:10px;line-height:12px}
.cl004 .cl004-finish.cl004-reached{box-shadow:0 0 0 3px #ffda63,0 0 14px #ffda63}
.cl004 .cl004-live{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.cl004 .cl004-fill{height:100%;background:#ffda63}
.cl004 .cl004-result{bottom:calc(20px + env(safe-area-inset-bottom,0px));left:calc(164px + env(safe-area-inset-left,0px));right:calc(140px + env(safe-area-inset-right,0px));max-width:280px;margin:0 auto;padding:7px 12px}
.cl004 .cl004-score{font-size:22px;line-height:26px}
.cl004 .cl004-chain{margin-top:4px;padding:1px 6px;border-radius:6px}
.cl004 .cl004-boost .cl004-chain{background:#ffda63;color:#20193d;font-weight:800}
.cl004 .cl004-boost{border-color:#ffda63;border-width:2px}
@media(orientation:landscape) and (max-height:390px){
  .cl004 .cl004-result:not([hidden]){display:grid;grid-template-columns:1fr 1fr;gap:3px 10px;padding:5px 8px}
  .cl004 .cl004-heading{grid-column:1/-1}
  .cl004 .cl004-chain{margin:0;padding:0 3px}
  .cl004 .cl004-result .cl004-row{gap:3px}
  .cl004 .cl004-score{font-size:18px;line-height:21px}
}
@media(orientation:portrait){
  .cl004 .cl004-status{top:calc(58px + env(safe-area-inset-top,0px))}
  .cl004 .cl004-result{left:8px;right:8px;bottom:calc(158px + env(safe-area-inset-bottom,0px))}
}
@media (hover:hover) and (pointer:fine) and (not (any-pointer:coarse)){
  .cl004 .cl004-result{left:calc(164px + env(safe-area-inset-left,0px));right:calc(190px + env(safe-area-inset-right,0px));bottom:calc(20px + env(safe-area-inset-bottom,0px))}
}
@media (hover:hover) and (pointer:fine) and (not (any-pointer:coarse)) and (min-width:900px) and (min-height:600px) and (orientation:landscape){
  .cl004{font-size:16px;line-height:22px}
  .cl004 .cl004-status{min-width:190px;padding:8px 14px}
  .cl004 .cl004-bar{margin-top:4px}
  .cl004 .cl004-track{height:6px}
  .cl004 .cl004-finish{top:calc(74px + env(safe-area-inset-top,0px));left:calc(84px + env(safe-area-inset-left,0px));font-size:16px;line-height:20px}
  .cl004 .cl004-finish small{font-size:12px;line-height:15px}
  .cl004 .cl004-result{max-width:360px;padding:10px 16px}
  .cl004 .cl004-score{font-size:28px;line-height:32px}
}
@media(prefers-reduced-motion:reduce){.cl004 .cl004-finish:active:not([aria-disabled=true]){transform:none}}
`

export function mountScoreHud(root, canvas, initial) {
  mounted.get(root)?.()
  const doc = root.ownerDocument
  const view = doc.defaultView
  const previousPointerEvents = root.style.pointerEvents
  const reducedMotion = view.matchMedia('(prefers-reduced-motion: reduce)')
  const style = doc.createElement('style')
  const layer = doc.createElement('div')
  let timer = null
  let animation = null
  let lastRound = initial.rounds
  let progress = null       // 整合端提供的最新進度；沒有時不可結算
  let hintShown = false
  let hintTimer = null
  let requested = false     // 已送出結算要求，等下一次進度更新
  let downId = null

  function element(parent, className, text = '') {
    const node = doc.createElement('div')
    node.className = className
    node.textContent = text
    parent.append(node)
    return node
  }
  function pair(parent, label, className = '') {
    const row = element(parent, 'cl004-row '+className)
    element(row, '', label)
    return element(row, 'cl004-gold')
  }

  style.textContent = CSS
  layer.className = 'cl004'
  const status = element(layer, 'cl004-panel cl004-status')
  const totalValue = pair(status, '總分')
  const clearedValue = pair(status, '必清')
  const bar = element(status, 'cl004-bar')
  const track = element(bar, 'cl004-track')
  const fill = element(track, 'cl004-fill')
  track.setAttribute('role', 'progressbar')
  track.setAttribute('aria-label', '必清物件清空進度')
  track.setAttribute('aria-valuemin', '0')
  const mark = element(bar, 'cl004-mark')
  mark.setAttribute('aria-hidden', 'true')

  const finish = doc.createElement('button')
  finish.type = 'button'
  finish.className = 'cl004-finish'
  const reached = doc.createElement('small')
  reached.textContent = '通關條件達成！'
  reached.hidden = true
  finish.append(reached, '結算並刷新')
  finish.hidden = true
  layer.append(finish)

  // 容器常駐、內容才填入，讓讀屏能播報。
  const live = element(layer, 'cl004-live')
  live.setAttribute('role', 'status')

  const result = element(layer, 'cl004-panel cl004-result')
  result.hidden = true
  result.setAttribute('role', 'status')
  const heading = element(result, 'cl004-row cl004-heading')
  element(heading, '', '本次加分')
  const score = element(heading, 'cl004-gold cl004-score')
  const distance = pair(result, '飛行距離')
  const count = pair(result, '破壞件數')
  const destruction = pair(result, '破壞分數')
  const chain = element(result, 'cl004-row cl004-chain')
  const chainLabel = element(chain, '')
  const multiplier = element(chain, '')

  function showCount(cleared, total, percent, threshold) {
    const ratio = n => total > 0 ? Math.max(0, Math.min(1, n / total)) * 100 : 0
    clearedValue.textContent = `${cleared}/${total} · ${percent}%`
    fill.style.width = `${ratio(cleared)}%`
    mark.style.left = `${ratio(threshold)}%`
    mark.hidden = !(total > 0)
    track.setAttribute('aria-valuemax', String(total))
    track.setAttribute('aria-valuenow', String(cleared))
    track.setAttribute('aria-valuetext', `必清 ${cleared}/${total}，${percent}%，通關門檻 ${threshold} 件`)
  }

  // 舊接口備援：只顯示件數與 60% 標記，不解鎖結算。
  function showFallback(cleared, total) {
    const percent = total > 0 ? Math.floor(cleared * 100 / total) : 0
    showCount(cleared, total, percent, Math.ceil(total * 3 / 5))
  }

  // 短提示直接顯示在按鈕上，不另外佔用畫面。
  function dismissHint() {
    view.clearTimeout(hintTimer)
    hintTimer = null
    reached.hidden = true
    finish.classList.remove('cl004-reached')
    live.textContent = ''
  }

  function showHint() {
    dismissHint()
    reached.hidden = false
    finish.classList.add('cl004-reached')
    live.textContent = '已達通關條件，可以繼續清圖，或選擇結算並刷新'
    hintTimer = view.setTimeout(dismissHint, HINT_LIFETIME)
  }

  function valid(data) {
    return !!data &&
      ['cleared','total','threshold','percent'].every(key => Number.isFinite(data[key])) &&
      ['canFinish','complete','enabled'].every(key => typeof data[key] === 'boolean')
  }

  function applyProgress(data) {
    if (!valid(data)) return
    const previous = progress
    progress = {...data}
    requested = false
    showCount(data.cleared, data.total, data.percent, data.threshold)

    const offer = data.canFinish && !data.complete
    finish.hidden = !offer
    finish.setAttribute('aria-disabled', String(!data.enabled))

    // 只在親眼看到「未達標 → 達標」時提示；首次資料僅作基準。
    if (!offer) dismissHint()
    else if (previous && !previous.canFinish && !hintShown) showHint()
    if (data.canFinish) hintShown = true
  }

  function request() {
    if (requested || finish.hidden || !progress?.enabled) return
    requested = true
    finish.setAttribute('aria-disabled', 'true')
    dismissHint()
    canvas.dispatchEvent(new CustomEvent('lamb:request-finish'))
  }

  // 滑鼠與單指走 click；按著搖桿時的第二指不會產生 click，另外處理。
  function onPointerDown(event) {
    event.stopPropagation()
    downId = event.pointerId
  }
  function onPointerUp(event) {
    event.stopPropagation()
    const started = downId === event.pointerId
    downId = null
    if (!started || event.isPrimary || event.pointerType === 'mouse') return
    const box = finish.getBoundingClientRect()
    if (event.clientX >= box.left && event.clientX <= box.right &&
        event.clientY >= box.top && event.clientY <= box.bottom) request()
  }
  function onClick(event) {
    event.stopPropagation()
    request()
    // 指標點擊後不留焦點，避免之後的空白鍵誤觸；鍵盤操作則保留。
    if (event.detail > 0) finish.blur()
  }
  const stop = event => event.stopPropagation()
  const onKeyDown = event => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.stopPropagation()
    if (event.repeat) event.preventDefault()
  }
  const keepFocus = event => event.preventDefault()
  const finishBindings = [
    ['pointerdown', onPointerDown], ['pointerup', onPointerUp],
    ['pointercancel', stop], ['click', onClick], ['keydown', onKeyDown],
    ['mousedown', keepFocus], ['contextmenu', keepFocus]
  ]

  const onProgress = event => applyProgress(event.detail)

  function dismiss() {
    view.clearTimeout(timer)
    timer = null
    animation?.cancel()
    animation = null
    result.hidden = true
  }

  function onRound(event) {
    const data = event.detail
    const keys = ['distancePoints','destructionPoints','count','multiplier','score','totalScore','cleared','total']
    if (!data || !keys.every(key => Number.isFinite(data[key]))) return
    if (!Number.isSafeInteger(data.rounds) || data.rounds <= lastRound) return
    lastRound = data.rounds
    dismiss()
    totalValue.textContent = String(data.totalScore)
    if (!progress) showFallback(data.cleared, data.total)
    const boosted = data.multiplier > 1
    score.textContent = '+'+data.score
    distance.textContent = (data.distancePoints / 10).toFixed(1)+'m'
    count.textContent = data.count+' 件'
    destruction.textContent = String(data.destructionPoints)
    chainLabel.textContent = boosted ? '連鎖加成' : '連鎖倍率'
    multiplier.textContent = '×'+data.multiplier
    result.classList.toggle('cl004-boost', boosted)
    result.hidden = false
    if (!reducedMotion.matches && result.animate) {
      animation = result.animate([
        {opacity: 0, transform: 'translateY(10px)', offset: 0},
        {opacity: 1, transform: 'none', offset: 0.12},
        {opacity: 1, transform: 'none', offset: 0.85},
        {opacity: 0, transform: 'none', offset: 1}
      ], {duration: LIFETIME, fill: 'forwards'})
    }
    timer = view.setTimeout(dismiss, LIFETIME)
  }

  function onDog(event) {
    if (event.detail?.charging === true || event.detail?.phase === 'flight') dismiss()
  }

  totalValue.textContent = String(initial.totalScore)
  showFallback(initial.cleared, initial.total)
  applyProgress(initial.progress)
  for (const [type, handler] of finishBindings) finish.addEventListener(type, handler)
  root.style.pointerEvents = 'none'
  root.append(style, layer)
  canvas.addEventListener('lamb:round', onRound)
  canvas.addEventListener('lamb:dog', onDog)
  canvas.addEventListener('lamb:clear-progress', onProgress)
  let active = true
  function cleanup() {
    if (!active) return
    active = false
    canvas.removeEventListener('lamb:round', onRound)
    canvas.removeEventListener('lamb:dog', onDog)
    canvas.removeEventListener('lamb:clear-progress', onProgress)
    for (const [type, handler] of finishBindings) finish.removeEventListener(type, handler)
    dismiss()
    dismissHint()
    layer.remove()
    style.remove()
    root.style.pointerEvents = previousPointerEvents
    mounted.delete(root)
  }
  mounted.set(root, cleanup)
  return cleanup
}
