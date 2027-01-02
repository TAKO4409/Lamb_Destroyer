// DS-012-R2. Angles are radians, positive pitch looks down.
const PIXEL_YAW_BASE = 0.008;
const PIXEL_PITCH_BASE = 0.008;
const MODES = Object.freeze(['first', 'back', 'overhead']);
const PITCH_RANGES = Object.freeze({
  first: Object.freeze({ min: -1.2, max: 1.2 }),
  back: Object.freeze({ min: 0, max: 1.35 }),
  overhead: Object.freeze({ min: 0.65, max: 1.5 }),
});
const BACK_RADIUS = Math.sqrt(8 * 8 + 4.8 * 4.8);
const OVERHEAD_RADIUS = Math.sqrt(6 * 6 + 12 * 12);
const BACK_DEFAULT_PITCH = Math.asin(4.8 / BACK_RADIUS);
const OVERHEAD_DEFAULT_PITCH = Math.asin(12 / OVERHEAD_RADIUS);
const DEFAULT_PITCH = Object.freeze({
  first: 0,
  back: BACK_DEFAULT_PITCH,
  overhead: OVERHEAD_DEFAULT_PITCH,
});

function assertMode(mode) {
  if (typeof mode !== 'string' || !MODES.includes(mode)) {
    throw new RangeError(`unknown view mode: ${String(mode)}`);
  }
}

function assertFinite(v, name) {
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    throw new RangeError(`${name} must be a finite number`);
  }
}

function wrapYaw(yaw) {
  let y = yaw % (2 * Math.PI);
  if (!Number.isFinite(y)) return 0;
  if (y >= Math.PI) y -= 2 * Math.PI;
  if (y < -Math.PI) y += 2 * Math.PI;
  return y;
}

function clampPitch(mode, pitch) {
  const { min, max } = PITCH_RANGES[mode];
  return Math.min(max, Math.max(min, pitch));
}

export function getDefaultPitch(mode) {
  assertMode(mode);
  return DEFAULT_PITCH[mode];
}

export function stepView({ mode, yaw, pitch, dx, dy, sensitivity }) {
  assertMode(mode);
  assertFinite(yaw, 'yaw');
  assertFinite(pitch, 'pitch');
  assertFinite(dx, 'dx');
  assertFinite(dy, 'dy');
  assertFinite(sensitivity, 'sensitivity');
  if (sensitivity < 0.5 || sensitivity > 2) {
    throw new RangeError('sensitivity must be in [0.5, 2]');
  }

  const baseYaw = wrapYaw(yaw);
  const yawDelta = -dx * PIXEL_YAW_BASE * sensitivity;
  const newYaw = wrapYaw(baseYaw + wrapYaw(yawDelta));
  const pitchDelta = dy * PIXEL_PITCH_BASE * sensitivity;
  const newPitch = clampPitch(mode, pitch + pitchDelta);
  if (!Number.isFinite(newYaw) || !Number.isFinite(newPitch)) {
    throw new RangeError('view step overflow');
  }
  return { yaw: newYaw, pitch: newPitch };
}

export function getViewPose({ mode, yaw, pitch }) {
  assertMode(mode);
  assertFinite(yaw, 'yaw');
  assertFinite(pitch, 'pitch');

  const normYaw = wrapYaw(yaw);
  const clampedPitch = clampPitch(mode, pitch);
  const cosPitch = Math.cos(clampedPitch);
  const sinPitch = Math.sin(clampedPitch);
  const sinYaw = Math.sin(normYaw);
  const cosYaw = Math.cos(normYaw);
  const direction = {
    x: -sinYaw * cosPitch,
    y: -sinPitch,
    z: -cosYaw * cosPitch,
  };

  let offset;
  if (mode === 'first') {
    offset = { x: 0, y: 0, z: 0 };
  } else {
    const R = mode === 'back' ? BACK_RADIUS : OVERHEAD_RADIUS;
    offset = {
      x: -direction.x * R,
      y: -direction.y * R,
      z: -direction.z * R,
    };
  }

  if (!Number.isFinite(offset.x) || !Number.isFinite(offset.y) || !Number.isFinite(offset.z) ||
      !Number.isFinite(direction.x) || !Number.isFinite(direction.y) || !Number.isFinite(direction.z)) {
    throw new RangeError('view pose overflow');
  }
  return { offset, direction };
}
