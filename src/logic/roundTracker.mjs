// One tracker per map. A round starts only after an actual ram.
export function createRoundTracker(targets, scoreRound) {
  const required=new Set(targets.filter(t=>t.requiredForClear!==false).map(t=>t.id))
  const kinds = new Map(targets.map(t => [t.id, t.kind]))
  const cleared = new Set(targets.filter(t => t.hp === 0).map(t => t.id))
  let active = null
  let totalScore = 0
  let rounds = 0
  return {
    begin() {
      if (active) throw new Error('Flight already in progress')
      const current = {distance:0, destroyed:new Map()}
      active = current
      return {
        recordDistance(metres) {
          if (active !== current) return
          if (!Number.isFinite(metres) || metres < 0) throw new RangeError('Invalid distance')
          current.distance += metres
        },
        recordHit({id,destroyedNow}) {
          if (active !== current || destroyedNow !== true || cleared.has(id) || !kinds.has(id)) return
          current.destroyed.set(id, {id,kind:kinds.get(id)})
        },
        finish() {
          if (active !== current) return null
          const result = scoreRound({distance:current.distance, destroyed:[...current.destroyed.values()]})
          if (!Number.isSafeInteger(result?.score) || result.score < 0) throw new RangeError('Invalid score')
          active = null
          for (const id of current.destroyed.keys()) cleared.add(id)
          totalScore += result.score
          rounds++
          return {...result, rounds,totalScore,cleared:[...required].filter(id=>cleared.has(id)).length,total:required.size}
        }
      }
    }
  }
}

