// DS-006｜金幣與四項升級。每級加成以 Lv.1 為基準。
// speed 上限 24.7 m/s，50 ms 前進 1.235 m。force 上限 1.36 倍。
// 140、290 分逐回合入帳 18、37 枚。290 分包含破壞分。
// power 共需 840 枚。若無加成、每輪純飛行 140 分，需 47 輪。
// 首次價格依序 60、50、120、80，較高的 power 價格用來延後高分物件解鎖。
export const MAX_LEVELS = Object.freeze({
  speed: 4, force: 4, power: 4, income: 4,
})
const KEYS = Object.freeze(['speed','force','power','income'])
const COST_CONFIG = Object.freeze({
  speed: Object.freeze({base:60,growth:1.6}),
  force: Object.freeze({base:50,growth:1.6}),
  power: Object.freeze({base:120,growth:2.0}),
  income: Object.freeze({base:80,growth:1.7}),
})
const SPEED_STEP = 0.1
const FORCE_STEP = 0.12
const INCOME_STEP = 0.25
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
  return {dashSpeed,distanceMultiplier,powerLevel,incomeMultiplier}
}

export function getReward(score,incomeLevel) {
  if (!isSafeNonNegativeInt(score)) throw new RangeError('invalid score')
  if (!isSafePositiveInt(incomeLevel) || incomeLevel > MAX_LEVELS.income) throw new RangeError('invalid incomeLevel')
  if (score === 0) return 0
  const baseCoins = Math.floor(score / 8) + 1
  const multiplier = 1 + INCOME_STEP * (incomeLevel - 1)
  const reward = Math.floor(baseCoins * multiplier)
  if (!isSafeNonNegativeInt(reward)) throw new RangeError('reward overflow')
  return reward
}

export function getUpgradeCost(key,level) {
  assertKey(key)
  if (!isSafePositiveInt(level) || level > MAX_LEVELS[key]) throw new RangeError('invalid level')
  if (level === MAX_LEVELS[key]) return null
  const {base,growth} = COST_CONFIG[key]
  const raw = base * Math.pow(growth,level - 1)
  const cost = Math.round(raw)
  if (!isSafePositiveInt(cost)) throw new RangeError('upgrade cost overflow')
  return cost
}

function cloneLevels({speed,force,power,income}) {
  return {speed,force,power,income}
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
