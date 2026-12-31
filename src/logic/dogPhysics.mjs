// DS-005. Horizontal velocity in m/s, deceleration in m/s².
export const PHYSICS = Object.freeze({
  wallRestitution: 0.6,
  objectRestitution: 0.5,
  tangentRetention: 0.9,
  landingRetention: 0.6,
  groundDeceleration: 20,
})

function assertFiniteComponent(value, name) {
  if (!Number.isFinite(value)) throw new RangeError(name+' must be finite')
}

function assertUnitCoefficient(value, name) {
  if (!Number.isFinite(value) || value < 0 || value > 1)
    throw new RangeError(name+' must be in [0, 1]')
}

function assertVelocity(velocity, name) {
  if (!velocity || typeof velocity !== 'object') throw new RangeError(name)
  assertFiniteComponent(velocity.x, name+'.x')
  assertFiniteComponent(velocity.z, name+'.z')
}

function assertResultFinite(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) throw new RangeError('non-finite result')
}

const VALID_AXES = new Set(['x','z'])

export function reflectVelocity(velocity, axes, restitution, tangentRetention) {
  assertVelocity(velocity,'velocity')
  assertUnitCoefficient(restitution,'restitution')
  assertUnitCoefficient(tangentRetention,'tangentRetention')
  if (!Array.isArray(axes) || axes.length === 0 || axes.length > 2) throw new RangeError('axes')
  const seen = new Set()
  for (const axis of axes) {
    if (!VALID_AXES.has(axis) || seen.has(axis)) throw new RangeError('invalid or duplicate axis')
    seen.add(axis)
  }
  const x = seen.has('x') ? -velocity.x * restitution : velocity.x * tangentRetention
  const z = seen.has('z') ? -velocity.z * restitution : velocity.z * tangentRetention
  assertResultFinite(x,z)
  return {x,z}
}

export function beginSlide(velocity, retention) {
  assertVelocity(velocity,'velocity')
  assertUnitCoefficient(retention,'retention')
  const x = velocity.x * retention
  const z = velocity.z * retention
  assertResultFinite(x,z)
  return {x,z}
}

export function stepSlide(velocity, dt, deceleration) {
  assertVelocity(velocity,'velocity')
  if (!Number.isFinite(dt) || dt < 0) throw new RangeError('dt')
  if (!Number.isFinite(deceleration) || deceleration <= 0) throw new RangeError('deceleration')
  const speed = Math.hypot(velocity.x,velocity.z)
  assertFiniteComponent(speed,'speed')
  if (speed === 0 || dt === 0) {
    return {dx:0,dz:0,vx:velocity.x,vz:velocity.z,elapsed:0,stopped:speed===0}
  }
  const dirX = velocity.x / speed
  const dirZ = velocity.z / speed
  const stopTime = speed / deceleration
  const elapsed = Math.min(dt,stopTime)
  const remainingSpeed = dt >= stopTime ? 0 : Math.max(0,speed-deceleration*elapsed)
  const distance = (speed+remainingSpeed)*0.5*elapsed
  const dx = dirX*distance, dz = dirZ*distance
  const vx = dirX*remainingSpeed, vz = dirZ*remainingSpeed
  assertResultFinite(dx,dz)
  assertResultFinite(vx,vz)
  const stopped = remainingSpeed <= 0
  return {dx,dz,vx:stopped?0:vx,vz:stopped?0:vz,elapsed,stopped}
}
