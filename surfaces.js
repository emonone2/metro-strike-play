import { deck } from "./src/layout.js";
import * as T from "three";

// Draw once at load time. These maps work in both the hosted and offline editions.
function canvas(width, height, paint) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  paint(c.getContext("2d"));
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function platform(scene) {
  const map = canvas(1024, 1024, (g) => {
    g.fillStyle = "#656057";
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const x = i * 256,
          y = j * 256,
          v = 132 + Math.floor(Math.random() * 11);
        g.fillStyle = "#dad7c9";
        g.fillRect(x, y, 253, 253);
        g.fillStyle = "rgb(" + v + "," + (v - 5) + "," + (v - 13) + ")";
        g.fillRect(x + 2, y + 2, 251, 251);
      }
    const pixels = g.getImageData(0, 0, 1024, 1024);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const variation = (Math.random() - 0.5) * 25;
      for (let k = 0; k < 3; k++) pixels.data[i + k] += variation;
    }
    g.putImageData(pixels, 0, 0);
    // Small mineral specks and scuffs in the terrazzo.
    for (let i = 0; i < 24000; i++) {
      g.fillStyle = i % 2 ? "#ffffff38" : "#2e262838";
      g.fillRect(
        Math.random() * 1024,
        Math.random() * 1024,
        Math.random() * 5,
        Math.random() * 3,
      );
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(deck.width / 2.56, deck.length / 2.56);
  const floor = new T.Mesh(
    new T.PlaneGeometry(deck.width, deck.length),
    new T.MeshStandardMaterial({
      map,
      roughness: 0.39,
      metalness: 0.15,
      bumpMap: map,
      bumpScale: 0.0025,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(deck.x, 0, -deck.d);
  floor.receiveShadow = true;
  scene.add(floor);
  return floor;
}

export function cab(scene, B, sign) {
  function panel(y, d, w, h, r, color, depth = 0.04, lit = false) {
    const p = new T.Shape(),
      x = -w / 2,
      b = -h / 2;
    p.moveTo(x + r, b);
    p.lineTo(-x - r, b);
    p.quadraticCurveTo(-x, b, -x, b + r);
    p.lineTo(-x, -b - r);
    p.quadraticCurveTo(-x, -b, -x - r, -b);
    p.lineTo(x + r, -b);
    p.quadraticCurveTo(x, -b, x, -b - r);
    p.lineTo(x, b + r);
    p.quadraticCurveTo(x, b, x + r, b);
    const mesh = new T.Mesh(
      new T.ExtrudeGeometry(p, {
        depth,
        bevelSegments: 3,
        bevelSize: 0.025,
        bevelThickness: 0.025,
      }),
      new T.MeshStandardMaterial({
        color,
        roughness: 0.28,
        metalness: 0.18,
        emissive: lit ? color : 0,
      }),
    );
    mesh.position.set(3.5, y, -d - depth);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.kind = "train";
    scene.add(mesh);
    return mesh;
  }
  panel(1.27, 9.49, 3.48, 3.03, 0.48, 0xf2f3ef, 0.74);
  panel(0.03, 9.425, 3.3, 0.61, 0.25, 0xd52021, 0.26);
  panel(1.95, 9.42, 3.45, 1.84, 0.46, 0x008459, 0.61);
  panel(1.84, 9.374, 3.02, 1.06, 0.21, 0x0e1920);
  panel(1.84, 9.32, 2.89, 0.94, 0.17, 0x24434a);
  panel(0.03, 9.32, 1.38, 0.59, 0.12, 0x14191c, 0.12);
  B(3.5, 1.83, 9.27, 0.055, 1, 0.04, 0x101a21);
  B(3.5, 0.04, 9.1, 0.57, 0.31, 0.42, 0x485154);
  B(3.5, 0.04, 8.88, 0.35, 0.2, 0.05, 0x1b2427);
  for (let side of [-1, 1]) {
    const x = 3.5 + side * 1.2;
    panel(0.78, 9.432, 0.36, 0.21, 0.1, 0x283739).position.x = x;
    panel(0.78, 9.37, 0.24, 0.11, 0.055, 0xffecc1, 0.02, true).position.x = x;
    B(3.5 + side * 0.75, 1.56, 9.25, 0.87, 0.034, 0.04, 0x14252c, false, -0.46);
    B(3.5 + side * 0.63, 1.77, 9.24, 0.032, 0.57, 0.03, 0x14252c, false, 0.13);
  }
  sign(3.5, 2.58, 9.38, 1.2, 0.29, "মতিঝিল", "#101a1a", "#ffd070");
  sign(3.5, 1.12, 9.37, 0.58, 0.16, "MRT  06", "#007549", "#ffffff");
  sign(4.64, 2.15, 9.28, 0.31, 0.13, "010", "#122428", "#ffffff");
}
