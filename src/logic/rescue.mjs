// DS-012-R2. Search nearby rings before the bounded grid fallback.
import { HALF_SIZE } from './mapConfig.mjs?v=gm016r1';
import { occupied } from './destruction.mjs?v=gm016r1';

const ACTOR_RADIUS = 1.5;
const OTHER_ACTOR_MIN_DIST = 2.5;
const SEARCH_RINGS = 20;
const SEARCH_DIRECTIONS = 16;
const RING_STEP = 1.0;
const ESCAPE_DEPTH = 3;
const ESCAPE_WIDTH = 1.5;
const MIN_RESCUE_DISTANCE = 1.0;
const GRID_STEP = 2;

function isFiniteNumber(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function assertActor(actor) {
  if (actor !== 'sheep' && actor !== 'dog') {
    throw new RangeError(`invalid actor: ${String(actor)}`);
  }
}

function assertPosition(pos, name) {
  if (pos === null || typeof pos !== 'object') {
    throw new RangeError(`${name} must be an object with finite x,z`);
  }
  if (!isFiniteNumber(pos.x) || !isFiniteNumber(pos.z)) {
    throw new RangeError(`${name} must have finite x and z`);
  }
}

function assertTargets(targets) {
  if (!Array.isArray(targets)) throw new RangeError('targets must be an array');
  for (const t of targets) {
    if (t === null || typeof t !== 'object') throw new RangeError('target entry must be an object');
    if (typeof t.kind !== 'string') throw new RangeError('target.kind must be a string');
    if (!isFiniteNumber(t.x) || !isFiniteNumber(t.z) || !isFiniteNumber(t.w) ||
        !isFiniteNumber(t.d) || !isFiniteNumber(t.hp)) {
      throw new RangeError('target must have finite x,z,w,d,hp');
    }
  }
}

function activeTargets(targets) {
  return targets.filter((t) => t.hp > 0);
}

function withinBounds(x, z) {
  return Math.abs(x) <= HALF_SIZE - ACTOR_RADIUS && Math.abs(z) <= HALF_SIZE - ACTOR_RADIUS;
}

function overlapsTargets(x, z, active) {
  for (const t of active) {
    if (occupied(t, { x, z }, ACTOR_RADIUS)) return true;
  }
  return false;
}

function probeClear(probe, active) {
  if (Math.abs(probe.x) + probe.w / 2 > HALF_SIZE ||
      Math.abs(probe.z) + probe.d / 2 > HALF_SIZE) {
    return false;
  }
  for (const t of active) {
    const xGap = Math.abs(probe.x - t.x) - (probe.w / 2 + t.w);
    const zGap = Math.abs(probe.z - t.z) - (probe.d / 2 + t.d);
    if (xGap < 0 && zGap < 0) return false;
  }
  return true;
}

function hasEscapePath(x, z, active) {
  const probes = [
    { x: x + ACTOR_RADIUS + ESCAPE_DEPTH / 2, z, w: ESCAPE_DEPTH, d: ESCAPE_WIDTH },
    { x: x - ACTOR_RADIUS - ESCAPE_DEPTH / 2, z, w: ESCAPE_DEPTH, d: ESCAPE_WIDTH },
    { x, z: z + ACTOR_RADIUS + ESCAPE_DEPTH / 2, w: ESCAPE_WIDTH, d: ESCAPE_DEPTH },
    { x, z: z - ACTOR_RADIUS - ESCAPE_DEPTH / 2, w: ESCAPE_WIDTH, d: ESCAPE_DEPTH },
  ];
  for (const probe of probes) {
    if (probeClear(probe, active)) return true;
  }
  return false;
}

function isSafeCandidate(x, z, otherActor, active) {
  if (!withinBounds(x, z)) return false;
  if (overlapsTargets(x, z, active)) return false;
  const dist = Math.hypot(x - otherActor.x, z - otherActor.z);
  if (dist < OTHER_ACTOR_MIN_DIST) return false;
  if (!hasEscapePath(x, z, active)) return false;
  return true;
}

export function findRescue({ actor, sheep, dog, targets } = {}) {
  assertActor(actor);
  assertPosition(sheep, 'sheep');
  assertPosition(dog, 'dog');
  assertTargets(targets);

  const self = actor === 'sheep' ? sheep : dog;
  const other = actor === 'sheep' ? dog : sheep;
  const active = activeTargets(targets);
  const farEnough = (x, z) => Math.hypot(x - self.x, z - self.z) >= MIN_RESCUE_DISTANCE;

  for (let ring = 1; ring <= SEARCH_RINGS; ring++) {
    const radius = ring * RING_STEP;
    for (let d = 0; d < SEARCH_DIRECTIONS; d++) {
      const angle = (d / SEARCH_DIRECTIONS) * 2 * Math.PI;
      const x = self.x + Math.cos(angle) * radius;
      const z = self.z + Math.sin(angle) * radius;
      if (!farEnough(x, z)) continue;
      if (isSafeCandidate(x, z, other, active)) return { x, z };
    }
  }

  const limit = HALF_SIZE - ACTOR_RADIUS;
  for (let gx = -limit; gx <= limit; gx += GRID_STEP) {
    for (let gz = -limit; gz <= limit; gz += GRID_STEP) {
      if (!farEnough(gx, gz)) continue;
      if (isSafeCandidate(gx, gz, other, active)) return { x: gx, z: gz };
    }
  }
  return null;
}
