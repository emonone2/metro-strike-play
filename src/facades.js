import * as T from "three";

// Shared tiles keep all the painted details in one texture. A facade tile
// covers one bay of one floor. Sills, balconies and sunshades are 3D.
export const finishes = [
  ["#dbc7a8", "#99513e"],
  ["#c0c8b5", "#3e786f"],
  ["#e3d5ba", "#935742"],
  ["#d4aaa0", "#6c4840"],
  ["#bf6443", "#e3d3bc"],
  ["#cad0d1", "#33505b"],
];
export function facadeAtlas(random) {
  const c = document.createElement("canvas");
  const cell = 340;
  c.width = c.height = cell * 6;
  const g = c.getContext("2d");
  const rect = (x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  function fade(x, y, w, h, a, b, across = false) {
    const gradient = g.createLinearGradient(
      x,
      y,
      x + (across ? w : 0),
      y + (across ? 0 : h),
    );
    gradient.addColorStop(0, a);
    gradient.addColorStop(1, b);
    rect(x, y, w, h, gradient);
  }
  function tile(i, paint) {
    g.save();
    g.translate((i % 6) * cell, Math.floor(i / 6) * cell);
    g.beginPath();
    g.rect(0, 0, cell, cell);
    g.clip();
    paint();
    g.restore();
  }
  function masonry(row) {
    rect(0, 0, 340, 340, finishes[row][0]);
    if (row === 4) {
      for (let j = 0; j < 34; j++)
        for (let i = -1; i < 12; i++) {
          rect(
            i * 29 + (j % 2) * 14,
            j * 10,
            28,
            9,
            random() > 0.45 ? "#63342846" : "#ffc08240",
          );
        }
    }
    for (let j = 0; j < 210; j++) {
      const x = random() * 340,
        y = random() * 340;
      rect(
        x,
        y,
        random() * 24,
        random() * 12,
        random() > 0.5 ? "#38251909" : "#fff6e410",
      );
    }
    for (let j = 0; j < 45; j++)
      fade(
        random() * 340,
        0,
        random() * 7,
        random() * 140,
        "#33291036",
        "#42342c00",
      );
    fade(0, 0, 340, 60, "#33221c75", "#251a1200");
    fade(0, 305, 340, 35, "#382a1600", "#54403039");
  }
  function windowPane(x, y, w, h, doors = false) {
    rect(x - 7, y - 7, w + 14, h + 14, "#eedfce");
    rect(x - 4, y - 4, w + 8, h + 9, "#282723");
    fade(x, y, w, h, "#455256", "#111d20");
    const n = doors ? 3 : 4;
    for (let j = 0; j < n; j++) {
      const a = x + (j * w) / n;
      if (random() < 0.5) {
        const shade = ["#9b7760", "#869087", "#cbbba2", "#54737a"][
          Math.floor(random() * 4)
        ];
        rect(a, y, w / n - 3, h, shade);
        for (let q = 0; q < w / n - 4; q += 6)
          fade(a + q, y, 6, h, "#0c171d6e", "#17151210", true);
      }
      fade(a, y, w / n - 3, h, "#b8dad858", "#15303a29");
      rect(a, y, 3, h, "#132125");
      rect(a + 2, y, 1, h, "#cbc1a4");
    }
    rect(x, y + h * 0.24, w, 5, "#1b262a");
    fade(x - 3, y, w + 6, 32, "#110e0db8", "#17151200");
    fade(x, y, 16, h, "#161b1ea6", "#15171800", true);
    if (!doors) {
      for (let j = 0; j < 9; j++)
        rect(x, y + 6 + (j * h) / 9, w, 2.5, "#111a1cd9");
      for (let j = 0; j < 5; j++)
        rect(x + 14 + (j * w) / 5, y, 2.3, h, "#0f181bd6");
      for (let j = 0; j < 13; j++)
        fade(
          x + random() * w,
          y + h + 5,
          random() * 7,
          random() * 65,
          "#33220f47",
          "#574c3100",
        );
    }
  }
  for (let i = 0; i < 6; i++) {
    tile(i, () => {
      masonry(i);
      windowPane(56, 82, 228, 158);
    });
    tile(6 + i, () => {
      masonry(i);
      windowPane(44, 62, 252, 273, true);
      fade(0, 0, 340, 325, "#120f13b8", "#1521251a");
    });
    tile(12 + i, () => {
      masonry(i);
      if (i % 2 === 0) windowPane(114, 89, 112, 143);
    });
    tile(18 + i, () => {
      const tone = [
        "#456275",
        "#476271",
        "#406770",
        "#334649",
        "#597988",
        "#6d8587",
      ][i];
      rect(0, 0, 340, 340, tone);
      fade(0, 0, 340, 320, "#cbe5e644", "#202c3072");
      for (let j = 0; j < 12; j++)
        rect(
          random() * 340,
          random() * 110 + 190,
          random() * 42 + 12,
          150,
          "#12233030",
        );
      for (let j = 0; j < 3; j++) {
        if (random() < 0.32)
          for (let y = 40; y < 225; y += 6)
            rect(j * 113, y, 113, 3, "#d6d5be62");
        rect(j * 113, 0, 7, 340, "#1e292d");
        rect(j * 113 + 6, 0, 2, 340, "#9ba7a0");
        if (random() < 0.2) rect(j * 113 + 30, 75, 53, 6, "#ffffca90");
      }
      for (const y of [0, 69, 292]) rect(0, y, 340, 7, "#1e292d");
      rect(0, 299, 340, 41, "#101b238f");
    });
  }
  const shops = [
    ["সুরভী ফার্মেসি", "SURABHI PHARMACY", "#096856"],
    ["মতিঝিল প্লাজা", "MOTIJHEEL PLAZA", "#942f24"],
    ["নগর ব্যাংক", "NAGAR BANK", "#17486c"],
    ["ঢাকা বস্ত্রালয়", "DHAKA TEXTILES", "#96304b"],
    ["প্রভাত টাওয়ার", "PROBHAT TOWER", "#29574a"],
    ["চিত্রা ইলেকট্রনিক্স", "CHITRA ELECTRONICS", "#265982"],
  ];
  for (const [i, [bangla, english, bg]] of shops.entries())
    tile(24 + i, () => {
      rect(0, 0, 340, 340, bg);
      rect(9, 14, 322, 8, "#ffe9b1");
      rect(9, 316, 322, 8, "#ffe9b1");
      g.save();
      g.scale(1, 3);
      g.textAlign = "center";
      g.font = "bold 38px 'Noto Sans Bengali',sans-serif";
      g.fillStyle = "#fff9db";
      g.fillText(bangla, 170, 57, 312);
      g.font = "bold 16px Arial";
      g.fillText(english, 170, 88, 290);
      g.restore();
    });
  tile(30, () => {
    rect(0, 0, 340, 340, "#d7d6c8");
    for (let i = 0; i < 20; i++) rect(240, 30 + i * 14, 75, 6, "#888983");
    for (const r of [107, 97, 81, 65, 49, 32, 17]) {
      g.beginPath();
      g.ellipse(122, 170, r, r * 1.39, 0, 0, Math.PI * 2);
      g.fillStyle = "#213034";
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = "#a9aaa2";
      g.stroke();
    }
    rect(248, 53, 54, 22, "#5681a4");
  });
  tile(31, () => {
    rect(0, 0, 340, 340, "#e5b632");
    rect(9, 10, 322, 320, "#212020");
    rect(17, 18, 306, 304, "#ffce45");
    g.beginPath();
    for (const [x, y] of [
      [180, 36],
      [103, 155],
      [155, 155],
      [116, 239],
      [238, 125],
      [185, 125],
      [221, 36],
    ])
      g.lineTo(x, y);
    g.fillStyle = "#211d20";
    g.fill();
    g.textAlign = "center";
    g.font = "bold 48px 'Noto Sans Bengali', sans-serif";
    g.fillText("বিপদ", 170, 298);
  });
  for (let i = 32; i < 36; i++)
    tile(i, () => {
      rect(
        0,
        0,
        340,
        340,
        ["#962e41", "#14697b", "#c69331", "#d8c3b0"][i - 32],
      );
      for (let j = 0; j < 20; j++)
        fade(j * 18, 0, 18, 340, "#ffffff1d", "#00000033", true);
      for (const y of [12, 21, 312, 321]) rect(0, y, 340, 5, "#eddbadb5");
    });
  const pixels = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const n = (random() - 0.5) * 18;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += n;
  }
  g.putImageData(pixels, 0, 0);
  const atlas = new T.CanvasTexture(c);
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.anisotropy = 4;
  return atlas;
}
