// Screen axes: right +x, down +y. Camera pointer belongs to the scene.
export function createController(normalizeMovement, target = window, clock = () => performance.now()) {
  const keys = new Set()
  let stick = [0, 0]
  let toggle=false
  let pending = false
  let owner=null, began=0, lastCharge=0
  // Reserve the first 120 ms for taps. Full power at 920 ms.
  const strength=()=>Math.max(0,Math.min(1,(clock()-began-120)/800))
  function begin(source){
    if(owner!==null || pending) return
    owner=source
    began=clock()
  }
  function finish(source,fire){
    if(owner!==source) return
    if(fire){
      lastCharge=strength()
      pending=true
    }
    owner=null
  }
  function reset() {
    owner=null
    lastCharge=0
    toggle=false
    keys.clear()
    stick = [0, 0]
    pending = false
  }
  function press(e) {
    if (e.ctrlKey || e.altKey || e.metaKey || e.target?.closest?.('input,textarea,select,[contenteditable]')) return
    if (e.code === 'Space') {
      if (e.target?.closest?.('button')) return
      e.preventDefault()
      if (!e.repeat) begin('key')
    }
    if(!e.repeat && (e.code==='ShiftLeft'||e.code==='ShiftRight')) toggle=!toggle
    keys.add(e.code)
  }
  function release(e){
    keys.delete(e.code)
    if(e.code==='Space') finish('key',true)
  }
  function onVisibility() {
    if (target.document.visibilityState === 'hidden') reset()
  }
  const bindings = [[target,'keydown',press], [target,'keyup',release],
    [target,'blur',reset], [target.document,'visibilitychange',onVisibility]]
  for (const [obj,type,fn] of bindings) obj.addEventListener(type,fn)
  return {
    toggleRun(){toggle=!toggle},
    move(x,y) { stick = [x,y] },
    ram() { if(owner===null){ lastCharge=0; pending=true } },
    hold() { begin('touch') },
    release(fire) { finish('touch',fire) },
    cancelCharge() { owner=null; pending=false },
    get charging() { return owner!==null },
    get charge() { return owner===null ? lastCharge : strength() },
    reset,
    read() {
      const x = keys.has('KeyD') - keys.has('KeyA')
      const y = keys.has('KeyS') - keys.has('KeyW')
      const vector = x || y ? normalizeMovement(x,y,0) : normalizeMovement(...stick,0.12)
      const ram = pending
      pending = false
      const toggleRun=toggle
      toggle=false
      return {...vector,ram,toggleRun}
    },
    dispose() {
      reset()
      for (const [obj,type,fn] of bindings) obj.removeEventListener(type,fn)
    }
  }
}
