const LIFETIME = 1500
const mounted = new WeakMap()

const CSS = `
.cl004,.cl004 *{box-sizing:border-box;pointer-events:none;-webkit-user-select:none;user-select:none}
.cl004{position:fixed;inset:0;z-index:2;font:600 12px/15px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#fff;font-variant-numeric:tabular-nums}
.cl004 [hidden]{display:none}
.cl004 .cl004-panel{position:absolute;background:#20193de6;border:1px solid #ffda6399;border-radius:12px}
.cl004 .cl004-row{display:flex;justify-content:space-between;align-items:baseline;gap:8px;white-space:nowrap}
.cl004 .cl004-gold{color:#ffda63}
.cl004 .cl004-status{top:calc(6px + env(safe-area-inset-top,0px));right:calc(12px + env(safe-area-inset-right,0px));min-width:130px;padding:4px 10px}
.cl004 .cl004-track{height:3px;margin-top:2px;overflow:hidden;background:#ffffff33;border-radius:2px}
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
  .cl004 .cl004-track{height:6px;margin-top:4px}
  .cl004 .cl004-result{max-width:360px;padding:10px 16px}
  .cl004 .cl004-score{font-size:28px;line-height:32px}
}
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
  const track = element(status, 'cl004-track')
  const fill = element(track, 'cl004-fill')
  track.setAttribute('role', 'progressbar')
  track.setAttribute('aria-label', '必清物件清空進度')
  track.setAttribute('aria-valuemin', '0')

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

  function showStatus({totalScore, cleared, total}) {
    totalValue.textContent = String(totalScore)
    clearedValue.textContent = `${cleared}/${total}`
    fill.style.width = `${total > 0 ? Math.max(0, Math.min(1, cleared / total)) * 100 : 0}%`
    track.setAttribute('aria-valuemax', String(total))
    track.setAttribute('aria-valuenow', String(cleared))
    track.setAttribute('aria-valuetext', `必清 ${cleared}/${total}`)
  }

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
    showStatus(data)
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

  showStatus(initial)
  root.style.pointerEvents = 'none'
  root.append(style, layer)
  canvas.addEventListener('lamb:round', onRound)
  canvas.addEventListener('lamb:dog', onDog)
  let active = true
  function cleanup() {
    if (!active) return
    active = false
    canvas.removeEventListener('lamb:round', onRound)
    canvas.removeEventListener('lamb:dog', onDog)
    dismiss()
    layer.remove()
    style.remove()
    root.style.pointerEvents = previousPointerEvents
    mounted.delete(root)
  }
  mounted.set(root, cleanup)
  return cleanup
}
