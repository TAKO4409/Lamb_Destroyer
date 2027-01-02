const key='lamb.preview.gm018.settings.v1'
export function normalize(s){
  return {
    quality:['low','medium','high'].includes(s?.quality)?s.quality:'medium',
    mode:['first','back','overhead'].includes(s?.mode)?s.mode:'back',
    sensitivity:Number.isFinite(s?.sensitivity)&&s.sensitivity>=.5&&s.sensitivity<=2?s.sensitivity:1,
    volume:Number.isInteger(s?.volume)&&s.volume>=0&&s.volume<=100?s.volume:70
  }
}
export function readSettings(){
  try{return normalize(JSON.parse(localStorage.getItem(key)))}catch{return normalize()}
}
export function saveSettings(s){
  try{localStorage.setItem(key,JSON.stringify(normalize(s)));return true}catch{return false}
}
