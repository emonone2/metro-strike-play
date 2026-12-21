import { glazing } from "./breakables.js";
import * as T from "three";
import { facadeAtlas, finishes } from "./facades.js";
import { vegetation } from "./trees.js";

const V = T.Vector3,
  up = new V(0, 1, 0);
const ground = -13.3;
const iron = 0x343e40,
  trim = 0xefe4cf,
  cement = 0xb5aaa0,
  aluminium = 0x8e9793;

// Longitudinal sectors keep the city along the train route out of the draw
// list when it is behind the camera. Dimensions use the station's -Z axis.
function sector(root, materials, targets) {
  const sets = new Map(),
    vertices = [],
    uv = [],
    index = [],
    colors = [];
  const item = new T.Object3D();
  function add(
    geometry,
    material,
    x,
    y,
    d,
    w,
    h,
    l,
    color,
    rotation,
    collides = false,
  ) {
    const key = geometry.uuid + material.uuid + collides;
    if (!sets.has(key))
      sets.set(key, { geometry, material, collides, items: [] });
    item.position.set(x, y, -d);
    item.scale.set(w, h, l);
    if (rotation?.isQuaternion) item.quaternion.copy(rotation);
    else item.rotation.set(0, rotation || 0, 0);
    item.updateMatrix();
    sets.get(key).items.push([item.matrix.clone(), color]);
  }
  function box(x, y, d, w, h, l, color, metal = false, collides = false) {
    add(
      materials.cube,
      metal ? materials.metal : materials.matte,
      x,
      y,
      d,
      w,
      h,
      l,
      color,
      0,
      collides,
    );
  }
  function cylinder(x, y, d, r, h, color, metal = false, collides = false) {
    add(
      materials.drum,
      metal ? materials.metal : materials.matte,
      x,
      y,
      d,
      r,
      h,
      r,
      color,
      0,
      collides,
    );
  }
  function rod(a, b, r, color, taper = false) {
    const direction = new V(b[0] - a[0], b[1] - a[1], a[2] - b[2]);
    const length = direction.length();
    add(
      taper ? materials.branch : materials.pipe,
      materials.matte,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      r,
      length,
      r,
      color,
      new T.Quaternion().setFromUnitVectors(up, direction.normalize()),
    );
  }
  function panel(x, y, d, w, h, tile, angle, tint = 1) {
    materials.windows.place(x, y, d, w, h, tile, angle);
    const n = vertices.length / 3,
      dx = (Math.cos(angle) * w) / 2,
      dz = (-Math.sin(angle) * w) / 2;
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      vertices.push(x + a * dx, y + (b * h) / 2, -d + a * dz);
      uv.push(
        ((tile % 6) + 0.5 + a * 0.493) / 6,
        1 - (Math.floor(tile / 6) + 0.5 - b * 0.493) / 6,
      );
      colors.push(tint, tint, tint);
    }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  function finish() {
    for (const { geometry, material, items, collides } of sets.values()) {
      const m = new T.InstancedMesh(geometry, material, items.length);
      items.forEach(([matrix, color], i) => {
        m.setMatrixAt(i, matrix);
        m.setColorAt(i, new T.Color(color));
      });
      m.receiveShadow = true;
      // Keep the far skyline from blacking out the platform at a low sun angle.
      m.castShadow = collides || geometry === materials.drum;
      root.add(m);
      if (collides) {
        m.frame = root;
        m.userData.kind = material === materials.metal ? "metal" : "concrete";
        targets.push(m);
      }
    }
    if (!vertices.length) return;
    const faces = new T.BufferGeometry();
    faces.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    faces.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    faces.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    faces.setIndex(index);
    faces.computeVertexNormals();
    const windows = new T.Mesh(faces, materials.surface);
    windows.receiveShadow = true;
    root.add(windows);
  }
  return { box, cylinder, rod, panel, finish };
}

function building(parts, s, d, number, random, far = false) {
  const { box, cylinder, rod, panel } = parts;
  const style = far
    ? number % 2
      ? 5
      : (random() * 5) | 0
    : [4, 1, 5, 0, 3, 4, 2, 5, 1, 0][(number + (s > 0 ? 0 : 4)) % 10];
  const office = style === 5;
  const [paint, accent] = finishes[style];
  const front =
    (far ? 28 + random() * 3 : 13.3 + random() * 2.6 + (s < 0 ? 1 : 0)) * s;
  const bays = office ? 4 : 3;
  const width = far ? 13.2 : 9.2 + random() * 1.6,
    bay = width / bays,
    depth = far ? 10 : 7.6 + random() * 2;
  const levels = far
    ? 9 + ((random() * 6) | 0)
    : office
      ? 8
      : 5 + ((random() * 3) | 0);
  const step = 3.04,
    height = step * levels,
    roof = ground + height;
  const center = front + (s * depth) / 2;
  const facing = (-s * Math.PI) / 2;
  const offset = (n) => front - s * n;
  box(center, ground + height / 2, d, depth, height, width, paint, false, true);
  for (let floor = 0; floor < levels; floor++) {
    const base = ground + step * floor;
    const y = base + step * 0.5;
    const tint = 0.76 + 0.21 * random();
    for (let j = 0; j < bays; j++) {
      const z = d + bay * (j - (bays - 1) / 2);
      const balcony =
        !office && floor > 0 && (j === number % 3 || (style === 0 && j === 1));
      const tile = office
        ? 18 + ((random() * 6) | 0)
        : style + (balcony ? 6 : 0);
      panel(offset(0.012), y, z, bay + 0.003, step + 0.002, tile, facing, tint);
      if (far || floor === 0) continue;
      if (balcony) {
        box(offset(0.54), base + 0.048, z, 1.14, 0.17, bay + 0.1, trim);
        box(offset(1.06), base + 0.31, z, 0.12, 0.44, bay, accent);
        box(offset(1.06), base + 1.2, z, 0.062, 0.075, bay, iron, true);
        for (const side of [-1, 1]) {
          box(
            offset(0.53),
            base + 0.65,
            z + side * (bay / 2 - 0.075),
            1.07,
            1.17,
            0.135,
            paint,
          );
          box(
            offset(0.99),
            y,
            z + side * (bay / 2 - 0.075),
            0.19,
            step,
            0.155,
            trim,
          );
        }
        for (let k = -5; k <= 5; k++)
          box(
            offset(1.06),
            base + 0.84,
            z + (k * bay) / 12,
            0.033,
            0.72,
            0.032,
            iron,
          );
        if (random() < 0.57) {
          const line = base + 1.5 + random() * 0.28;
          box(offset(0.92), line, z, 0.017, 0.019, bay, iron);
          for (let k = 0; k < 3; k++)
            panel(
              offset(0.939),
              line - 0.43,
              z + (k - 1) * 0.68,
              0.59,
              0.89,
              32 + ((random() * 4) | 0),
              facing,
            );
        }
        if (random() < 0.73) {
          const loc = z + bay * 0.32;
          cylinder(offset(0.67), base + 0.31, loc, 0.21, 0.39, 0xa45334);
          for (let a = 0; a < 5; a++)
            rod(
              [offset(0.67), base + 0.48, loc],
              [
                offset(0.67 + Math.sin(a * 2) * 0.27),
                base + 1.01 + random() * 0.37,
                loc + Math.cos(a * 2) * 0.32,
              ],
              0.112,
              0x486132,
              true,
            );
        }
      } else if (!office) {
        box(offset(0.205), base + 2.39, z, 0.48, 0.112, bay * 0.85, trim);
        box(offset(0.081), base + 0.83, z, 0.183, 0.092, bay * 0.75, cement);
        if (random() < 0.45) {
          const loc = z + bay * 0.26;
          box(offset(0.246), base + 0.46, loc, 0.48, 0.61, 0.862, 0xdddbcf);
          panel(offset(0.494), base + 0.46, loc, 0.854, 0.602, 30, facing);
          box(offset(0.257), base + 0.13, loc, 0.532, 0.055, 0.96, iron);
        }
      }
    }
    for (const end of [-1, 1]) {
      const edge = d + end * (width / 2 + 0.013);
      for (let j = 0; j < 3; j++)
        panel(
          center + ((j - 1) * depth) / 3,
          y,
          edge,
          depth / 3 + 0.005,
          step + 0.002,
          office
            ? 18 + ((random() * 6) | 0)
            : j === 1 || style === 4
              ? 12 + style
              : style,
          end === 1 ? Math.PI : 0,
          tint * 0.88,
        );
    }
    if (far) continue;
    box(
      center,
      base,
      d,
      depth + 0.25,
      0.15,
      width + 0.24,
      office ? iron : trim,
    );
    if (floor === 0 || (office && floor === levels - 1)) {
      box(offset(0.35), base + 2.39, d, 0.73, 1.18, width * 0.86, iron);
      panel(
        offset(0.726),
        base + 2.39,
        d,
        width * 0.85,
        1.138,
        24 + (number % 6),
        facing,
      );
    }
  }
  box(center, roof, d, depth + 0.48, 0.217, width + 0.48, trim);
  box(offset(0.078), roof + 0.36, d, 0.153, 0.74, width, office ? iron : paint);
  box(offset(0.078), roof + 0.75, d, 0.24, 0.089, width + 0.08, trim);
  for (const k of [-1, 1]) {
    box(
      center,
      roof + 0.33,
      d + k * (width / 2 - 0.08),
      depth,
      0.67,
      0.16,
      paint,
    );
    if (!far) {
      box(
        offset(0.079),
        roof - height / 2,
        d + k * (width / 2 - 0.069),
        0.21,
        height,
        0.23,
        accent,
      );
      if (!office)
        cylinder(
          offset(0.185),
          roof - height / 2,
          d + k * (width / 2 - 0.31),
          0.069,
          height,
          0x887c6f,
        );
    }
  }
  box(center, roof + 1.26, d + 1.73, 3.27, 2.52, 3.19, paint);
  box(center, roof + 2.55, d + 1.73, 3.67, 0.14, 3.6, cement);
  if (far) return;
  // Black ribbed water tanks, an access hut and a TV aerial.
  for (const k of [0, 1]) {
    const x = center + s * (k * 2 - 1);
    cylinder(x, roof + 0.93, d - 1.69, 0.83, 1.76, 0x212b2d);
    for (const h of [0.27, 0.76, 1.24, 1.69])
      cylinder(x, roof + h, d - 1.69, 0.864, 0.066, 0x3a4141);
    cylinder(x, roof + 1.87, d - 1.69, 0.384, 0.12, iron);
  }
  cylinder(center, roof + 3.6, d + 1, 0.036, 3.6, iron);
  for (let j = 0; j < 4; j++)
    box(
      center,
      roof + 5.1 - j * 0.21,
      d + 1,
      1.44 - j * 0.13,
      0.025,
      0.035,
      aluminium,
    );
  if (number % 3 === 1 && !office) {
    const x = offset(-0.81);
    for (const k of [-2, 0, 2])
      box(x, roof + 1.34, d + k, 0.08, 2.7, 0.093, iron);
    box(x, roof + 1.96, d, 0.19, 1.44, 6.78, iron);
    panel(
      x - s * 0.106,
      roof + 1.96,
      d,
      6.64,
      1.344,
      24 + (number % 6),
      facing,
    );
  }
}

function utilities({ box, rod, cylinder, panel }, d) {
  const x = 8.44;
  // Round concrete poles with band clamps and two oil-filled cans.
  cylinder(x, -3.47, d, 0.155, 19.66, cement, false, true);
  for (const y of [0.61, 1.71, 1.86, 3.76, 4.45, 5.76, 6.02])
    cylinder(x, y, d, 0.179, 0.11, iron, true);
  box(x, 5.88, d, 2.41, 0.127, 0.114, iron, true);
  box(x, 3.75, d, 1.92, 0.13, 0.32, iron, true);
  for (const s of [-1, 1]) {
    const at = x + s * 0.59;
    rod([x, 4.97, d], [x + s * 1.04, 5.86, d], 0.035, iron);
    rod([x, 3.06, d], [at, 3.7, d], 0.04, iron);
    cylinder(at, 4.41, d, 0.359, 1.16, 0x858e89, true, true);
    for (const y of [3.87, 4.05, 4.76, 4.967])
      cylinder(at, y, d, 0.38, 0.046, 0x616967, true);
    cylinder(at, 5.012, d, 0.394, 0.071, 0xa8aca4, true);
    for (const a of [-1, 1]) {
      cylinder(at + a * 0.163, 5.16, d, 0.057, 0.24, 0x483d31);
      for (let j = 0; j < 3; j++)
        cylinder(at + a * 0.163, 5.095 + 0.056 * j, d, 0.089, 0.025, 0x5f4e3c);
    }
    const angle = -Math.PI * 0.29;
    panel(
      at + 0.364 * Math.sin(angle),
      4.45,
      d - 0.364 * Math.cos(angle),
      0.23,
      0.28,
      31,
      angle,
    );
    rod([at - 0.163, 5.29, d], [at - 0.163, 5.46, d - 0.21], 0.014, iron);
    rod([at - 0.163, 5.46, d - 0.21], [x + s, 6.15, d], 0.014, iron);
  }
  for (const offset of [-1, 0, 1]) {
    for (let n = 0; n < 3; n++)
      cylinder(x + offset, 6.015 + n * 0.07, d, 0.079, 0.053, 0x564637);
  }
  for (const h of [1.68, 1.8, 2.77, 2.98, 3.12]) {
    box(x - 0.156, h, d, 0.349, 0.075, 0.1, iron);
  }
  for (const [offset, y, sag] of [
    [-1, 6.17, 0.245],
    [0, 6.17, 0.245],
    [1, 6.17, 0.245],
    [-0.3, 1.68, 0.357],
    [-0.3, 1.8, 0.35],
    [-0.3, 2.77, 0.49],
    [-0.3, 2.98, 0.41],
    [-0.3, 3.12, 0.42],
  ]) {
    const point = (t) => [x + offset, y - sag * t * (1 - t) * 4, d + 12 * t];
    for (let j = 0; j < 6; j++)
      rod(point(j / 6), point((j + 1) / 6), y < 3 ? 0.021 : 0.015, 0x211f1b);
  }
  // The catenary is separate from the roadside distribution poles.
  cylinder(6.36, -4.39, d, 0.098, 17.82, aluminium, true, true);
  box(4.52, 4.27, d, 3.92, 0.084, 0.105, iron, true);
  rod([6.36, 3.1, d], [5.21, 4.26, d], 0.051, iron);
  for (const at of [2.69, 4.32]) {
    cylinder(at, 4.16, d, 0.047, 0.25, 0x526267);
    rod([at, 4.03, d], [at, 4.03, d + 12], 0.014, iron);
  }
}

export function district(root, targets, records) {
  // Stable street layout and independent foliage seed across checkpoint loads.
  let seed = 70246;
  const random = () =>
    ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const materials = {
    windows: glazing(root, targets, records),
    matte: new T.MeshStandardMaterial({ roughness: 0.82 }),
    metal: new T.MeshStandardMaterial({ roughness: 0.39, metalness: 0.48 }),
    surface: new T.MeshStandardMaterial({
      vertexColors: true,
      map: facadeAtlas(random),
      roughness: 0.61,
    }),
    cube: new T.BoxGeometry(),
    drum: new T.CylinderGeometry(1, 1, 1, 16),
    pipe: new T.CylinderGeometry(1, 1, 1, 6, 1, true),
    branch: new T.CylinderGeometry(0.48, 1, 1, 7, 1, true),
  };
  const plant = vegetation(root);
  const groups = [];
  for (let i = 0; i < 16; i += 4) {
    const first = root.children.length;
    const parts = sector(root, materials, targets);
    for (let k = i; k < i + 4; k++) {
      const d = k * 12 - 32;
      utilities(parts, d);
      for (const side of [-1, 1]) {
        building(parts, side, d + (side === 1 ? 0 : 2.81), k, random);
        building(parts, side, d * 1.2 + 3.32, k, random, true);
      }
      plant.grow(parts, k, d);
    }
    parts.finish();
    groups.push({
      center: i * 12 - 14,
      meshes: root.children
        .slice(first)
        .filter((m) => m.isInstancedMesh || m.material === materials.surface),
    });
  }
  const windows = materials.windows.finish();
  return (clock, camera, settings) => {
    windows.uniforms.darkness.value = settings.darkness ?? 0;
    const d = root.position.z - camera.position.z;
    for (const { center, meshes } of groups) {
      const show = Math.abs(d - center) < (settings.lighting ? 92 : 72);
      for (const m of meshes) m.visible = show;
    }
    plant.update(clock, camera, settings);
  };
}
