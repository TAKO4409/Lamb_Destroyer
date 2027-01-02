// DS-009. Seconds, stamina points and integer coin costs.
export const MAX_STAMINA_LEVEL=5
const CAP_BASE=100, CAP_STEP=25, COST_BASE=80, COST_GROWTH=1.6
const RUN_COST_PER_SEC=5, WALK_RECOVER_PER_SEC=8, IDLE_RECOVER_PER_SEC=12
const MIN_RUN_START=15, RAM_BASE=10, RAM_CHARGE_SCALE=30
const PHASES=['explore','charge','dash','flight','settle','paused']

function assertLevel(level){
  if(!Number.isSafeInteger(level)||level<1||level>MAX_STAMINA_LEVEL) throw new RangeError('invalid stamina level')
}
function assertCharge(charge){
  if(!Number.isFinite(charge)||charge<0||charge>1) throw new RangeError('invalid charge')
}
function assertCurrent(current,level){
  const cap=getMaxStamina(level)
  if(!Number.isFinite(current)||current<0||current>cap) throw new RangeError('invalid stamina')
}
export function getMaxStamina(level){
  assertLevel(level)
  return CAP_BASE+CAP_STEP*(level-1)
}
export function getStaminaCost(level){
  assertLevel(level)
  if(level===MAX_STAMINA_LEVEL) return null
  const cost=Math.round(COST_BASE*Math.pow(COST_GROWTH,level-1))
  if(!Number.isSafeInteger(cost)||cost<=0) throw new RangeError('stamina cost overflow')
  return cost
}
export function canStartRun(current,level){
  assertCurrent(current,level)
  return current>=MIN_RUN_START
}
export function stepStamina(params){
  const {current,level,dt,running,moving,phase}=params??{}
  assertCurrent(current,level)
  if(!Number.isFinite(dt)||dt<0||typeof running!=='boolean'||typeof moving!=='boolean'||!PHASES.includes(phase))
    throw new RangeError('invalid stamina step')
  const cap=getMaxStamina(level)
  if(phase==='paused'||dt===0||phase==='charge'||phase==='dash') return {current,running}
  if(phase==='explore'){
    if(running&&moving){
      const next=current-RUN_COST_PER_SEC*dt
      if(next<=0) return {current:0,running:false}
      return {current:next,running}
    }
    const rate=moving?WALK_RECOVER_PER_SEC:IDLE_RECOVER_PER_SEC
    return {current:Math.min(cap,current+rate*dt),running}
  }
  return {current:Math.min(cap,current+IDLE_RECOVER_PER_SEC*dt),running}
}
export function getRamCost(charge){
  assertCharge(charge)
  return RAM_BASE+Math.round(RAM_CHARGE_SCALE*charge)
}
export function spendRam(params){
  const {current,level,charge}=params??{}
  assertCurrent(current,level)
  const cost=getRamCost(charge)
  if(current<cost) return {ok:false,current,cost}
  return {ok:true,current:current-cost,cost}
}
