import * as T from "three";
import { signPanel } from "./breakables.js";

function texture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  draw(
    g,
    (x, y, w, h, color) => {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    },
    (text, x, y, size, color, max = w) => {
      g.textAlign = "center";
      g.font = "bold " + size + "px 'Noto Sans Bengali',sans-serif";
      g.fillStyle = color;
      g.fillText(text, x, y, max);
    },
  );
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function passengerInfo() {
  const line = texture(1536, 208, (g, rect, text) => {
    rect(0, 0, 1536, 208, "#f2eee1");
    rect(0, 0, 174, 208, "#006f56");
    text("MRT", 86, 87, 46, "white");
    text("06", 86, 156, 58, "#ffdb7e");
    rect(174, 94, 1362, 16, "#09825a");
    const stops = [
      ["আগারগাঁও", "Agargaon"],
      ["ফার্মগেট", "Farmgate"],
      ["কারওয়ান বাজার", "Karwan Bazar"],
      ["শাহবাগ", "Shahbag"],
      ["ঢাকা বিশ্ববিদ্যালয়", "Dhaka University"],
      ["সচিবালয়", "Secretariat"],
      ["মতিঝিল", "Motijheel"],
    ];
    stops.forEach(([bn, en], i) => {
      const x = 270 + i * 193;
      text(bn, x, 63, 34, "#122e30", 179);
      text(en, x, 168, 24, "#25353e", 176);
      for (const r of [23, 13]) {
        g.beginPath();
        g.arc(x, 102, r, 0, Math.PI * 2);
        g.fillStyle = r === 23 ? "#09674f" : i === 6 ? "#ff5235" : "white";
        g.fill();
      }
    });
  });
  const screen = texture(1024, 168, (g, rect, text) => {
    rect(0, 0, 1024, 168, "#071719");
    rect(8, 8, 142, 152, "#137c5e");
    text("MRT", 78, 64, 34, "#d3fdf6");
    text("06", 78, 127, 56, "#ffffff");
    text("পরবর্তী স্টেশন    মতিঝিল", 518, 77, 62, "#ffe18a", 652);
    text("NEXT STATION    •    MOTIJHEEL", 518, 133, 33, "#f6b454");
    text("→", 927, 114, 103, "#c1ffc6");
    for (let y = 0; y < 168; y += 5) rect(151, y, 873, 1, "#02090b99");
  });
  const emergency = texture(240, 408, (g, r, text) => {
    r(0, 0, 240, 408, "#dce1dc");
    r(6, 6, 228, 105, "#b92720");
    text("জরুরি", 120, 58, 44, "white");
    text("EMERGENCY", 120, 94, 26, "white");
    for (let i = 0; i < 6; i++) r(48, 142 + i * 14, 144, 6, "#263438");
    for (const [radius, color] of [
      [49, "#304347"],
      [42, "#ffba27"],
      [33, "#d72c21"],
    ]) {
      g.beginPath();
      g.arc(120, 293, radius, 0, Math.PI * 2);
      g.fillStyle = color;
      g.fill();
    }
    text("PUSH TO TALK", 120, 386, 25, "#181f22");
  });
  return [line, screen, emergency].map(
    (map) => new T.MeshBasicMaterial({ map, toneMapped: false }),
  );
}

// All the hardware is authored in carriage coordinates. Reuse each item
// along the three cars, including the curved tubular straps and stanchions.
export function cabin(scene, B, records) {
  const [route, display, sos] = passengerInfo();
  const vinyl = texture(384, 384, (g, r) => {
    r(0, 0, 384, 384, "#677578");
    let seed = 4743;
    const rnd = () =>
      (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 12500; i++)
      r(
        rnd() * 384,
        rnd() * 384,
        1 + rnd() * 2,
        rnd() * 2,
        rnd() < 0.46 ? "#e5f1f763" : "#08171864",
      );
    r(0, 0, 384, 2, "#394548");
    r(0, 2, 384, 1, "#909999");
  });
  vinyl.wrapS = vinyl.wrapT = T.RepeatWrapping;
  vinyl.repeat.set(2, 21);
  const floor = new T.Mesh(
    new T.PlaneGeometry(3.36, 35.88),
    new T.MeshStandardMaterial({
      map: vinyl,
      bumpMap: vinyl,
      bumpScale: 0.001,
      metalness: 0.18,
      roughness: 0.36,
    }),
  );
  floor.position.set(3.5, 0.001, -28);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const chrome = new T.MeshStandardMaterial({
    color: 0xc0cdce,
    metalness: 0.76,
    roughness: 0.23,
  });
  const rubber = new T.MeshStandardMaterial({
    color: 0xe8462e,
    roughness: 0.45,
  });
  const loop = new T.CatmullRomCurve3(
    [
      [0, 0],
      [-0.057, -0.037],
      [-0.095, -0.121],
      [-0.075, -0.148],
      [0.075, -0.148],
      [0.095, -0.121],
      [0.057, -0.037],
    ].map(([x, y]) => new T.Vector3(x, y, 0)),
    true,
  );
  const handles = new T.TubeGeometry(loop, 24, 0.014, 7, true);
  const tube = new T.CylinderGeometry(1, 1, 1, 12);
  const items = new Map([
    [tube, []],
    [handles, []],
  ]);
  const dummy = new T.Object3D();
  function hardware(geo, x, y, z, r = 1, h = 1, turn = false) {
    dummy.position.set(x, y, -z);
    dummy.scale.set(r, h, r);
    dummy.rotation.x = turn ? Math.PI / 2 : 0;
    dummy.updateMatrix();
    items.get(geo).push(dummy.matrix.clone());
  }
  for (const d of [10, 22, 34]) {
    for (const s of [-1, 1]) {
      const rail = 3.5 + s * 0.99;
      hardware(tube, rail, 2.23, d + 6, 0.022, 11.7, true);
      for (let j = 0; j < 16; j++) {
        const z = d + 0.55 + j * 0.72;
        B(rail, 2.116, z, 0.041, 0.231, 0.023, 0x26383c);
        B(rail, 2.22, z, 0.064, 0.057, 0.055, 0xadb4af);
        B(rail, 2.002, z, 0.078, 0.048, 0.044, 0x374144);
        hardware(handles, rail, 1.995, z);
      }
      for (const k of [1.94, 6, 10.08]) {
        hardware(tube, rail, 1.12, d + k, 0.021, 2.24);
        hardware(tube, rail, 0.035, d + k, 0.061, 0.063);
        hardware(tube, rail, 1.29, d + k, 0.023, 0.29);
        B(rail, 2.412, d + k, 0.04, 0.375, 0.046, 0x97a8ad);
      }
      const edge = 3.5 + s * 1.57;
      B(edge, 2.413, d + 6, 0.175, 0.396, 11.76, 0xd6d9d3);
      B(edge - s * 0.089, 2.23, d + 6, 0.028, 0.038, 11.78, 0x314446);
      for (const k of [2.53, 8.76])
        signPanel(
          scene,
          records,
          route,
          edge - s * 0.1,
          2.418,
          d + k,
          3.04,
          0.338,
          (-s * Math.PI) / 2,
          0.018,
        );
      signPanel(
        scene,
        records,
        sos,
        3.5 + s * 1.298,
        1.458,
        d + 0.21,
        0.217,
        0.389,
        0,
        0.031,
      );
      for (const k of [5.47, 11.14]) {
        B(edge - s * 0.1, 2.406, d + k, 0.014, 0.218, 0.658, 0xaeb7ae);
        for (let i = -3; i <= 3; i++)
          B(
            edge - s * 0.115,
            2.41 + i * 0.026,
            d + k,
            0.014,
            0.012,
            0.6,
            0x314348,
          );
      }
    }
    signPanel(
      scene,
      records,
      display,
      3.5,
      2.421,
      d + 11.865,
      1.94,
      0.345,
      0,
      0.029,
    );
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++)
        B(
          3.5 + s * 0.88,
          1.12,
          d + 11.74 + i * 0.054,
          0.078,
          2.21,
          0.031,
          0x273034,
        );
      B(3.5 + s * 0.86, 1.18, d + 11.704, 0.036, 1.82, 0.033, 0xc9aa63);
    }
  }
  for (const [geo, matrices] of items) {
    const group = new T.InstancedMesh(
      geo,
      geo === tube ? chrome : rubber,
      matrices.length,
    );
    matrices.forEach((m, i) => group.setMatrixAt(i, m));
    group.receiveShadow = group.castShadow = true;
    scene.add(group);
  }
}
