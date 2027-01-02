const transitions = {
  loading: { ready: 'explore', fail: 'error' },
  explore: { hit: 'flight', cashOut: 'cleared' },
  flight: { landed: 'settle' },
  settle: { practiceNext: 'explore' },
  cleared: { restart: 'explore' },
  error: { retry: 'loading' }
}

export function advance(state, event, remaining) {
  if (state === 'settle' && event === 'finish') {
    if (!Number.isSafeInteger(remaining) || remaining < 0) {
      throw new RangeError('Missing or invalid destructible count')
    }
    return remaining === 0 ? 'cleared' : 'explore'
  }
  const next = transitions[state]
  return next && Object.hasOwn(next, event) ? next[event] : state
}

