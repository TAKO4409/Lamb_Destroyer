// One audio graph per page. Unlock only from a user gesture.
export function createMusic(){
  let ctx, gain, source, loading, volume=0, closed=false
  function sync(){
    if(!ctx || closed) return
    gain.gain.setTargetAtTime(volume/100,ctx.currentTime,.02)
    const playing=volume>0 && !document.hidden
    if(playing) ctx.resume().catch(()=>{})
    else ctx.suspend().catch(()=>{})
  }
  function set(value){
    if(closed) return
    volume=value
    if(!ctx && volume){
      const Audio=window.AudioContext||window.webkitAudioContext
      if(!Audio) return
      try{
        ctx=new Audio()
        gain=ctx.createGain()
        gain.gain.value=volume/100
        gain.connect(ctx.destination)
      }catch{ctx=null;return}
    }
    sync()
    if(!ctx || !volume || loading || source) return
    loading=fetch(new URL('../assets/audio/pasture.mp3',import.meta.url))
      .then(r=>{if(!r.ok) throw Error('audio');return r.arrayBuffer()})
      .then(data=>ctx.decodeAudioData(data))
      .then(buffer=>{
        if(closed) return
        source=ctx.createBufferSource()
        source.buffer=buffer
        source.loop=true
        source.connect(gain)
        source.start()
      }).catch(()=>{loading=null})
  }
  document.addEventListener('visibilitychange',sync)
  return {set,dispose(){
    closed=true
    document.removeEventListener('visibilitychange',sync)
    source?.stop()
    ctx?.close().catch(()=>{})
  }}
}
