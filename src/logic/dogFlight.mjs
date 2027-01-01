import {FARM_OBJECTS} from './farmObjects.mjs?v=gm015r1'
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

// DS-011. Ten upgrades cost 7,933 coins in total.
export const MAX_DOG_HP_LEVEL = 11
const DOG_HP_BASE = 100
const DOG_HP_STEP = 10
const DOG_HP_COST_BASE = 70
const DOG_HP_COST_GROWTH = 1.5

function assertDogHpLevel(level) {
  if (!Number.isSafeInteger(level) || level < 1 || level > MAX_DOG_HP_LEVEL) {
    throw new RangeError('Invalid dog HP level')
  }
}

export function getMaxDogHp(level) {
  assertDogHpLevel(level)
  return DOG_HP_BASE + DOG_HP_STEP * (level - 1)
}

export function getDogHpCost(level) {
  assertDogHpLevel(level)
  if (level === MAX_DOG_HP_LEVEL) return null
  const raw = DOG_HP_COST_BASE * Math.pow(DOG_HP_COST_GROWTH, level - 1)
  const cost = Math.round(raw)
  if (!Number.isSafeInteger(cost) || cost <= 0) throw new RangeError('dog hp cost overflow')
  return cost
}

const IMPACT_COST = Object.freeze(Object.fromEntries(
  Object.entries(FARM_OBJECTS).map(([kind,item])=>[kind,item.impactCost])
))

export function applyDogHit(hp, event, maxHp = 100) {
  if (!Number.isSafeInteger(maxHp) || maxHp < 100 || maxHp > 200 || maxHp % 10 !== 0) {
    throw new RangeError('maxHp must be a multiple of 10 in [100, 200]')
  }
  if (!Number.isInteger(hp) || hp < 0 || hp > maxHp || !event || typeof event !== 'object') {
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

