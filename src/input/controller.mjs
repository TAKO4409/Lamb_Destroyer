// Screen axes: right +x, down +y. Camera pointer belongs to the scene.
export function createController(normalizeMovement, target = window) {
  const keys = new Set()
  let stick = [0, 0]
  let pending = false
  function reset() {
    keys.clear()
    stick = [0, 0]
    pending = false
  }
  function press(e) {
    if (e.ctrlKey || e.altKey || e.metaKey || e.target?.closest?.('input,textarea,button,[contenteditable]')) return
    if (e.code === 'Space') {
      e.preventDefault()
      if (!e.repeat) pending = true
    }
    keys.add(e.code)
  }
  const release = e => keys.delete(e.code)
  function onVisibility() {
    if (target.document.visibilityState === 'hidden') reset()
  }
  const bindings = [[target,'keydown',press], [target,'keyup',release],
    [target,'blur',reset], [target.document,'visibilitychange',onVisibility]]
  for (const [obj,type,fn] of bindings) obj.addEventListener(type,fn)
  return {
    move(x,y) { stick = [x,y] },
    ram() { pending = true },
    reset,
    read() {
      const x = keys.has('KeyD') - keys.has('KeyA')
      const y = keys.has('KeyS') - keys.has('KeyW')
      const vector = x || y ? normalizeMovement(x,y,0) : normalizeMovement(...stick,0.12)
      const ram = pending
      pending = false
      return { ...vector, ram, sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') }
    },
    dispose() {
      reset()
      for (const [obj,type,fn] of bindings) obj.removeEventListener(type,fn)
    }
  }
}
