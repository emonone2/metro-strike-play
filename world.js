import { cabin } from "./src/cabin.js";
import { barrier, bays, coachBay, coachLeaf } from "./src/rollingStock.js";
import { signPanel } from "./src/breakables.js";
import { district } from "./src/district.js";
import { deck } from "./src/layout.js";
import { stationDetails } from "./src/station.js";
import * as T from "three";
import { fixtures, grain } from "./src/fixtures.js";
import { cab, platform } from "./surfaces.js";
export const supplies = [],
  doors = [];
const glass = 0x436975,
  lamp = 0xfff9dd;
export const scene = new T.Scene(),
  solids = [],
  batches = new Map();
export const trainRoot = new T.Group(),
  stationRoot = new T.Group();
let aboard = false;
const cube = new T.BoxGeometry(),
  steel = 0x87989a,
  white = 0xe0e3dc,
  teal = 0x00745b,
  black = 0x18292e,
  red = 0xdc3227;
const staticPaint = new Map();
export function box(
  parent,
  x,
  y,
  d,
  w,
  h,
  l,
  color,
  solid = false,
  angle = 0,
  kind,
) {
  kind ??=
    color === glass
      ? "glass"
      : color === steel
        ? "metal"
        : color === black
          ? "rubber"
          : color === teal
            ? "plastic"
            : color === white
              ? "wall"
              : "metal";
  if (!staticPaint.has(color))
    staticPaint.set(color, new T.MeshStandardMaterial({ color }));

  const obj = new T.Mesh(
    cube,
    parent === scene
      ? staticPaint.get(color)
      : new T.MeshStandardMaterial({ color, roughness: 0.64 }),
  );
  obj.position.set(x, y, -d);
  obj.scale.set(w, h, l);
  obj.rotation.z = angle;
  obj.castShadow = obj.receiveShadow = true;
  if (parent === scene) {
    const key = color + "-" + kind + aboard;
    if (!batches.has(key))
      batches.set(key, { color, kind, aboard, matrices: [], parts: [] });
    obj.updateMatrix();
    const batch = batches.get(key);
    const slot = batch.matrices.push(obj.matrix) - 1;
    const loose =
      !aboard &&
      y > 0.04 &&
      y < 3.63 &&
      x >= deck.left &&
      x < 1.69 &&
      Math.max(w, h, l) < 3.5 &&
      kind !== "concrete" &&
      kind !== "glass";
    const record = { mesh: obj, kind };
    if (loose) batch.parts[slot] = record;
    if (
      solid ||
      (kind === "train" && y < 0) ||
      (y > 0 &&
        y < 2.65 &&
        x > deck.left &&
        x < 5.9 &&
        Math.min(w, h, l) > 0.047)
    ) {
      const bounds = new T.Box3().setFromObject(obj);
      if (solid) solids.push(bounds);
      Object.assign(record, { physics: true, bounds });
      if (loose && solid) record.obstacle = bounds;
    }
    if (record.physics || loose) records.push(record);
  } else parent.add(obj);
  return obj;
}
const B = (...args) => box(scene, ...args);
function sign(x, y, d, w, h, text, bg = "#0c2429", fg = "#fff", side = false) {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 192;
  const g = c.getContext("2d");
  g.fillStyle = bg;
  g.fillRect(0, 0, 768, 192);
  g.fillStyle = fg;
  g.font = "bold 92px sans-serif";
  g.textAlign = "center";
  g.fillText(text, 384, 126, 720);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  if (!aboard)
    return signPanel(
      scene,
      records,
      new T.MeshBasicMaterial({ map }),
      x,
      y,
      d,
      w,
      h,
      side ? Math.PI / 2 : 0,
      0.018,
    );
  const s = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, side: T.DoubleSide }),
  );
  s.position.set(x, y, -d);
  if (side) s.rotation.y = Math.PI / 2;
  scene.add(s);
  return s;
}
const { records, part, pane, machine, seating, station, coach, light } =
  fixtures(scene, solids, B, sign);
export { records };
scene.background = new T.Color(0xffedd2);
scene.fog = new T.FogExp2(0xffe3c4, 0.024);
scene.add(new T.HemisphereLight(0xe3eaff, 0xaf9687, 0.87));
export const sun = new T.DirectionalLight(0xffd9a2, 5.75);

sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -30,
  right: 30,
  top: 23,
  bottom: -23,
  near: 0.5,
  far: 125,
});
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.015;
sun.shadow.bias = -0.000065;
sun.position.set(32, 13, -68);
sun.target.position.set(0, 0, -25);
scene.add(sun, sun.target);
// Platform and elevated right of way
platform(scene).userData.kind = "tile";
records.push({
  mesh: scene.children.at(-1),
  kind: "tile",
  physics: true,
  bounds: new T.Box3(
    new T.Vector3(deck.left, -0.3, -deck.far),
    new T.Vector3(deck.right, 0, -deck.near),
  ),
});
B(deck.x, -0.31, deck.d, deck.width, 0.6, deck.length, steel);
B(1.43, 0.012, 25, 0.055, 0.015, deck.length, white);
B(1.17, 0.012, 25, 0.042, 0.013, deck.length, black);
const gates = barrier(scene, box, solids, records, pane);
B(3.5, -0.85, 53, 3.6, 0.36, 150, steel);
for (let i = deck.near; i < 128; i++) {
  B(3.5, -0.63, i, 3, 0.14, 0.28, black);
  if (i < deck.far) {
    for (let j = 0; j < 5; j++)
      B(0.679 + j * 0.072, 0.015, i, 0.036, 0.018, 0.94, 0xffca4b);
    B(0.82, 0.006, i, 0.406, 0.013, 0.99, 0xdea832);
    if (i % 2 === 0) B(deck.left + 0.14, 0.59, i, 0.09, 1.18, 0.09, steel);
  }
}

for (let x of [2.75, 4.25]) B(x, -0.49, 53, 0.1, 0.19, 150, steel);
for (let y of [0.4, 0.75, 1.15])
  B(deck.left + 0.14, y, 25, 0.08, 0.07, deck.length, steel);
for (let d = deck.firstColumn; d <= deck.lastColumn; d += 6) {
  B(-3.9, 2.22, d, 0.49, 4.44, 0.5, white, true, 0, "concrete");
  B(-3.9, 1.6, d, 0.51, 0.32, 0.52, teal);
  B(-3.9, 0.24, d, 0.62, 0.48, 0.62, steel, true);
  // Keep the curved roof trusses over the concourse. The running
  // line is open to daylight alongside the lower island canopy.
  for (let i = -8; i <= 1; i++) {
    const y = 5.31 - (i + 1.5) ** 2 * 0.024;
    B(i, y, d, 1.1, 0.15, 0.16, steel, false, -(i + 1.5) * 0.048);
    B(
      i,
      y + 0.21,
      d + 3,
      1.05,
      0.09,
      6,
      i % 4 === 0 ? glass : 0xa7b3a9,
      false,
      -(i + 1.5) * 0.048,
    );
    B(i, y - 0.28, d, 0.065, 0.55, 0.065, steel);
    B(
      i,
      y - 0.28,
      d,
      0.74,
      0.046,
      0.052,
      steel,
      false,
      (i % 2 ? -0.78 : 0.78) - (i + 1.5) * 0.048,
    );
  }
  if (d % 12 === 0) {
    sign(-3.64, 2.1, d, 0.44, 0.42, "02", "#05322b", "#fff", true);
    B(-3.9, 1.1, d - 0.32, 0.22, 0.61, 0.18, red);
    B(-3.9, 1.16, d - 0.32, 0.23, 0.17, 0.19, white);
    B(-3.9, 1.46, d - 0.32, 0.18, 0.1, 0.06, black);
    B(-3.61, 3.14, d, 0.3, 0.1, 0.1, steel);
    B(-3.41, 3.03, d, 0.16, 0.16, 0.37, white);
    B(-3.41, 3.03, d - 0.19, 0.11, 0.11, 0.045, black);
    seating(d);
    station(d);
    for (let x of [-2.6, 0]) B(x, 4.66, d, 0.035, 1.8, 0.035, black);
    B(-4.53, 0.337, d + 2, 0.127, 0.128, 2.69, black);
    for (const s of [-1, 1]) {
      B(-4.51, 0.197, d + 2 + s * 0.982, 0.104, 0.34, 0.108, black);
      B(-4.51, 0.054, d + 2 + s * 0.982, 0.594, 0.095, 0.136, black);
      B(-4.51, 0.314, d + 2 + s * 0.982, 0.481, 0.056, 0.109, steel);
    }
  } else {
    machine(d + 2);
    machine(d + 3.53);
    supplies.push({ x: -4.48, z: -(d + 3.53) });
    supplies.push({ x: -4.48, z: -(d + 2) });
    B(-5, 0.44, d + 0.77, 0.64, 0.88, 0.62, black, true);
    B(-5, 0.86, d + 0.77, 0.66, 0.11, 0.64, steel);
    B(-4.67, 0.69, d + 0.77, 0.02, 0.18, 0.4, 0x081515);
  }
}
// Rear promenade and end rails. The outer lane remains clear of fixtures.
for (const end of [deck.near + 0.31, deck.far - 0.31]) {
  for (let j = 0; j <= 10; j++)
    B(deck.left + 0.13 + j * 0.98, 0.57, end, 0.054, 1.14, 0.067, steel);
  for (const y of [0.19, 0.6, 1.12])
    B(deck.x, y, end, deck.width, 0.067, 0.067, steel);
}
for (let d = deck.near; d < deck.far; d++) {
  B(deck.left + 0.53, 0.006, d, 0.051, 0.009, 0.96, 0xffc558);
  for (let j = 1; j < 5; j++)
    B(deck.left + 0.14, 0.55, d + j * 0.2, 0.023, 1.1, 0.025, steel);
}
for (let d = deck.firstColumn; d <= deck.lastColumn; d += 12) {
  B(deck.left + 0.38, 1.94, d, 0.28, 3.88, 0.28, white, true, 0, "concrete");
  B(deck.left + 0.38, 1.72, d, 0.29, 0.14, 0.29, teal);
  B(deck.left + 0.38, 0.17, d, 0.39, 0.34, 0.39, steel, true);
}
stationDetails(scene, B, records, light);
const start = [scene.children.length, records.length, solids.length];
aboard = true;
cabin(scene, B, records);
// Silver coaches, open boarding and exit bays
for (let d = 10; d < 46; d += 12) {
  coach(d);
  B(3.5, -0.21, d + 6, 3.6, 0.42, 12, steel, false, 0, "train");
  B(3.5, 2.76, d + 6, 3.6, 0.26, 11.98, white);
  B(3.5, 3.03, d + 6, 2, 0.32, 5, steel);

  for (let s of [-1, 1]) {
    const x = 3.5 + s * 1.74;
    for (let i = 0; i < 6; i++) {
      const z = d + 1 + i * 2;
      if (coachBay(B, pane, x, z, s, i)) continue;
      B(x - s * 0.33, 0.355, z, 0.54, 0.395, 1.9, teal, true);
      for (let j of [-0.641, 0, 0.641]) {
        part(
          x - s * 0.33,
          0.574,
          z + j,
          0.54,
          0.082,
          0.613,
          i === 0 ? 0x326592 : 0x24958c,
          "plastic",
          { rounded: true, physics: false },
        );
      }
      for (const j of [-0.641, 0, 0.641]) {
        part(
          x - s * 0.176,
          0.778,
          z + j,
          0.131,
          0.431,
          0.607,
          i === 0 ? 0x4378a7 : 0x32998e,
          "plastic",
          { rounded: true },
        );
      }
    }
    B(x - s * 0.36, 1.32, d + 0.1, 0.78, 2.64, 0.16, black, true);
    B(x - s * 0.73, 0.012, d + 6, 0.075, 0.016, 11.9, 0xecba50);

    for (let z of [d + 1.7, d + 10.3]) {
      B(x - s * 0.23, -0.39, z, 0.22, 0.46, 1.28, black);
      B(x - s * 0.2, -0.37, z, 0.27, 0.26, 0.98, steel);
    }
  }
}
cab(scene, B, sign);
B(3.5, 1.36, 9.88, 3.5, 2.65, 0.34, white, true);
B(3.5, 1.28, 46, 3.5, 2.56, 0.2, white, true);
for (let z of [22, 34, 46]) {
  B(3.5, 2.42, z, 2.09, 0.43, 0.21, black);
  B(3.5, 0.014, z, 2.1, 0.02, 0.26, black);
  for (let x of [2.57, 4.43]) {
    B(x, 1.16, z, 0.04, 2.29, 0.3, steel);
    B(x, 1.26, z - 0.18, 0.13, 0.34, 0.035, 0xffa529);
  }
}
for (const d of bays) {
  B(1.76, 0.01, d, 0.43, 0.018, 2, 0xf1bc3d);
  light(1.76, 2.29, d, 0.18, 1.95);
  sign(
    1.65,
    2.53,
    d,
    1.67,
    0.24,
    d === 15 ? "01    BOARD   →" : "03    EXIT   →",
    "#06584b",
    "#ffffff",
    true,
  ).rotation.y = -Math.PI / 2;
  const leaves = [];
  for (let a of [-1, 1]) {
    const leaf = new T.Group();
    leaf.userData.door = true;
    scene.add(leaf);
    coachLeaf(leaf, box, a);
    leaf.position.set(1.62, 0, -d - a * 0.5);
    leaves.push(leaf);
  }
  const bounds = new T.Box3(
    new T.Vector3(1.55, 0, -d - 1),
    new T.Vector3(1.69, 2.15, -d + 1),
  );
  solids.push(bounds);
  const panel = {
    physics: true,
    mesh: leaves[0],
    bounds: bounds.clone(),
    kind: "train",
  };
  records.push(panel);
  doors.push({ d, leaves, bounds, panel, gate: gates.get(d), amount: 0 });
}
aboard = false;
const coaches = new Set(scene.children.slice(start[0]));
for (const r of records.slice(start[1])) r.aboard = true;
for (const b of solids.slice(start[2])) b.aboard = true;
for (let z = -18; z < 128; z += 12) B(3.5, -7, z, 1.63, 12.1, 2, steel);
B(-1, 1, 55, 2, 2, 1, teal, true);
sign(-1, 1.4, 54.48, 1.78, 0.46, "POWER  /  06");
const street = B(0, -13.5, 45, 120, 0.4, 235, 0x504e48);
records.push({
  mesh: street,
  physics: true,
  kind: "concrete",
  bounds: new T.Box3().setFromObject(street),
});
for (let z = -28; z < 148; z += 6) {
  B(-6, -13.28, z, 0.24, 0.01, 2.8, white);
  B(5, -13.28, z, 0.24, 0.01, 2.8, white);
}
for (const { color, kind, aboard, matrices: arr, parts } of batches.values()) {
  const mesh = new T.InstancedMesh(
    cube,
    new T.MeshStandardMaterial({
      color,
      metalness:
        color === 0xb8b9b4
          ? 0.55
          : color === steel
            ? 0.61
            : aboard && color === white
              ? 0.34
              : 0.07,
      roughness:
        color === 0xb8b9b4
          ? 0.31
          : color === steel
            ? 0.34
            : aboard
              ? 0.46
              : 0.86,
      roughnessMap: grain,
      bumpMap: kind === "concrete" || kind === "train" ? grain : null,
      bumpScale: 0.001,
      emissive: color === lamp ? lamp : 0,
      ...(color === glass
        ? {
            transparent: true,
            opacity: 0.44,
            roughness: 0.16,
            depthWrite: false,
          }
        : {}),
    }),
    arr.length,
  );
  arr.forEach((m, i) => mesh.setMatrixAt(i, m));
  if (parts.length) {
    mesh.userData.parts = parts;
    parts.forEach((r, i) => {
      r.frame = stationRoot;
      r.mesh.material = mesh.material;
      r.show = (show) => {
        mesh.setMatrixAt(i, show ? arr[i] : new T.Matrix4().makeScale(0, 0, 0));
        mesh.instanceMatrix.needsUpdate = true;
      };
    });
  }
  mesh.userData.kind = kind;
  if (aboard) coaches.add(mesh);
  mesh.castShadow = color !== glass;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

export const targets = [];
scene.updateMatrixWorld(true);
scene.traverse((m) => {
  if (!m.isMesh) return;
  if (m.parent.userData.door) m.userData.kind = "train";
  targets.push(m);
});
// Batch identical fixture models. The original transforms remain available to
// hit testing and for detaching a specific product from a damaged shelf.
const fixtureBatches = new Map();
for (const r of records) {
  if (
    !r.mesh.parent ||
    r.mesh.parent !== scene ||
    !r.mesh.isMesh ||
    !r.mesh.userData.part
  )
    continue;
  const key = r.mesh.geometry.uuid + r.mesh.material.uuid + !!r.aboard;
  if (!fixtureBatches.has(key)) fixtureBatches.set(key, []);
  fixtureBatches.get(key).push(r);
}
const grouped = [];
for (const group of fixtureBatches.values()) {
  if (group.length < 3) continue;
  const first = group[0].mesh;
  const mesh = new T.InstancedMesh(
    first.geometry,
    first.material,
    group.length,
  );
  mesh.receiveShadow = true;
  mesh.castShadow = first.castShadow;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  for (const item of group) {
    item.mesh.visible = false;
    item.batched = true;
  }
  scene.add(mesh);
  if (group[0].aboard) coaches.add(mesh);
  grouped.push({ mesh, group });
}
// Targets, obstacles and instance matrices are stored in dock-local space.
for (const child of [...scene.children]) {
  if (child.isLight || child === sun.target) continue;
  const frame = coaches.has(child) ? trainRoot : stationRoot;
  frame.add(child);
  child.traverse((o) => (o.frame = frame));
}
scene.add(stationRoot, trainRoot);
export const breeze = district(stationRoot, targets, records);
export function detailLevel(camera, range) {
  for (const { mesh, group } of grouped) {
    let count = 0,
      changed = false;
    for (const item of group) {
      item.mesh.visible = false;
      if (
        item.broken ||
        item.sections ||
        (item.product &&
          item.mesh.position.distanceToSquared(camera.position) > range * range)
      ) {
        item.slot = -1;
        continue;
      }
      if (item.slot !== count) {
        mesh.setMatrixAt(count, item.mesh.matrix);
        changed = true;
      }
      item.slot = count++;
    }
    if (changed) mesh.instanceMatrix.needsUpdate = true;
    mesh.count = count;
  }
}
