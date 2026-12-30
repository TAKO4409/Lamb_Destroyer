/** DS-003. Units: metres, seconds and HP. */
export function getLaunch(charge) {
  if (!Number.isFinite(charge)) throw new RangeError('Invalid charge')
  const c = Math.min(1, Math.max(0, charge))
  return {
    distance: 4 + 10 * c,
    duration: 0.6 + 0.8 * c,
    peak: 0.45 + 0.8 * c,
    ramCost: 5 + Math.round(10 * c)
  }
}

export function sampleFlight(launch, elapsed) {
  if (!launch || typeof launch !== 'object' ||
      ![launch.distance, launch.duration, launch.peak, launch.ramCost].every(v=>Number.isFinite(v) && v>0) ||
      !Number.isInteger(launch.ramCost) || !Number.isFinite(elapsed)) {
    throw new RangeError('Invalid trajectory')
  }
  const u = Math.min(1, Math.max(0, elapsed / launch.duration))
  return {distance: launch.distance * u, height: launch.peak * (4 * u * (1-u))}
}

const IMPACT_COST = Object.freeze({crate:2, barrel:3, fence:5, rock:10, car:15, house:20})

export function applyDogHit(hp, event) {
  if (!Number.isInteger(hp) || hp < 0 || hp > 100 || !event || typeof event !== 'object') {
    throw new RangeError('Invalid HP or event')
  }
  let cost
  if (event.type === 'ram') {
    cost = getLaunch(event.charge).ramCost
  } else if (event.type === 'impact') {
    if (typeof event.kind !== 'string' || !Object.hasOwn(IMPACT_COST,event.kind)) {
      throw new RangeError('Unknown impact kind')
    }
    cost = IMPACT_COST[event.kind]
  } else if (event.type === 'land') {
    cost = 0
  } else throw new RangeError('Unknown event')
  const hpAfter = Math.max(0,hp-cost)
  return {hpAfter, hpLost:hp-hpAfter, depleted:hpAfter===0}
}
