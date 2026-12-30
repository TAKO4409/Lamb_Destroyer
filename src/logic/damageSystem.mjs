/** 單次碰撞，回傳剩餘耐久、實扣值與本次摧毀事件。 */
export function resolveDamage(params) {
  const {hp, minLevel, powerLevel, speed} = params ?? {}
  if (!Number.isSafeInteger(hp) || hp < 0 ||
      !Number.isSafeInteger(minLevel) || minLevel <= 0 ||
      !Number.isSafeInteger(powerLevel) || powerLevel <= 0 ||
      !Number.isFinite(speed) || speed < 0) {
    throw new RangeError('Invalid input to resolveDamage')
  }
  if (hp === 0) return {hpAfter:0, damage:0, destroyedNow:false}
  const baseDamage = Math.floor(speed * 2 * powerLevel)
  const floorHp = powerLevel >= minLevel ? 0 : 1
  const hpAfter = Math.max(floorHp, hp - baseDamage)
  return {hpAfter, damage:hp-hpAfter, destroyedNow:hpAfter===0}
}
