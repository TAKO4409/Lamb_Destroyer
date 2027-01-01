import {MAX_POWER_LEVEL,getPowerCost,getPowerMultiplier} from './damageSystem.mjs?v=gm017r1'
import {MAX_STAMINA_LEVEL,getMaxStamina,getStaminaCost} from './stamina.mjs?v=gm017r1'
const DESTROY_DIVISOR = 25
const MILLS_PER_COIN = 1000
const INCOME_STEP_MILLS = 30
const INCOME_BASE_MILLS = 1000
import {MAX_DOG_HP_LEVEL,getMaxDogHp,getDogHpCost} from './dogFlight.mjs?v=gm017r1'

export const MAX_LEVELS = Object.freeze({
  speed: 4, force: 4, power: MAX_POWER_LEVEL, income: 10, stamina: MAX_STAMINA_LEVEL, dogHp: MAX_DOG_HP_LEVEL,
})
const KEYS = Object.freeze(['speed','force','power','income','stamina','dogHp'])
const COST_CONFIG = Object.freeze({
  speed: Object.freeze({base:60,growth:1.6}),
  force: Object.freeze({base:50,growth:1.6}),
  income: Object.freeze({base:60,growth:1.35}),
})
const SPEED_STEP = 0.1
const FORCE_STEP = 0.12
const INCOME_STEP = 0.03
const BASE_DASH_SPEED = 19

function isSafePositiveInt(value) {
  return Number.isSafeInteger(value) && value >= 1
}
function isSafeNonNegativeInt(value) {
  return Number.isSafeInteger(value) && value >= 0
}
function assertLevels(levels) {
  if (!levels || typeof levels !== 'object' || Array.isArray(levels)) throw new RangeError('invalid levels')
  for (const key of KEYS) {
    if (!Object.prototype.hasOwnProperty.call(levels,key) ||
        !isSafePositiveInt(levels[key]) || levels[key] > MAX_LEVELS[key]) {
      throw new RangeError('invalid level for '+key)
    }
  }
}
function assertKey(key) {
  if (!KEYS.includes(key)) throw new RangeError('invalid upgrade key')
}
function assertWallet(wallet) {
  if (!wallet || typeof wallet !== 'object' || Array.isArray(wallet) ||
      !Object.prototype.hasOwnProperty.call(wallet,'coins') ||
      !isSafeNonNegativeInt(wallet.coins) ||
      !Object.prototype.hasOwnProperty.call(wallet,'levels')) throw new RangeError('invalid wallet')
  assertLevels(wallet.levels)
}

export function getEffects(levels) {
  assertLevels(levels)
  const dashSpeed = BASE_DASH_SPEED * (1 + SPEED_STEP * (levels.speed - 1))
  const distanceMultiplier = 1 + FORCE_STEP * (levels.force - 1)
  const powerLevel = levels.power
  const incomeMultiplier = 1 + INCOME_STEP * (levels.income - 1)
  return {maxDogHp:getMaxDogHp(levels.dogHp),powerMultiplier:getPowerMultiplier(powerLevel),maxStamina:getMaxStamina(levels.stamina),dashSpeed,distanceMultiplier,powerLevel,incomeMultiplier}
}

function assertResult(result) {
  if (!result || typeof result !== 'object' || Array.isArray(result) ||
      !Object.prototype.hasOwnProperty.call(result,'distancePoints') ||
      !Object.prototype.hasOwnProperty.call(result,'destructionPoints') ||
      !Number.isFinite(result.distancePoints) || result.distancePoints < 0 ||
      !isSafeNonNegativeInt(result.destructionPoints)) throw new RangeError('invalid round points')
}

function assertIncomeLevel(level) {
  if (!isSafePositiveInt(level) || level > MAX_LEVELS.income) throw new RangeError('invalid income level')
}

export function settleReward(result, incomeLevel, carryMills = 0) {
  assertResult(result)
  assertIncomeLevel(incomeLevel)
  if (!isSafeNonNegativeInt(carryMills) || carryMills >= MILLS_PER_COIN) {
    throw new RangeError('carryMills must be a safe integer in [0, 999]')
  }
  const {distancePoints, destructionPoints} = result
  const flightCoins = 0 // Distance affects score only.
  const destroyBase = Math.floor(destructionPoints / DESTROY_DIVISOR)
  const incomeMills = INCOME_BASE_MILLS + INCOME_STEP_MILLS * (incomeLevel - 1)
  const destroyMillsProduct = destroyBase * incomeMills
  const totalMills = carryMills + destroyMillsProduct
  let destroyCoins, newCarryMills
  // A safe product can still cross MAX_SAFE_INTEGER when adding the saved carry.
  if (!Number.isSafeInteger(totalMills)) {
    const bigTotal = BigInt(carryMills) + BigInt(destroyBase) * BigInt(incomeMills)
    const bigCoins = bigTotal / BigInt(MILLS_PER_COIN)
    const bigCarry = bigTotal - bigCoins * BigInt(MILLS_PER_COIN)
    if (bigCoins > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('reward overflow')
    destroyCoins = Number(bigCoins)
    newCarryMills = Number(bigCarry)
  } else {
    destroyCoins = Math.floor(totalMills / MILLS_PER_COIN)
    newCarryMills = totalMills - destroyCoins * MILLS_PER_COIN
  }
  const coins = flightCoins + destroyCoins
  if (!isSafeNonNegativeInt(coins) || !isSafeNonNegativeInt(newCarryMills) || newCarryMills>=1000) {
    throw new RangeError('reward overflow')
  }
  return {coins,carryMills:newCarryMills,flightCoins,destroyCoins}
}

export function getReward(result,incomeLevel) {
  return settleReward(result,incomeLevel,0).coins
}

export function getUpgradeCost(key,level) {
  assertKey(key)
  if (!isSafePositiveInt(level) || level > MAX_LEVELS[key]) throw new RangeError('invalid level')
  if (level === MAX_LEVELS[key]) return null
  if(key==='dogHp') return getDogHpCost(level)
  if(key==='power') return getPowerCost(level)
  if(key==='stamina') return getStaminaCost(level)
  const {base,growth} = COST_CONFIG[key]
  const raw = base * Math.pow(growth,level - 1)
  const cost = Math.round(raw)
  if (!isSafePositiveInt(cost)) throw new RangeError('upgrade cost overflow')
  return cost
}

function cloneLevels({speed,force,power,income,stamina,dogHp}) {
  return {speed,force,power,income,stamina,dogHp}
}

export function buyUpgrade(wallet,key) {
  assertWallet(wallet)
  assertKey(key)
  const level = wallet.levels[key]
  const copy = {coins:wallet.coins,levels:cloneLevels(wallet.levels)}
  if (level >= MAX_LEVELS[key]) {
    return {ok:false,reason:'MAX_LEVEL',cost:null,wallet:copy}
  }
  const cost = getUpgradeCost(key,level)
  if (wallet.coins < cost) {
    return {ok:false,reason:'INSUFFICIENT_COINS',cost,wallet:copy}
  }
  copy.levels[key] = level + 1
  copy.coins -= cost
  return {ok:true,reason:null,cost,wallet:copy}
}

