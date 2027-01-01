import {FARM_OBJECTS} from './farmObjects.mjs?v=gm017r1'
// DS-011. Reference damage at 10 m/s: 300, 831, 2583 at levels 1, 10, 20.
// The 19 rounded prices total 51,165 coins. No minimum object level.
export const MAX_POWER_LEVEL = 20

export const TARGET_HP = Object.freeze(Object.fromEntries(
  Object.entries(FARM_OBJECTS).map(([kind,item])=>[kind,item.hp])
))

const POWER_BASE_MULTIPLIER = 1.0
const POWER_MULTIPLIER_STEP = 0.12
const BASE_DAMAGE_FACTOR = 30
const MIN_SPEED_THRESHOLD = 1.0
const COST_BASE = 60
const COST_GROWTH = 1.35

function assertPowerLevel(powerLevel) {
  if (!Number.isSafeInteger(powerLevel) || powerLevel < 1 || powerLevel > MAX_POWER_LEVEL) {
    throw new RangeError('powerLevel must be a safe integer in [1, 20]')
  }
}

export function getPowerMultiplier(level) {
  assertPowerLevel(level)
  return POWER_BASE_MULTIPLIER * Math.pow(1 + POWER_MULTIPLIER_STEP, level - 1)
}

export function getPowerCost(level) {
  assertPowerLevel(level)
  if (level === MAX_POWER_LEVEL) return null
  const raw = COST_BASE * Math.pow(COST_GROWTH, level - 1)
  const cost = Math.round(raw)
  if (!Number.isSafeInteger(cost) || cost <= 0) throw new RangeError('power cost overflow')
  return cost
}

export function resolveDamage(params) {
  const {hp, powerLevel, speed} = params ?? {}
  if (!Number.isSafeInteger(hp) || hp < 0) throw new RangeError('invalid hp')
  assertPowerLevel(powerLevel)
  if (!Number.isFinite(speed) || speed < 0) throw new RangeError('invalid speed')
  if (hp === 0 || speed < MIN_SPEED_THRESHOLD) {
    return {hpAfter:hp, damage:0, destroyedNow:false}
  }
  const multiplier = getPowerMultiplier(powerLevel)
  const rawDamage = Math.floor(speed * BASE_DAMAGE_FACTOR * multiplier)
  const effectiveDamage = Math.max(1, rawDamage)
  const damage = Math.min(hp, effectiveDamage)
  const hpAfter = hp - damage
  return {hpAfter, damage, destroyedNow:hpAfter===0}
}

