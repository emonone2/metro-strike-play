import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
const V = T.Vector3;
const glass = new T.MeshStandardMaterial({
  color: 0x98e4e3,
  transparent: true,
  opacity: 0.26,
  depthWrite: false,
  roughness: 0.16,
  metalness: 0.34,
});
const paint = new Map();
function wear() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#888";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = i % 2 ? "#ffffff35" : "#11111140";
    g.fillRect(Math.random() * 256, Math.random() * 256, 1, 1);
  }
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 256,
      y = Math.random() * 256;
    g.beginPath();
    g.strokeStyle = "#ffffff56";
    g.lineWidth = 0.45;
    g.moveTo(x, y);
    g.lineTo(x + Math.random() * 23, y + Math.random() * 12);
    g.stroke();
  }
  for (const x of [58, 171])
    for (let j = 0; j < 12; j++) {
      g.strokeStyle = "#FFFFFF23";
      g.beginPath();
      g.ellipse(x, 155, 5 + j, 8 + j * 1.5, -0.4, 0.3, 5.2);
      g.stroke();
    }
  const map = new T.CanvasTexture(c);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}
export const grain = wear();
glass.roughnessMap = grain;
function material(color, kind) {
  const key = kind + color;
  if (!paint.has(key))
    paint.set(
      key,
      new T.MeshStandardMaterial({
        color,
        metalness: kind === "metal" ? 0.62 : 0.14,
        roughness: kind === "metal" ? 0.55 : 0.78,
        roughnessMap: grain,
        bumpMap: grain,
        bumpScale: 0.0016,
      }),
    );
  return paint.get(key);
}
const round = new RoundedBoxGeometry(1, 1, 1, 2, 0.125);
const cube = new T.BoxGeometry();
const makes = [
  ["JOL", "#0d8cab", "water"],
  ["LIME", "#72a527", "can"],
  ["MANGO", "#ff9c19", "soda"],
  ["BITE", "#af3323", "snack"],
  ["৬", "#d02930", "can"],
  ["BAR", "#76473b", "snack"],
].map(([brand, color, type]) => {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = color;
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = "#c5caca";
  g.fillRect(0, 0, 256, 7);
  g.fillRect(0, 120, 256, 8);
  g.fillStyle = "#fffbdf";
  g.fillRect(0, 42, 256, 38);
  for (let u of [0, 128]) {
    g.font = "italic 900 25px sans-serif";
    g.fillStyle = color;
    g.textAlign = "center";
    g.fillText(brand, u + 64, 70, 110);
    g.fillStyle = "white";
    g.font = "bold 10px sans-serif";
    g.fillText("DHAKA  •  06", u + 64, 102);
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  const packet = type === "snack",
    can = type === "can";
  const size = packet
    ? new V(0.082, 0.185, 0.132)
    : new V(0.104, can ? 0.157 : 0.225, 0.104);
  const geometry = packet
    ? new RoundedBoxGeometry(size.x, size.y, size.z, 2, 0.014)
    : can
      ? new T.CylinderGeometry(0.052, 0.052, 0.157, 12)
      : new T.LatheGeometry(
          [
            [0, -0.111],
            [0.044, -0.111],
            [0.052, -0.098],
            [0.049, 0.046],
            [0.023, 0.083],
            [0.023, 0.111],
            [0, 0.111],
          ].map((v) => new T.Vector2(...v)),
          12,
        );
  const mat = new T.MeshStandardMaterial({
    map,
    metalness: can ? 0.64 : 0.09,
    roughness: 0.3,
    emissiveMap: map,
    emissive: 0x858585,
  });
  return {
    geometry,
    size,
    mat,
    round: !packet,
    kind: can ? "metal" : "plastic",
  };
});

export function fixtures(scene, solids, B, sign) {
  const records = [];
  function add(mesh, kind, options = {}) {
    const record = { mesh, kind, physics: true, ...options };
    mesh.receiveShadow = true;
    mesh.castShadow = kind !== "glass" && !record.product;
    mesh.userData.part = record;
    if (record.block) {
      record.obstacle = new T.Box3().setFromObject(mesh);
      solids.push(record.obstacle);
    }
    records.push(record);
    scene.add(mesh);
    return record;
  }
  const tubes = document.createElement("canvas");
  tubes.width = 128;
  tubes.height = 128;
  const ctx = tubes.getContext("2d");
  ctx.fillStyle = "#526068";
  ctx.fillRect(0, 0, 128, 128);
  for (const x of [7, 71]) {
    ctx.fillStyle = "#bee7ff";
    ctx.fillRect(x, 1, 50, 126);
    ctx.fillStyle = "#fffdeb";
    ctx.fillRect(x + 5, 2, 40, 124);
  }
  const lampMap = new T.CanvasTexture(tubes);
  lampMap.colorSpace = T.SRGBColorSpace;
  const lampMat = new T.MeshBasicMaterial({ map: lampMap, toneMapped: false });
  function light(x, y, d, w, length) {
    const mesh = new T.Mesh(cube, lampMat);
    mesh.position.set(x, y, -d);
    mesh.scale.set(w, 0.052, length);
    return add(mesh, "plastic", { lamp: true, wide: w > 0.3 });
  }
  function part(x, y, d, w, h, l, color, kind, opts = {}) {
    const m = new T.Mesh(
      opts.rounded ? round : cube,
      kind === "glass" ? glass : material(color, kind),
    );
    m.position.set(x, y, -d);
    m.scale.set(w, h, l);
    return add(m, kind, opts);
  }
  function pane(x, y, d, h, l, opts = {}) {
    return part(x, y, d, 0.019, h, l, 0, "glass", opts);
  }
  function machine(d) {
    // A recessed metal cabinet, individually supported trays and a separate pane.
    part(-5.13, 1.02, d, 0.74, 2.04, 1.49, 0x18474a, "metal", {
      block: true,
      rounded: true,
    });
    for (const a of [-1, 1]) {
      part(-4.63, 1.02, d + a * 0.714, 0.28, 2.05, 0.07, 0xdaddcf, "metal", {
        block: true,
      });
      B(-4.5, 1.02, d + a * 0.678, 0.025, 1.98, 0.024, 0x87989a);
    }
    part(-4.63, 0.285, d, 0.27, 0.57, 1.38, 0x0c3b43, "metal", { block: true });
    part(-4.63, 1.925, d, 0.26, 0.23, 1.4, 0xf2ead7, "metal");
    sign(
      -4.49,
      1.925,
      d,
      1.34,
      0.19,
      "FRESH  +   •   ফ্রেশ",
      "#faffeb",
      "#117676",
      true,
    );
    sign(
      -4.49,
      0.446,
      d,
      0.89,
      0.125,
      "E  /  RESUPPLY",
      "#143138",
      "#82ffc6",
      true,
    );
    B(-4.49, 0.237, d, 0.03, 0.196, 0.9, 0x121b20);
    B(-4.47, 0.155, d, 0.06, 0.025, 0.96, 0x87989a);
    for (let k = 0; k < 4; k++) {
      const y = 0.585 + k * 0.302;
      const shelf = part(-4.635, y, d, 0.215, 0.036, 1.33, 0xb3b9bc, "metal", {
        items: [],
        hinge: new V(-0.098, 0, 0),
      });
      for (let j = 0; j < 8; j++) {
        const model = makes[(j + k * 2) % makes.length];
        const mesh = new T.Mesh(model.geometry, model.mat);
        mesh.position.set(
          -4.638,
          y + 0.019 + model.size.y / 2,
          -d + 0.564 - j * 0.161,
        );
        const item = add(mesh, model.kind, {
          product: true,
          size: model.size,
          round: model.round,
          physics: false,
        });
        shelf.items.push(item);
      }
      B(-4.727, y + 0.27, d, 0.034, 0.02, 1.31, 0xfff9dd);
      for (let j = 0; j < 8; j++)
        B(
          -4.748,
          y + 0.082,
          d + 0.565 - j * 0.161,
          0.017,
          0.145,
          0.023,
          0xe0e3dc,
        );
    }
    pane(-4.501, 1.19, d, 1.225, 1.348);
    for (let i = -2; i <= 2; i++)
      B(-4.488, 0.329, d + i * 0.137, 0.022, 0.026, 0.092, 0x87989a);
    part(-4.47, 0.33, d + 0.564, 0.064, 0.32, 0.175, 0x192126, "plastic", {
      rounded: true,
    });
    sign(
      -4.432,
      0.409,
      d + 0.564,
      0.138,
      0.059,
      "৳ ৫০",
      "#162528",
      "#96ffd7",
      true,
    );
    B(-4.431, 0.307, d + 0.564, 0.018, 0.018, 0.121, 0x87989a);
    B(-4.432, 0.244, d + 0.564, 0.012, 0.057, 0.066, 0x00745b);
  }
  // Bow the seat along the width and curl the edge into the backrest.
  const bucket = (back) => {
    // Use evenly spaced interior vertices as well as rounded edges. A simple
    // rounded box has a single flat quad across the centre of the cushion.
    const geometry = back
      ? new T.BoxGeometry(0.116, 0.588, 0.642, 6, 16, 16)
      : new T.BoxGeometry(0.662, 0.14, 0.642, 16, 6, 16);
    const radius = back ? 0.056 : 0.068;
    const limit = new V(
      back ? 0.058 : 0.331,
      back ? 0.294 : 0.07,
      0.321,
    ).addScalar(-radius);
    const edge = new V(),
      pt = new V(),
      dark = new T.Color(0xbc692a),
      light = new T.Color(0xffcd80);
    const p = geometry.attributes.position;
    const colors = [];
    for (let i = 0; i < p.count; i++) {
      pt.fromBufferAttribute(p, i);
      for (const axis of ["x", "y", "z"])
        edge[axis] = T.MathUtils.clamp(pt[axis], -limit[axis], limit[axis]);
      pt.sub(edge).setLength(radius).add(edge);
      const { x, y, z } = pt,
        rim = (z / 0.321) ** 2;
      if (back)
        p.setXYZ(
          i,
          x + 0.067 * rim - 0.222 * y + 0.032 * Math.cos(9 * y),
          y - 0.029 * rim,
          z * (1 - 0.71 * y * y),
        );
      else
        p.setXYZ(
          i,
          x,
          y +
            0.05 * rim +
            0.151 * Math.max(0, -x / 0.331) ** 3 -
            0.04 * Math.max(0, x / 0.331) ** 4 +
            0.012 * Math.sin(11 * x),
          z,
        );
      const lit = back
        ? 0.69 + 2.9 * x + 0.42 * y - 0.25 * rim
        : 0.67 + 4 * y - 0.3 * rim;
      const tint = dark.clone().lerp(light, T.MathUtils.clamp(lit, 0, 1));
      colors.push(tint.r, tint.g, tint.b);
    }
    geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    return geometry;
  };
  const shells = [bucket(false), bucket(true)];
  const enamel = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.5,
    metalness: 0.112,
    roughnessMap: grain,
  });
  function seating(d) {
    for (let i = 0; i < 4; i++) {
      const z = d + 2 + (i - 1.5) * 0.688;
      for (const back of [false, true]) {
        const mesh = new T.Mesh(shells[Number(back)], enamel);
        mesh.position.set(back ? -4.82 : -4.48, back ? 0.815 : 0.485, -z);
        add(mesh, back ? "plastic" : "wood", {
          block: true,
          size: back ? new V(0.146, 0.602, 0.623) : new V(0.667, 0.15, 0.619),
        });
      }
      B(-4.504, 0.382, z, 0.458, 0.068, 0.445, 0x313632);
      B(-4.865, 0.618, z, 0.078, 0.506, 0.062, 0x343436, false, 0.145);
    }
    for (const i of [-2, -1, 0, 1, 2]) {
      const z = d + 2 + i * 0.688;
      B(-4.4, 0.593, z, 0.047, 0.343, 0.048, 0x242424, false, -0.53);
      B(-4.675, 0.562, z, 0.054, 0.41, 0.05, 0x242424, false, 0.22);
      part(-4.512, 0.753, z, 0.49, 0.062, 0.074, 0x292622, "rubber", {
        rounded: true,
      });
    }
  }
  function station(d) {
    for (let z of [d + 4]) {
      part(-5.23, 0.47, z, 0.72, 0.94, 0.74, 0xb57548, "wood", {
        block: true,
      });
      part(-5.23, 1.08, z, 0.34, 0.28, 0.4, 0xc8dade, "ceramic", {
        rounded: true,
      });
    }
    part(-5.67, 1.46, d - 1, 0.16, 0.96, 1.36, 0x21383d, "wall", {
      block: true,
    });
    sign(
      -5.576,
      1.46,
      d - 1,
      1.31,
      0.83,
      "MRT 06    →    মতিঝিল",
      "#efe8d9",
      "#036449",
      true,
    );
    pane(-5.542, 1.46, d - 1, 0.956, 1.34);
  }
  function coach(d) {
    for (let dz = 1; dz < 12; dz += 2) {
      for (const s of [-1, 1]) {
        const x = 3.5 + s * 0.97;
        B(x, 2.566, d + dz, 0.171, 0.115, 1.98, 0x87989a);
        for (let i = -4; i <= 4; i++)
          B(x, 2.502, d + dz + i * 0.17, 0.14, 0.032, 0.034, 0x18292e);
      }
      B(3.5, 2.585, d + dz + 1, 1.84, 0.032, 0.023, 0x87989a);
    }
    for (const z of [d + 2, d + 6, d + 10]) {
      B(3.5, 2.598, z, 0.52, 0.05, 1.21, 0x495259);
      light(3.5, 2.55, z, 0.465, 1.128);
    }
    for (const x of [2.72, 4.28]) {
      for (let i = 0; i < 6; i++) {
        const z = d + 1 + i * 2;
        B(x, 2.592, z, 0.226, 0.059, 1.99, 0x556267);
        light(x, 2.54, z, 0.167, 1.88);
      }
    }
    for (let side of [-1, 1]) {
      const x = 3.5 + side * 1.03;
      pane(x, 1.39, d + 0.44, 1.17, 0.45);
      B(x, 1.36, d + 0.67, 0.053, 2.46, 0.052, 0x87989a);
      B(x, 1.37, d + 0.44, 0.042, 0.068, 0.445, 0xdc3227);
      part(x, 1.57, d + 11.52, 0.152, 0.31, 0.255, 0xcd3026, "plastic", {
        rounded: true,
      });
      B(x - side * 0.085, 1.56, d + 11.52, 0.029, 0.065, 0.15, 0xe0e3dc);
      B(x - side * 0.087, 1.56, d + 11.52, 0.03, 0.15, 0.055, 0xe0e3dc);
    }
  }
  return { records, part, pane, machine, seating, station, coach, light };
}
