// Active only while gameplay controls are mounted. Never change the user's viewport meta.
export function guardPlay(canvas, onRecovery, clearDrag) {
  const doc=canvas.ownerDocument, view=doc.defaultView, vv=view.visualViewport
  const off=[]
  function listen(target,type,fn,options=false){
    target.addEventListener(type,fn,options)
    off.push(()=>target.removeEventListener(type,fn,options))
  }
  const layer=doc.createElement('div')
  layer.className='zoom-recovery'
  layer.hidden=true
  layer.setAttribute('role','status')
  const label=doc.createElement('span')
  const resume=doc.createElement('button')
  resume.type='button'
  resume.textContent='維持縮放繼續'
  layer.append(label,resume)
  doc.body.append(layer)
  doc.body.classList.add('lamb-playing')
  let raf=0, recovering=false, dismissed=false
  function recover(next){
    if(next===recovering) return
    recovering=next
    layer.hidden=!next
    onRecovery(next)
  }
  function measure(){
    raf=0
    const {scale,offsetLeft:x,offsetTop:y,width,height}=vv
    if(!width || !height) return
    const zoom=scale>1.01
    if(!zoom) dismissed=false
    if(!zoom && (view.scrollX || view.scrollY)) view.scrollTo(0,0)
    // Report the visual viewport independently of the layout viewport and camera.
    canvas.dataset.viewport=JSON.stringify({scale,x,y,width,height})
    if(zoom && !dismissed){
      layer.style.transform='translate('+x+'px,'+y+'px) scale('+(1/scale)+')'
      layer.style.width=width*scale+'px'
      layer.style.height=height*scale+'px'
      label.textContent='遊戲已暫停 · 畫面 '+Math.round(scale*100)+'%｜請用雙指捏合縮回原大小'
    }
    recover(zoom && !dismissed)
  }
  function schedule(){
    if(!raf) raf=view.requestAnimationFrame(measure)
  }
  if(vv){
    for(const type of ['scroll','resize']) listen(vv,type,schedule)
    for(const type of ['pageshow','orientationchange','resize','scroll']) listen(view,type,schedule)
    listen(doc,'visibilitychange',schedule)
    listen(resume,'click',()=>{dismissed=true;recover(false)})
    schedule()
  }
  listen(view,'pointerdown',e=>{
    if(e.pointerType==='touch' && e.isPrimary) clearDrag()
  },true)
  const surface='canvas,#hud,#controls,.cl004,.cl005-entry,.cl008-gear'
  function guard(e){
    if(recovering || !e.cancelable || e.touches?.length<2) return
    const targets=e.touches?Array.from(e.touches,t=>t.target):[e.target]
    if(targets.some(t=>t?.closest?.(surface)) || (!e.touches && (e.target===doc || e.target===doc.body))) e.preventDefault()
  }
  for(const type of ['touchstart','touchmove','gesturestart','gesturechange'])
    listen(doc,type,guard,{capture:true,passive:false})
  return ()=>{
    for(const remove of off) remove()
    view.cancelAnimationFrame(raf)
    layer.remove()
    doc.body.classList.remove('lamb-playing')
    delete canvas.dataset.viewport
  }
}
