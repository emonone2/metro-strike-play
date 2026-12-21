import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { grain } from "./fixtures.js";

// Build each first-person model once. All fixed pieces of the same finish
// share a draw call, including the ridges on the rails and gloves.
const models = [];
export function weaponModel(type) {
  if (models[type]) return models[type];
  const smg = type === 1,
    pump = type === 2,
    pistol = type === 3;
  const model = new T.Group(),
    parts = new Map();
  function finish(color, metalness = 0.62, roughness = 0.33) {
    return new T.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      roughnessMap: grain,
      emissive: color,
      emissiveIntensity: 0.105,
    });
  }
  const graphite = finish(0x313b42),
    steel = finish(0x77848c, 0.75, 0.28),
    carbon = finish(0x191f22, 0.26, 0.58),
    rubber = finish(0x0d1216, 0.06, 0.69),
    jacket = finish(0x414a42, 0.06, 0.91),
    leather = finish(0x292b27, 0.08, 0.72),
    alloy = finish([0x6a716b, 0x366469, 0x7e4534, 0x8c9398][type]),
    trim = finish([0xf4af45, 0x59e2c9, 0xff7541, 0xe7d8b2][type], 0.38),
    brass = finish(0xe8af5a, 0.7, 0.26);
  const half = Math.PI * 0.5;
  function add(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    if (!parts.has(mat)) parts.set(mat, []);
    parts.get(mat).push(geo.index ? geo.toNonIndexed() : geo);
  }
  function block(mat, x, y, z, w, h, d, r = 0.003, rx = 0, ry = 0, rz = 0) {
    add(
      r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
      mat,
      x,
      y,
      z,
      rx,
      ry,
      rz,
    );
  }
  function tube(mat, x, y, z, r, len, rx = half, rz = 0, sides = 20) {
    add(new T.CylinderGeometry(r, r, len, sides), mat, x, y, z, rx, 0, rz);
  }
  function fastener(x, y, z) {
    tube(steel, x, y, z, 0.008, 0.005, 0, half);
    tube(rubber, x - 0.003, y, z, 0.004, 0.002, 0, half, 6);
  }
  const muzzle = [-0.58, -0.395, -0.72, -0.195][type];
  const back = pistol ? 0.126 : 0.18;
  const top = pistol ? 0.079 : 0.062;
  // Machined receiver, bevelled slide and recessed ejection port.
  block(graphite, 0, -0.014, 0.03, 0.101, 0.115, 0.305, 0.015);
  block(alloy, 0, top - 0.033, back - 0.158, 0.109, 0.069, 0.316, 0.011);
  block(carbon, 0, -0.046, back - 0.16, 0.11, 0.028, 0.32, 0.006);
  block(steel, 0, top - 0.003, back - 0.135, 0.077, 0.011, 0.247, 0.005);
  block(rubber, 0.039, top, -0.027, 0.036, 0.012, 0.095, 0.004);
  tube(brass, 0.043, top + 0.005, -0.024, 0.008, 0.068);
  tube(steel, 0.043, top + 0.005, 0.012, 0.009, 0.006);
  for (const s of [-1, 1]) {
    block(carbon, s * 0.055, 0.012, -0.065, 0.005, 0.047, 0.103, 0.002);
    block(alloy, s * 0.058, 0.01, -0.068, 0.003, 0.035, 0.088, 0.001);
    for (let j = 0; j < 3; j++)
      block(
        trim,
        s * 0.061,
        0.014,
        -0.084 + j * 0.014,
        0.003,
        0.016,
        0.006,
        0,
        -0.42,
      );
    for (let j = 0; j < 7; j++)
      block(
        graphite,
        s * 0.054,
        top - 0.027,
        back - 0.015 - j * 0.009,
        0.006,
        0.042,
        0.004,
        0.001,
        -0.3,
      );
  }
  for (const z of [-0.105, -0.034, 0.067, 0.149]) fastener(-0.056, -0.039, z);
  // Charging handle, safety and trigger guard.
  block(graphite, -0.071, 0.024, -0.002, 0.043, 0.016, 0.016);
  block(carbon, -0.092, 0.024, 0.005, 0.014, 0.024, 0.037);
  tube(steel, -0.06, -0.042, 0.012, 0.014, 0.011, 0, half);
  block(rubber, -0.069, -0.048, 0.029, 0.011, 0.012, 0.045, 0.004, 0.35);
  block(carbon, 0, -0.142, 0.018, 0.035, 0.012, 0.095);
  block(graphite, 0, -0.103, -0.029, 0.036, 0.084, 0.009);
  block(steel, 0, -0.093, 0.025, 0.013, 0.048, 0.012, 0.003, 0.2);
  block(carbon, 0, -0.132, 0.104, 0.078, 0.19, 0.1, 0.018, -0.22);
  tube(steel, 0, 0.015, (muzzle - 0.102) * 0.5, 0.028, -muzzle - 0.102);
  for (let j = 0; j < 3; j++)
    tube(
      j === 1 ? alloy : carbon,
      0,
      0.015,
      muzzle + 0.008 + j * 0.021,
      0.036,
      0.018,
    );
  if (!pistol) {
    const end = muzzle + (pump ? 0.24 : smg ? 0.083 : 0.13);
    const length = -end - 0.108,
      center = end + length / 2;
    block(graphite, 0, 0.01, center, 0.094, 0.106, length, 0.019);
    if (pump)
      tube(carbon, 0, -0.056, (muzzle - 0.065) * 0.5, 0.033, -muzzle - 0.14);
    block(
      pump ? alloy : carbon,
      0,
      -0.042,
      center,
      0.115,
      0.075,
      length,
      0.019,
    );
    const ribs = Math.round(length / 0.025);
    for (let j = 0; j < ribs; j++) {
      const z = end + 0.015 + j * 0.025;
      block(pump ? carbon : graphite, 0, -0.049, z, 0.118, 0.072, 0.009, 0.004);
      for (const s of [-1, 1])
        block(rubber, s * 0.047, 0.026, z, 0.005, 0.025, 0.016, 0.002);
    }
    block(graphite, 0, 0.071, (end + 0.162) / 2, 0.067, 0.016, 0.162 - end);
    for (let z = end + 0.01; z < 0.16; z += 0.017)
      block(steel, 0, 0.082, z, 0.077, 0.012, 0.011, 0.002);
    block(carbon, 0, 0.085, end + 0.022, 0.053, 0.056, 0.022, 0.005);
    block(trim, 0, 0.116, end + 0.022, 0.009, 0.018, 0.008);
    // The rifle uses the embedded reflex sight. The compact and pump
    // variants have a low open bridge and a round hood respectively.
    if (smg || pump) {
      block(carbon, 0, 0.101, 0.052, 0.093, 0.027, 0.114, 0.004);
      block(alloy, 0, 0.115, 0.05, 0.078, 0.012, 0.1, 0.003);
      block(trim, 0, 0.107, 0.111, 0.067, 0.004, 0.004, 0.001);
      if (pump) {
        for (const [z, r, mat] of [
          [0.024, 0.012, graphite],
          [0.047, 0.013, carbon],
          [0.068, 0.013, graphite],
          [0.08, 0.007, alloy],
          [0.087, 0.004, steel],
        ])
          add(new T.TorusGeometry(0.054, r, 8, 36), mat, 0, 0.164, z);
        tube(graphite, -0.067, 0.164, 0.045, 0.024, 0.039, 0, half);
        tube(steel, -0.087, 0.164, 0.045, 0.018, 0.005, 0, half);
      } else {
        for (const side of [-1, 1]) {
          block(
            graphite,
            side * 0.047,
            0.155,
            0.031,
            0.013,
            0.087,
            0.039,
            0.006,
            0,
            0,
            -0.12 * side,
          );
          block(trim, side * 0.051, 0.18, 0.052, 0.009, 0.013, 0.002, 0.001);
          for (let j = 0; j < 2; j++)
            tube(
              steel,
              side * 0.048,
              0.101,
              0.029 + j * 0.055,
              0.012,
              0.012,
              0,
              half,
              8,
            );
        }
        block(graphite, 0, 0.198, 0.031, 0.115, 0.013, 0.037, 0.006);
      }
    }
    // Receiver extension and cheek rest
    tube(graphite, 0, -0.007, 0.238, 0.041, 0.107);
    tube(steel, 0, -0.007, 0.217, 0.045, 0.015);
    block(carbon, 0, -0.016, 0.3, 0.089, 0.112, 0.123, 0.02);
    block(alloy, 0, 0.012, 0.301, 0.095, 0.058, 0.116, 0.013);
    for (let i = 0; i < 5; i++)
      block(graphite, 0, 0.038, 0.265 + 0.017 * i, 0.072, 0.011, 0.01);
    block(trim, 0, 0.013, 0.245, 0.095, 0.031, 0.006, 0.002);
    if (!pump) {
      block(
        alloy,
        0,
        -0.151,
        -0.087,
        0.078,
        0.216,
        smg ? 0.063 : 0.099,
        0.01,
        0.12,
      );
      for (let j = 0; j < 3; j++)
        block(
          graphite,
          -0.039,
          -0.15,
          -0.103 + 0.019 * j,
          0.005,
          0.158,
          0.007,
          0.002,
          0.12,
        );
    }
    // Support arm, cuff and curled fingers wrapped around the fore-end.
    const grip = smg ? -0.207 : pump ? -0.341 : -0.282;
    block(
      jacket,
      -0.193,
      -0.224,
      grip + 0.172,
      0.132,
      0.148,
      0.49,
      0.057,
      0.58,
      -0.49,
    );
    block(
      leather,
      -0.167,
      -0.166,
      grip + 0.122,
      0.146,
      0.136,
      0.085,
      0.028,
      0.55,
      -0.47,
    );
    block(
      alloy,
      -0.168,
      -0.172,
      grip + 0.133,
      0.152,
      0.139,
      0.016,
      0.008,
      0.55,
      -0.47,
    );
    for (let i = 0; i < 5; i++)
      block(
        i === 1 ? graphite : leather,
        -0.134 - i * 0.009,
        -0.123 - i * 0.006,
        grip + 0.066 + i * 0.014,
        0.143,
        0.127,
        0.022,
        0.01,
        0.48,
        -0.57,
      );
    block(
      leather,
      -0.084,
      -0.068,
      grip,
      0.124,
      0.125,
      0.166,
      0.042,
      -0.21,
      -0.38,
    );
    block(
      carbon,
      -0.125,
      -0.039,
      grip + 0.015,
      0.04,
      0.079,
      0.117,
      0.016,
      -0.21,
      -0.31,
    );
    for (let j = 0; j < 4; j++) {
      const z = grip - 0.065 + 0.036 * j;
      block(leather, -0.013, -0.093, z, 0.136, 0.046, 0.036, 0.016, 0, 0, 0.1);
      block(rubber, 0.054, -0.06, z, 0.035, 0.074, 0.034, 0.014, 0, 0, -0.27);
      block(
        graphite,
        -0.133,
        -0.024,
        z + 0.017,
        0.035,
        0.048,
        0.027,
        0.013,
        0.12,
        -0.27,
      );
    }
    block(
      leather,
      -0.077,
      0.004,
      grip - 0.015,
      0.043,
      0.057,
      0.117,
      0.02,
      0.28,
      0.14,
    );
    block(
      carbon,
      -0.072,
      0.021,
      grip - 0.064,
      0.042,
      0.042,
      0.056,
      0.017,
      0.28,
    );
    block(
      trim,
      -0.15,
      -0.038,
      grip + 0.026,
      0.004,
      0.006,
      0.038,
      0.001,
      0,
      -0.29,
    );
  } else {
    block(carbon, 0, 0.084, 0.101, 0.086, 0.019, 0.037, 0.004);
    for (const s of [-1, 1]) {
      block(graphite, s * 0.03, 0.099, 0.103, 0.022, 0.036, 0.033, 0.004);
      tube(trim, s * 0.03, 0.107, 0.121, 0.004, 0.003);
    }
    block(graphite, 0, 0.092, -0.145, 0.012, 0.029, 0.018);
    block(trim, 0, 0.105, -0.132, 0.007, 0.009, 0.009);
  }
  block(jacket, 0.14, -0.195, 0.274, 0.126, 0.147, 0.294, 0.049, 0.18, 0.47);
  block(leather, 0.034, -0.115, 0.142, 0.116, 0.132, 0.149, 0.043, 0, 0.16);
  for (let j = 0; j < 3; j++)
    block(
      carbon,
      -0.016,
      -0.126 - 0.028 * j,
      0.073,
      0.091,
      0.031,
      0.094,
      0.014,
      -0.13,
    );
  for (const [mat, geos] of parts) {
    const mesh = new T.Mesh(mergeGeometries(geos), mat);
    mesh.receiveShadow = true;
    model.add(mesh);
  }
  // Engraved rear plate and witness marks face the camera.
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ink = canvas.getContext("2d");
  ink.fillStyle = "#12191c";
  ink.fillRect(0, 0, 256, 64);
  ink.fillStyle = ["#ffb856", "#84fedf", "#ff7447", "#e0c387"][type];
  for (let j = 0; j < 3; j++) {
    ink.save();
    ink.translate(26 + j * 16, 13);
    ink.transform(1, 0, -0.36, 1, 0, 0);
    ink.fillRect(0, 0, 10, 38);
    ink.restore();
  }
  ink.font = "900 37px monospace";
  ink.fillText(["KITE 06", "SWIFT", "THDR 8", "DELTA 9"][type], 83, 45);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const plate = new T.Mesh(
    new T.PlaneGeometry(0.075, 0.018),
    new T.MeshBasicMaterial({ map, toneMapped: false }),
  );
  plate.position.set(
    0,
    pistol ? 0.052 : type === 0 ? 0.063 : 0.049,
    type === 0 ? 0.198 : back + 0.002,
  );
  model.add(plate);
  const dot = new T.Mesh(
    new T.SphereGeometry(0.0021, 10, 8),
    new T.MeshBasicMaterial({ color: 0xff5234, toneMapped: false }),
  );
  dot.position.set(0, 0.164, 0.07);
  if (!pistol) model.add(dot);
  const flare = new T.ConeGeometry(0.79, 1, 6)
    .rotateX(-half)
    .translate(0, 0, -0.5);
  const flash = new T.Mesh(
    flare,
    new T.MeshBasicMaterial({
      color: 0xffbc58,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  flash.position.set(0, 0.015, muzzle);
  flash.visible = false;
  model.add(flash);
  return (models[type] = { model, flash });
}
