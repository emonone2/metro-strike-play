import { bays } from "./rollingStock.js";
import { signPanel } from "./breakables.js";
import { deck } from "./layout.js";
import * as T from "three";

// Bilingual wayfinding, based on the hanging boards and platform layout in
// the reference. Each design is drawn once and shared down the platform.
function graphic(width, height, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d");
  const rect = (x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  const text = (str, x, y, size, color = "#193334", center = false) => {
    g.font = "bold " + size + "px 'Noto Sans Bengali',Arial,sans-serif";
    g.fillStyle = color;
    g.textAlign = center ? "center" : "left";
    g.fillText(str, x, y, center ? width - 16 : width - x - 12);
  };
  paint(g, rect, text);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({ map, toneMapped: false });
}
export function stationDetails(scene, B, records, light) {
  const route = graphic(1024, 320, (g, rect, text) => {
    rect(0, 0, 1024, 320, "#f8f6ed");
    rect(0, 174, 952, 35, "#008856");
    g.fillStyle = "#008856";
    g.beginPath();
    g.moveTo(945, 163);
    g.lineTo(1003, 191);
    g.lineTo(945, 220);
    g.fill();
    rect(480, 174, 64, 35, "#dc4834");
    rect(221, 36, 92, 90, "#c86b32");
    rect(229, 44, 76, 74, "#fff9ea");
    text("06", 267, 99, 45, "#273a35", true);
    text("মতিঝিল", 540, 104, 91, "#111e26", true);
    text("M O T I J H E E L", 540, 150, 31, "#3b4743", true);
    text("ঢাকা বিশ্ববিদ্যালয়", 38, 257, 32);
    text("Dhaka University", 38, 296, 27);
    text("মতিঝিল", 512, 255, 36, "#283435", true);
    text("Motijheel", 512, 297, 35, "#182020", true);
    text("কমলাপুর", 803, 257, 32);
    text("Kamalapur", 803, 296, 27);
  });
  const departures = graphic(1024, 276, (g, rect, text) => {
    rect(0, 0, 1024, 276, "#10191c");
    text(
      "02   NORTHBOUND       TIME           DESTINATION               LINE",
      28,
      43,
      27,
      "#f1eeda",
    );
    for (const i of [0, 1]) {
      const y = i * 96 + 62;
      rect(25, y, 166, 77, "#e69542");
      text(i ? "LOCAL" : "MRT", 108, y + 53, 42, "#161a18", true);
      text(i ? "17:32" : "17:26", 216, y + 55, 54, "#ffc765");
      text(i ? "উত্তরা উত্তর" : "আগারগাঁও", 448, y + 57, 51, "#ffc765");
      text("06", 856, y + 55, 54, "#98e599");
    }
    for (let j = 0; j < 276; j += 5) rect(0, j, 1024, 1, "#05090970");
  });
  const clock = graphic(256, 256, (g, rect) => {
    rect(0, 0, 256, 256, "#192323");
    g.fillStyle = "#d7efd4";
    g.beginPath();
    g.arc(128, 128, 119, 0, 7);
    g.fill();
    g.translate(128, 128);
    for (let i = 0; i < 60; i++) {
      g.rotate(Math.PI / 30);
      rect(-2, 89 + (i % 5 ? 12 : 0), i % 5 ? 2 : 5, i % 5 ? 8 : 20, "#334741");
    }
    g.rotate(2.74);
    rect(-3, -91, 6, 97, "#102021");
    g.rotate(0.11);
    rect(-5, -57, 10, 64, "#15251d");
  });
  const exit = graphic(512, 104, (g, rect, text) => {
    rect(0, 0, 512, 104, "#ffca39");
    text("↑   বাহির     Exit    01", 28, 76, 57, "#23221d");
  });
  const caution = graphic(768, 82, (g, rect, text) => {
    rect(0, 0, 768, 82, "#eee9d9");
    rect(0, 29, 768, 52, "#be352c");
    text(
      "⚠    MIND THE GAP       •       সাবধানে উঠুন",
      384,
      68,
      33,
      "#fff9dc",
      true,
    );
  });
  const ad = graphic(320, 576, (g, rect, text) => {
    rect(0, 0, 320, 576, "#a1251a");
    text("তাজা", 160, 131, 95, "#fff1cc", true);
    text("EVERY DAY", 160, 175, 31, "#ffe3b1", true);
    g.save();
    g.translate(163, 343);
    g.rotate(0.23);
    rect(-62, -120, 124, 245, "#132f38");
    rect(-64, -128, 128, 11, "#d3d6bd");
    rect(-64, 117, 128, 10, "#d3d6bd");
    text("BLACK", 0, -10, 33, "#ffe5c0", true);
    text("TEA", 0, 40, 39, "#ffe5c0", true);
    g.restore();
    rect(0, 516, 320, 60, "#13272a");
    text("D H A K A   •   0 6", 160, 555, 23, "white", true);
  });
  const board = (...args) => signPanel(scene, records, ...args);
  const steel = 0x87989a,
    dark = 0x18292e,
    white = 0xe0e3dc;
  // Low canopy with exposed purlins, cable trays and twin fluorescent fittings.
  for (let x = -8; x <= 1; x++) {
    B(x, 4.18, 25, 0.97, 0.083, deck.length, 0x4e5556);
    B(x + 0.47, 4.07, 25, 0.085, 0.26, deck.length, dark);
    B(x + 0.47, 3.93, 25, 0.17, 0.05, deck.length, steel);
  }
  for (const x of [-5.24, -2.56, -2.32, 0.84])
    B(x, 3.8, 25, 0.057, 0.067, deck.length, dark);
  for (let d = deck.firstColumn; d <= deck.lastColumn; d += 3) {
    B(deck.x, 3.84, d, deck.width, 0.17, 0.15, steel);
    B(deck.x, 3.73, d, deck.width, 0.05, 0.23, dark);
    for (const x of [-1.92, 0.57, -5.35, -7.63]) {
      B(x, 3.69, d + 1.5, 0.25, 0.089, 2.51, dark);
      light(x, 3.617, d + 1.5, 0.203, 2.46);
    }
    for (let j = 0; j < 6; j++)
      B(-2.44, 3.78, d + j * 0.5, 0.47, 0.036, 0.041, steel);
    if (d % 6) continue;
    for (const a of [-1, 1])
      B(-3.9 + a * 0.54, 3.31, d, 1.4, 0.127, 0.2, steel, false, a * 0.69);
    for (let i = -2; i <= 2; i++)
      B(
        -3.9 + i * 0.106,
        2.89,
        d - 0.261,
        0.053,
        0.19,
        0.023,
        0xdc3227,
        false,
        -0.48,
      );
    for (const x of [-2.98, -0.66]) B(x, 3.55, d, 0.036, 0.55, 0.036, dark);
    if (d % 12 === 0) {
      board(route, -1.82, 2.97, d, 3.04, 0.974, 0, 0.11);
    } else {
      board(departures, -1.82, 3.08, d, 3.18, 0.89, 0, 0.13);
      board(clock, -3.76, 3.09, d - 0.28, 0.65, 0.65);
      board(exit, -2.38, 2.45, d - 0.07, 1.67, 0.34);
      board(ad, -4.995, 1.26, d + 1.238, 0.82, 1.42);
    }
  }
  for (let d = deck.near + 1; d < deck.far; d += 2) {
    if (bays.includes(d)) continue;
    board(caution, 1.405, 0.991, d + 0.442, 0.806, 0.092, -Math.PI / 2, 0.012);
    B(1.405, 0.988, d - 0.685, 0.029, 0.069, 0.09, 0xe9be46);
  }
}
