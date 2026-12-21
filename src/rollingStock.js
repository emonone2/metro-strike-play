import * as T from "three";
import { deck } from "./layout.js";

const alloy = 0xb8b9b4,
  bevel = 0xd8d8ce,
  rubber = 0x1b2023,
  trim = 0x555c5c,
  stripe = 0xb82f26;
export const bays = [15, 43];

// The two platform doors are mounted on the station frame and remain shut
// when the train is elsewhere. Both pairs use the coach door interlock.
export function barrier(scene, box, solids, records, pane) {
  const B = (...args) => box(scene, ...args);
  const gates = new Map();
  for (let d = deck.near + 1; d < deck.far; d += 2) {
    const offset = (((d - 15) % 8) + 8) % 8;
    if (bays.includes(d)) {
      const pair = [];
      for (const s of [-1, 1]) {
        const leaf = new T.Group();
        leaf.userData.door = true;
        leaf.position.set(1.408, 0, -d - s * 0.5);
        scene.add(leaf);
        const P = (...args) => box(leaf, ...args);
        P(0, 0.087, 0, 0.081, 0.174, 0.995, rubber);
        P(0, 1.002, 0, 0.078, 0.096, 0.992, alloy);
        P(-0.042, 1.005, 0, 0.012, 0.056, 0.991, stripe);
        for (const k of [-1, 1]) P(0, 0.57, k * 0.47, 0.064, 0.82, 0.052, trim);
        P(0, 0.556, 0, 0.03, 0.776, 0.9, 0x42656a).material.setValues({
          roughness: 0.13,
          metalness: 0.52,
          transparent: true,
          opacity: 0.31,
          depthWrite: false,
        });
        P(-0.022, 0.61, 0, 0.012, 0.019, 0.899, bevel);
        pair.push(leaf);
      }
      const bounds = new T.Box3(
        new T.Vector3(1.36, 0, -d - 1),
        new T.Vector3(1.46, 1.06, -d + 1),
      );
      const panel = { mesh: pair[0], bounds, kind: "metal", physics: true };
      records.push(panel);
      gates.set(d, { pair, panel });
      continue;
    }
    const grille = offset === 2 || offset === 6;
    const screen = offset === 4;
    B(1.52, 0.061, d, 0.202, 0.122, 1.994, rubber);
    B(1.52, 1.085, d, 0.219, 0.068, 1.99, trim);
    B(1.513, 1.116, d, 0.222, 0.018, 1.99, bevel);
    B(1.52, 0.976, d, 0.18, 0.175, 1.992, alloy);
    B(1.424, 0.993, d, 0.018, 0.068, 1.994, stripe);
    for (const s of [-1, 1]) {
      B(1.52, 0.563, d + s * 0.957, 0.22, 1.065, 0.078, trim);
      B(1.405, 0.534, d + s * 0.953, 0.014, 0.894, 0.061, bevel);
    }
    if (screen) {
      pane(1.52, 0.51, d, 0.768, 1.81);
      B(1.52, 0.508, d, 0.067, 0.814, 0.05, trim);
      B(1.52, 0.616, d, 0.034, 0.018, 1.85, bevel);
    } else if (grille) {
      B(1.52, 0.177, d, 0.15, 0.125, 1.89, alloy);
      B(1.52, 0.819, d, 0.15, 0.166, 1.89, alloy);
      for (const s of [-1, 1]) {
        B(1.52, 0.485, d + s * 0.777, 0.155, 0.606, 0.282, alloy);
        B(1.432, 0.59, d + s * 0.764, 0.016, 0.064, 0.096, rubber);
      }
      for (let i = -4; i <= 4; i++)
        B(1.51, 0.48, d + 0.136 * i, 0.067, 0.526, 0.051, alloy);
      B(1.54, 0.43, d, 0.039, 0.027, 1.34, trim);
      B(1.443, 0.843, d, 0.014, 0.022, 1.19, trim);
    } else {
      for (const s of [-1, 1]) {
        B(1.52, 0.505, d + s * 0.458, 0.165, 0.785, 0.902, alloy);
        B(1.434, 0.484, d + s * 0.46, 0.01, 0.725, 0.865, 0xc4c5bf);
        B(1.413, 0.59, d + s * 0.118, 0.025, 0.133, 0.048, rubber);
        B(1.394, 0.59, d + s * 0.118, 0.014, 0.088, 0.012, bevel);
        B(1.405, 0.79, d + s * 0.767, 0.015, 0.046, 0.072, trim);
      }
    }
    // Preserve solid collision on the fixed bays even where the panels are slatted.
    const bounds = new T.Box3(
      new T.Vector3(1.399, 0, -d - 0.98),
      new T.Vector3(1.632, 1.12, -d + 0.98),
    );
    solids.push(bounds);
  }
  return gates;
}

export function coachBay(B, pane, x, z, s, index) {
  const door =
    bays.includes(z) || (index === 2 && z !== 39) || (index === 5 && z !== 45);
  const side = (depth, y, offset, w, h, length, color) =>
    B(x + s * depth, y, z + offset, w, h, length, color);
  side(0, 2.405, 0, 0.134, 0.507, 2, alloy);
  side(0.068, 2.522, 0, 0.022, 0.078, 2, stripe);
  side(0.072, 2.578, 0, 0.022, 0.021, 2, rubber);
  side(0.073, 2.626, 0, 0.026, 0.035, 2, bevel);
  side(0.049, 2.789, 0, 0.063, 0.051, 2, trim);
  if (s < 0 && bays.includes(z)) return true;
  if (door) {
    B(x, 1.09, z, 0.155, 2.18, 1.984, trim, true, 0, "train");
    for (const a of [-1, 1]) {
      side(0.087, 1.085, a * 0.467, 0.028, 2.099, 0.91, alloy);
      side(0.108, 1.494, a * 0.467, 0.018, 1.105, 0.632, rubber);
      side(0.12, 1.494, a * 0.467, 0.009, 1.024, 0.556, 0x233139);
      side(0.113, 0.721, a * 0.087, 0.018, 0.119, 0.042, trim);
      side(0.109, 0.112, a * 0.467, 0.021, 0.05, 0.904, bevel);
    }
    side(0.104, 1.079, 0, 0.014, 2.151, 0.027, rubber);
    side(0.099, 2.174, 0, 0.048, 0.056, 1.989, rubber);
    side(-0.088, 1.478, 0, 0.027, 1.072, 1.528, 0x24343a);
    side(-0.116, 1.08, 0, 0.054, 2.106, 0.042, bevel);
    return true;
  }
  B(x, 0.513, z, 0.133, 1.026, 2, alloy, true, 0, "train");
  side(0.077, 0.185, 0, 0.023, 0.042, 2, trim);
  side(0.074, 0.252, 0, 0.016, 0.025, 2, bevel);
  side(0.012, 1.022, 0, 0.165, 0.084, 2, rubber);
  side(0.012, 2.14, 0, 0.17, 0.08, 2, rubber);
  side(0.086, 2.193, 0, 0.043, 0.036, 1.917, trim);
  for (const a of [-1, 1]) {
    B(x, 1.58, z + a * 0.958, 0.15, 1.18, 0.086, alloy, true);
    side(0.006, 1.58, a * 0.886, 0.15, 1.119, 0.058, rubber);
    side(0.061, 0.553, a * 0.992, 0.024, 1.03, 0.012, trim);
  }
  pane(x, 1.58, z, 1.05, 1.722, { block: true });
  return false;
}
export function coachLeaf(leaf, box, s) {
  const B = (...args) => box(leaf, ...args);
  B(0, 1.075, 0, 0.079, 2.15, 0.992, alloy);
  B(-0.014, 1.5, 0, 0.103, 1.117, 0.683, rubber);
  B(-0.021, 1.5, 0, 0.108, 1.026, 0.591, 0x22363b);
  B(-0.01, 1.085, -s * 0.484, 0.099, 2.15, 0.025, rubber);
  B(-0.045, 0.727, -s * 0.399, 0.021, 0.132, 0.047, trim);
  B(-0.043, 0.092, 0, 0.018, 0.056, 0.96, bevel);
}
