import {FARM_OBJECTS} from './farmObjects.mjs?v=gm015r1'
const OBJECT_POINTS = Object.freeze(Object.fromEntries(
  Object.entries(FARM_OBJECTS).map(([kind,item])=>[kind,item.points])
))

function getMultiplier(count) {
  if (count <= 2) return 1
  if (count <= 4) return 1.5
  if (count <= 7) return 2
  return 3
}

/** Score a single flight, including reflected horizontal travel. */
export function scoreRound(params) {
  const { distance, destroyed } = params ?? {}
  if (!Number.isFinite(distance) || distance < 0) {
    throw new RangeError('distance must be a non-negative finite number')
  }
  if (!Array.isArray(destroyed)) throw new RangeError('destroyed must be an array')

  const seen = new Map()
  for (const item of destroyed) {
    if (!item || typeof item !== 'object' || !Number.isSafeInteger(item.id) ||
        item.id < 0 || typeof item.kind !== 'string' || !Object.hasOwn(OBJECT_POINTS, item.kind)) {
      throw new RangeError('invalid destroyed object entry')
    }
    if (seen.has(item.id)) {
      if (seen.get(item.id) !== item.kind) throw new RangeError('conflicting kind for id ' + item.id)
      continue
    }
    seen.set(item.id, item.kind)
  }
  const distancePoints = distance * 10
  let destructionPoints = 0
  for (const kind of seen.values()) destructionPoints += OBJECT_POINTS[kind]

  const count = seen.size
  const multiplier = getMultiplier(count)
  const score = Math.round((distancePoints + destructionPoints) * multiplier)
  if (!Number.isSafeInteger(score)) throw new RangeError('final score is not a safe integer')
  return {distancePoints, destructionPoints, count, multiplier, score}
}

