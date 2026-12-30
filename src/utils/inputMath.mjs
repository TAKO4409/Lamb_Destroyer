/**
 * 對二維移動輸入套用徑向死區，並將長度限制在 [0, 1]。
 * @param {number} x 有限數字
 * @param {number} y 有限數字
 * @param {number} [deadZone=0] 介於 0（含）與 1（不含）
 * @returns {{x: number, y: number}}
 */
export function normalizeMovement(x, y, deadZone = 0) {
  if (!Number.isFinite(x) || !Number.isFinite(y) ||
      !Number.isFinite(deadZone) || deadZone < 0 || deadZone >= 1) {
    return { x: 0, y: 0 };
  }

  const r = Math.hypot(x, y);
  if (r <= deadZone) return { x: 0, y: 0 };

  // 超大有限座標的斜邊可能溢位，先等比例縮小再取方向。
  if (!Number.isFinite(r)) {
    const max = Math.max(Math.abs(x), Math.abs(y));
    return normalizeMovement(x / max, y / max);
  }

  const length = (Math.min(r, 1) - deadZone) / (1 - deadZone);
  const scale = length / r;
  return { x: x * scale, y: y * scale };
}
