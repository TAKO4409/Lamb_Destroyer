// src/ui/shop.mjs
const KEYS=['speed','force','power','income','stamina','dogHp']
const mounted=new WeakMap()
const shownRounds=new WeakMap()
const CSS=`.cl005,.cl005 *{box-sizing:border-box;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none}
.cl005{font:600 13px/18px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#fff;font-variant-numeric:tabular-nums;pointer-events:none}
.cl005 [hidden]{display:none!important}
.cl005 button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;transition:transform .08s ease-out,filter .08s}
.cl005 button:active:not([aria-disabled=true]){transform:scale(.95);filter:brightness(1.2)}
.cl005 button:focus-visible{outline:3px solid #fff;outline-offset:2px}
.cl005 .cl005-gold{color:#ffda63}
.cl005 .cl005-entry{position:fixed;z-index:3;top:calc(10px + env(safe-area-inset-top,0px));left:calc(10px + env(safe-area-inset-left,0px));display:flex;align-items:center;gap:8px;height:44px;max-width:156px;padding:0 6px 0 11px;background:#20193df2;border:1px solid #ffda6399;border-radius:15px;pointer-events:auto;white-space:nowrap}
.cl005 .cl005-coins{overflow:hidden;text-overflow:ellipsis}
.cl005 .cl005-tag{padding:5px 8px;border-radius:10px;background:#7c3aed}
.cl005 .cl005-toasts{position:fixed;z-index:3;top:calc(108px + env(safe-area-inset-top,0px));left:calc(10px + env(safe-area-inset-left,0px));width:160px;display:flex;flex-direction:column;align-items:flex-start;gap:3px;font-size:11px;line-height:14px}
.cl005 .cl005-toast{max-width:100%;padding:3px 9px;background:#20193df2;border:1px solid #ffda6399;border-radius:9px}
.cl005 .cl005-note{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.cl005 .cl005-overlay{position:fixed;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:calc(8px + env(safe-area-inset-top,0px)) calc(10px + env(safe-area-inset-right,0px)) calc(8px + env(safe-area-inset-bottom,0px)) calc(10px + env(safe-area-inset-left,0px));background:#0b0818cc;pointer-events:auto;touch-action:pan-y}
.cl005 .cl005-dialog{display:flex;flex-direction:column;width:100%;max-width:680px;max-height:100%;background:#20193d;border:1px solid #ffda6399;border-radius:18px;overflow:hidden}
.cl005 .cl005-head{flex:none;display:flex;align-items:center;gap:12px;padding:6px 8px 6px 16px;border-bottom:1px solid #ffffff22}
.cl005 .cl005-title{margin:0;font-size:18px;line-height:24px}
.cl005 .cl005-balance{margin-left:auto;font-size:15px}
.cl005 .cl005-close{min-width:64px;height:44px;border:1px solid #ffffff55;border-radius:12px;background:#38255b}
.cl005 .cl005-body{min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:8px}
.cl005 .cl005-notice{margin:0 0 8px;padding:5px 10px;border-radius:9px;background:#ffda6322;color:#ffda63;text-align:center}
.cl005 .cl005-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.cl005 .cl005-card{display:flex;flex-direction:column;gap:5px;padding:8px 10px;background:#2d2252;border:1px solid #ffffff26;border-radius:12px}
.cl005 .cl005-row{display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:0 8px}
.cl005 .cl005-name{font-size:15px}
.cl005 .cl005-next{color:#ffda63}
.cl005 .cl005-buy{width:100%;min-height:44px;margin-top:auto;border:0;border-radius:11px;background:#ffda63;font-weight:800}
.cl005 button.cl005-buy{color:#20193d}
.cl005 button.cl005-buy[aria-disabled=true]{background:#ffffff1a;color:#cfc8e6;cursor:default}
@media(max-width:519px){.cl005 .cl005-grid{grid-template-columns:1fr}}
@media(min-width:620px) and (orientation:landscape){.cl005 .cl005-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(orientation:portrait){.cl005 .cl005-entry{top:calc(112px + env(safe-area-inset-top,0px))}.cl005 .cl005-toasts{top:calc(160px + env(safe-area-inset-top,0px))}}
@media(max-height:340px){.cl005 .cl005-head{padding-top:2px;padding-bottom:2px}.cl005 .cl005-card{gap:2px;padding:5px 9px}}
@media(prefers-reduced-motion:reduce){.cl005 button{transition:none}.cl005 button:active:not([aria-disabled=true]){transform:none}}
@media (hover:hover) and (pointer:fine) and (not (any-pointer:coarse)) and (min-width:900px) and (min-height:600px) and (orientation:landscape){
  .cl005{font-size:17px;line-height:24px}
  .cl005 .cl005-entry{height:52px;max-width:230px;font-size:18px;padding:0 8px 0 14px}
  .cl005 .cl005-toasts{top:calc(128px + env(safe-area-inset-top,0px));width:230px;font-size:14px;line-height:19px}
  .cl005 .cl005-dialog{max-width:1040px}
  .cl005 .cl005-head{padding:12px 16px 12px 24px}
  .cl005 .cl005-title{font-size:26px;line-height:32px}
  .cl005 .cl005-balance{font-size:21px}
  .cl005 .cl005-close{min-width:88px;height:48px}
  .cl005 .cl005-body{padding:16px}
  .cl005 .cl005-grid{gap:14px}
  .cl005 .cl005-card{gap:10px;padding:18px}
  .cl005 .cl005-name{font-size:20px}
  .cl005 .cl005-buy{min-height:54px}
}`

export function mountShop(root,initial,actions){
  mounted.get(root)?.()
  const doc=root.ownerDocument, view=doc.defaultView
  const previous=root.style.pointerEvents
  const reduced=view.matchMedia('(prefers-reduced-motion: reduce)')
  const bindings=[], animations=new Set()
  let state=null, timer=null, swallowClickUntil=0, active=true

  function element(parent,tag,className='',text=''){
    const node=doc.createElement(tag)
    node.className=className
    node.textContent=text
    if(tag==='button') node.type='button'
    parent.append(node)
    return node
  }
  function listen(target,type,handler,capture=false){
    target.addEventListener(type,handler,capture)
    bindings.push([target,type,handler,capture])
  }
  function animate(node,frames,duration){
    if(reduced.matches || !node.animate) return
    const animation=node.animate(frames,{duration,easing:'ease-out'})
    animations.add(animation)
    animation.onfinish=animation.oncancel=()=>animations.delete(animation)
  }
  const pulse=node=>animate(node,[{transform:'scale(1)'},{transform:'scale(1.06)'},{transform:'scale(1)'}],220)
  const style=element(root,'style')
  style.textContent=CSS
  const layer=element(root,'div','cl005')
  const entry=element(layer,'button','cl005-entry')
  entry.setAttribute('aria-haspopup','dialog')
  const entryCoins=element(entry,'span','cl005-coins cl005-gold')
  element(entry,'span','cl005-tag','商店')
  const toasts=element(layer,'div','cl005-toasts')
  toasts.setAttribute('role','status')
  const rewardToast=element(toasts,'div','cl005-toast cl005-gold')
  const noteToast=element(toasts,'div','cl005-toast cl005-note')
  rewardToast.hidden=true
  const overlay=element(layer,'div','cl005-overlay')
  const dialog=element(overlay,'div','cl005-dialog')
  dialog.setAttribute('role','dialog')
  dialog.setAttribute('aria-modal','true')
  dialog.setAttribute('aria-label','升級商店')
  const head=element(dialog,'div','cl005-head')
  element(head,'h2','cl005-title','升級商店')
  const balance=element(head,'div','cl005-balance cl005-gold')
  const close=element(head,'button','cl005-close','關閉')
  const body=element(dialog,'div','cl005-body')
  const notice=element(body,'p','cl005-notice')
  notice.setAttribute('role','status')
  const grid=element(body,'div','cl005-grid')
  const cards=new Map(KEYS.map(key=>{
    const card=element(grid,'div','cl005-card')
    const top=element(card,'div','cl005-row')
    const name=element(top,'span','cl005-name')
    const level=element(top,'span','cl005-gold')
    const effect=element(card,'div','cl005-row')
    const current=element(effect,'span')
    const next=element(effect,'span','cl005-next')
    const buy=element(card,'button','cl005-buy')
    listen(buy,'click',()=>{
      if(state.open && buy.getAttribute('aria-disabled')!=='true') actions.buy(key)
    })
    return [key,{card,name,level,current,next,buy,shownLevel:null}]
  }))
  function hideReward(){
    view.clearTimeout(timer)
    rewardToast.hidden=true
  }
  function showReward(reward){
    if(!reward || reward.round<=(shownRounds.get(root)??0)) return
    shownRounds.set(root,reward.round)
    if(state.open || !(reward.coins>0)) return
    hideReward()
    rewardToast.textContent='第 '+reward.round+' 回合 金幣 +'+reward.coins
    rewardToast.hidden=false
    animate(rewardToast,[{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],220)
    pulse(entry)
    timer=view.setTimeout(hideReward,1500)
  }
  function update(next){
    if(!active || !next) return
    const wasOpen=state?.open===true
    state=next
    const open=next.open===true
    entryCoins.textContent=balance.textContent='金幣 '+next.coins
    entry.setAttribute('aria-label','金幣 '+next.coins+'，開啟升級商店')
    entry.setAttribute('aria-expanded',String(open))
    notice.textContent=noteToast.textContent=next.notice??''
    notice.hidden=noteToast.hidden=!next.notice
    for(const [key,r] of cards){
      const item=next.items.find(i=>i.key===key)
      r.card.hidden=!item
      if(!item) continue
      const maxed=item.cost===null
      r.name.textContent=item.label
      r.level.textContent='Lv.'+item.level+' / '+item.maxLevel
      r.current.textContent='目前 '+item.current
      r.next.textContent=maxed?'已達最高效果':'下級 '+item.next
      const label=maxed?'已滿級':item.affordable?'升級 · '+item.cost+' 金幣':'金幣不足 · 需 '+item.cost
      r.buy.textContent=label
      r.buy.setAttribute('aria-disabled',String(maxed || !item.affordable))
      r.buy.setAttribute('aria-label',item.label+'，'+label)
      if(open && r.shownLevel!==null && item.level>r.shownLevel) pulse(r.card)
      r.shownLevel=item.level
    }
    overlay.hidden=!open
    entry.hidden=toasts.hidden=open
    if(open){
      hideReward()
      if(!wasOpen){
        body.scrollTop=0
        animate(dialog,[{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],180)
        close.focus({preventScroll:true})
      }
    } else if(wasOpen) entry.focus({preventScroll:true})
    showReward(next.reward)
  }
  listen(entry,'click',e=>{
    if(e.detail && view.performance.now()<swallowClickUntil) return
    if(!state.open) actions.open()
  })
  listen(entry,'pointerup',e=>{
    if(e.pointerType!=='touch'||e.isPrimary||state.open) return
    const r=entry.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) return
    swallowClickUntil=view.performance.now()+500
    actions.open()
  })
  listen(close,'click',()=>{if(state.open) actions.close()})
  listen(layer,'contextmenu',e=>e.preventDefault())
  listen(doc,'keydown',e=>{
    if(!state.open) return
    e.stopPropagation()
    if(e.key==='Escape'){
      e.preventDefault()
      if(!e.repeat) actions.close()
    } else if(e.key==='Tab'){
      e.preventDefault()
      const list=[close,...[...cards.values()].filter(r=>!r.card.hidden).map(r=>r.buy)]
      const index=list.indexOf(doc.activeElement)
      list[index<0?0:(index+(e.shiftKey?-1:1)+list.length)%list.length].focus()
    } else if(e.repeat && (e.key==='Enter'||e.key===' ')) e.preventDefault()
  },true)
  function cleanup(){
    if(!active) return
    active=false
    hideReward()
    for(const [target,type,handler,capture] of bindings) target.removeEventListener(type,handler,capture)
    for(const animation of animations) animation.cancel()
    animations.clear()
    layer.remove()
    style.remove()
    root.style.pointerEvents=previous
    mounted.delete(root)
  }
  root.style.pointerEvents='none'
  mounted.set(root,cleanup)
  update(initial)
  return {update,cleanup}
}
