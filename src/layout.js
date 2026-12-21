// Track geometry uses increasing distance d along -Z. Keep the playable
// footprint, platform mesh, safety rails and navigation grid in agreement.
const left = -8.5,
  right = 1.7,
  near = -14,
  far = 64;
export const deck = {
  left,
  right,
  near,
  far,
  width: right - left,
  length: far - near,
  x: (left + right) / 2,
  d: (near + far) / 2,
  firstColumn: near + 2,
  lastColumn: far - 4,
  minX: left + 0.42,
  maxX: 4.86,
  minZ: -far + 1,
  maxZ: -near - 1,
};
