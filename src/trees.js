import * as T from "three";

const V = T.Vector3,
  tau = Math.PI * 2,
  up = new V(0, 1, 0);

// Paint sprays with individual midribs, opposing leaf pairs and flower clusters.
// Each tile starts at the stem, allowing the tips to flex more than the base.
function sprigs(random) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const g = canvas.getContext("2d");
  function leaf(x, y, angle, l, w, palette) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    const color = palette[Math.floor(random() * palette.length)];
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-w, -l * 0.27, -w * 0.87, -l * 0.69, 0, -l);
    g.bezierCurveTo(w * 0.82, -l * 0.64, w, -l * 0.26, 0, 0);
    g.fill();
    g.fillStyle = "#17382b45";
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-w, -l * 0.27, -w * 0.87, -l * 0.69, 0, -l);
    g.fill();
    g.strokeStyle = "#eef99055";
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -l * 0.89);
    g.stroke();
    g.restore();
  }
  for (let tile = 0; tile < 4; tile++) {
    g.save();
    g.translate((tile % 2) * 512, Math.floor(tile / 2) * 512);
    g.beginPath();
    g.rect(4, 4, 504, 504);
    g.clip();
    const mango = tile < 2;
    const greens = mango
      ? ["#274528", "#57782d", "#729637", "#9bb44b", "#467333"]
      : ["#385628", "#7b9d37", "#adc85b", "#549443", "#6d9637"];
    for (let j = 0; j < (mango ? 18 : 25); j++) {
      const a = (random() - 0.5) * 2.12;
      const start = 452 - random() * 155;
      const x = 256 + Math.sin(a) * (164 + random() * 53),
        y = 88 + random() * 116 + Math.abs(a) * 76;
      g.beginPath();
      g.moveTo(256, 495);
      g.quadraticCurveTo(248, start, x, y);
      g.strokeStyle = "#624b2e";
      g.lineWidth = 3.1;
      g.stroke();
      for (let i = 1; i <= 9; i++) {
        const t = i / 9;
        const atX = 256 + (x - 256) * t * t - 16 * t * (1 - t),
          atY = 495 * (1 - t) ** 2 + 2 * (1 - t) * t * start + y * t * t;
        for (const side of [-1, 1])
          leaf(
            atX,
            atY,
            a + side * (0.76 + random() * 0.94),
            mango ? 31 + random() * 41 : 19 + random() * 23,
            mango ? 8 + random() * 6 : 6 + random() * 6,
            greens,
          );
      }
      if (tile === 3 && random() < 0.46) {
        for (let k = 0; k < 19; k++) {
          const fx = x + (random() - 0.5) * 96,
            fy = y + (random() - 0.5) * 69;
          for (let n = 0; n < 5; n++)
            leaf(fx, fy, (tau * n) / 5, 9 + random() * 12, 8, [
              "#ff6628",
              "#fa4016",
              "#d52e12",
              "#ff902e",
            ]);
          g.fillStyle = "#ffd661";
          g.fillRect(fx - 2, fy - 2, 4, 4);
        }
      }
    }
    g.restore();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function bending(material, time) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.gustTime = time;
    shader.vertexShader =
      "uniform float gustTime; attribute float flex;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      // A gust travels down the street. Use local street coordinates, so
      // passing the trees on board the train doesn't change the wind speed.
      float gust=sin(position.z*.52+position.x*.43+gustTime*1.64);
      float breeze=sin(gustTime*3.65+position.z*1.29+position.y*1.15);
      float flutter=sin(position.y*7.+position.x*5.+position.z*6.+gustTime*6.5);
      transformed += vec3(.032*gust+.012*breeze,.018*breeze+.009*flutter,.061*gust+.02*breeze+.009*flutter)*flex;
      `,
      );
  };
  return material;
}

// Curve the leaf sprays over real branch tips, with lighter upper layers.
// Palms use individually tapered leaflets following a drooping central rib.
function crownGeometry() {
  const positions = [],
    uv = [],
    indices = [],
    colors = [],
    flex = [];
  const c = new T.Color();
  function vertex(v, u, w, tile, color, bend) {
    const n = positions.length / 3;
    positions.push(v.x, v.y, v.z);
    colors.push(color.r, color.g, color.b);
    uv.push(
      ((tile % 2) + 0.005 + u * 0.99) / 2,
      (1 - Math.floor(tile / 2) + 0.005 + w * 0.99) / 2,
    );
    flex.push(bend);
    return n;
  }
  function spray(p, angle, pitch, length, width, tile, brightness) {
    const horizontal = new V(Math.cos(angle), 0, Math.sin(angle));
    const cross = new V(-horizontal.z, 0, horizontal.x);
    const axis = horizontal
      .multiplyScalar(Math.cos(pitch))
      .addScaledVector(up, Math.sin(pitch));
    for (let j = 0; j <= 3; j++) {
      const t = j / 3;
      for (let k = 0; k < 3; k++) {
        const v = p
          .clone()
          .addScaledVector(axis, t * length)
          .addScaledVector(cross, (k - 1) * width * 0.5);
        v.y +=
          length * (0.22 * Math.sin(Math.PI * t) - Math.abs(k - 1) * 0.095);
        c.setScalar(brightness * (0.51 + t * 0.59));
        const n = vertex(v, k / 2, t, tile, c, 0.32 + t * 0.89);
        if (j && k) indices.push(n - 4, n - 3, n, n - 4, n, n - 1);
      }
    }
  }
  function blade(root, end, across, w, color, t) {
    const mid = root.clone().lerp(end, 0.42);
    mid.y += 0.065;
    c.setHex(color);
    const n = vertex(root, 0, 0, 0, c, t);
    vertex(mid.clone().addScaledVector(across, w), 0, 0, 0, c, t + 0.18);
    vertex(mid.clone().addScaledVector(across, -w), 0, 0, 0, c, t + 0.22);
    vertex(end, 0, 0, 0, c.multiplyScalar(1.23), t + 0.46);
    indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  }
  function mesh(material) {
    if (!positions.length) return;
    const geo = new T.BufferGeometry();
    for (const [name, array, size] of [
      ["position", positions, 3],
      ["uv", uv, 2],
      ["color", colors, 3],
      ["flex", flex, 1],
    ])
      geo.setAttribute(name, new T.Float32BufferAttribute(array, size));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    geo.boundingSphere.radius += 0.2;
    return new T.Mesh(geo, material);
  }
  return { mesh, spray, blade };
}

export function vegetation(root) {
  let seed = 9067;
  const random = () =>
    ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const time = { value: 0 };
  const leaf = bending(
    new T.MeshBasicMaterial({
      map: sprigs(random),
      side: T.DoubleSide,
      alphaTest: 0.34,
      vertexColors: true,
    }),
    time,
  );
  const palm = bending(
    new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }),
    time,
  );
  const leaves = [];
  let broad, fronds;
  const coords = (p) => [p.x, p.y, -p.z];

  function coconut({ rod, cylinder }, x, y, d) {
    const crown = new V(x, y, -d);
    let prev;
    for (let i = 0; i <= 11; i++) {
      const h = i / 11;
      const p = new V(
        x + Math.sin(h * Math.PI) * 0.49,
        -13.28 + (y + 13.28) * h,
        -d + 0.83 * (1 - h),
      );
      if (prev) rod(coords(prev), coords(p), 0.188 - h * 0.067, 0x826546);
      if (h > 0.68)
        cylinder(p.x, p.y, -p.z, 0.197 - h * 0.063, 0.074, 0x574837);
      prev = p;
    }
    for (let i = 0; i < 6; i++) {
      const base = coords(
        crown.clone().add(new V(0.21 * Math.cos(i), -0.19, 0.21 * Math.sin(i))),
      );
      cylinder(...base, 0.113, 0.26, 0x7c842c);
    }
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4 + random() * 0.32,
        length = 2.92 + random() * 0.56;
      const dir = new V(Math.cos(a), 0, Math.sin(a)),
        side = new V(-dir.z, 0, dir.x);
      const slope = 1.12 - i * 0.135;
      const reach = i < 3 ? 0.58 : 1;
      function spine(t) {
        const p = crown.clone().addScaledVector(dir, reach * length * t);
        p.y += length * (slope * t + 0.92 * t * (1 - t));
        return p;
      }
      for (let j = 0; j < 5; j++)
        rod(
          coords(spine(j / 5)),
          coords(spine((j + 1) / 5)),
          0.04 - j * 0.006,
          0x737837,
          true,
        );
      for (let j = 0; j < 24; j++) {
        const t = 0.083 + j * 0.038;
        const p = spine(t);
        for (const s of [-1, 1]) {
          const w = 0.2 + 0.62 * Math.sin(t * Math.PI);
          const end = p
            .clone()
            .addScaledVector(side, s * w * 0.79)
            .addScaledVector(dir, 0.46 + random() * 0.14);
          end.y -= w * (0.41 + 0.45 * random());
          fronds.blade(
            p,
            end,
            dir,
            0.093,
            [0x446525, 0x769337, 0x466f32, 0x95ac4c, 0x4e7633][j % 5],
            t,
          );
        }
      }
    }
  }
  function broadleaf({ rod }, x, y, d, flame) {
    const base = new V(x, -13.27, -d);
    const crotch = new V(x + 0.23, y - 3.74, -d + 0.29);
    rod(coords(base), coords(crotch), 0.39, 0x594533, true);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + random() * 0.37;
      const spread = i < 2 ? 0.64 : (flame ? 1.97 : 1.52) + random() * 0.43;
      const end = new V(
        x + spread * 0.82 * Math.cos(a),
        y + random() * 0.83 - (flame ? 0.24 : 0.74) * spread,
        -d + spread * Math.sin(a),
      );
      const fork = crotch.clone();
      fork.y -= (i % 3) * 0.53;
      const elbow = fork.clone().lerp(end, 0.52);
      elbow.add(
        new V(0.33 * Math.sin(a), random() * 0.74 - 0.16, 0.36 * Math.cos(a)),
      );
      end.y += 0.38 * Math.sin(i * 21 + d);
      if (i < 2) end.y += flame ? 0.59 : 1.04;
      rod(coords(fork), coords(elbow), 0.144, 0x574634, true);
      rod(coords(elbow), coords(end), 0.096, 0x605036, true);
      const spur = elbow.clone().lerp(end, 0.48);
      spur.x += 0.45 * Math.cos(a + 0.8);
      spur.z += 0.63 * Math.sin(a + 0.8);
      rod(coords(elbow), coords(spur), 0.069, 0x5c4737, true);
      broad.spray(spur, a, 0.09, 1.35, 1.59, flame ? 2 : 1, 0.49);
      broad.spray(spur, a + 1.72, 0.39, 1.29, 1.45, flame ? 2 : 0, 0.6);
      for (let j = 0; j < 10; j++) {
        const angle = j * 2.4 + random() * 0.58;
        const pitch = (j % 4 === 1 ? -0.68 : 0.14) + random() * 1.18;
        const root = end
          .clone()
          .add(
            new V(
              Math.cos(angle) * 0.19,
              random() * 0.32 - 0.29,
              Math.sin(angle) * 0.19,
            ),
          );
        const bright =
          (0.62 + random() * 0.6) *
          (i < 2 ? 1.06 : 0.8) *
          (pitch < 0 ? 0.49 : 1);
        const blossom = flame && (j % 4 === 0 || random() < 0.19);
        broad.spray(
          root,
          angle,
          pitch,
          flame ? 1.42 : 1.69,
          1.37 + random() * 0.7,
          flame ? (blossom ? 3 : 2) : j % 2,
          bright,
        );
      }
    }
  }
  function grow(parts, k, d) {
    if (k % 4 === 0) {
      broad = crownGeometry();
      fronds = crownGeometry();
    }
    for (const side of [-1, 1]) {
      const type = (k + (side < 0 ? 1 : 0)) % 4;
      const dist = d + 4.6 + random() * 2.4;
      const x = side > 0 ? 10.47 : -11.74;
      if (type === 1) coconut(parts, x, 1.19 + random() * 1.46, dist);
      else
        broadleaf(
          parts,
          x,
          (type === 2 ? 1.32 : 0.28) + random() * 1.3,
          dist,
          type === 2,
        );
    }
    if (k % 4 === 3) {
      for (const group of [broad.mesh(leaf), fronds.mesh(palm)]) {
        if (!group) continue;
        group.name = "Street canopy";
        root.add(group);
        leaves.push(group);
      }
    }
  }
  return {
    grow,
    update(clock, camera, settings) {
      time.value = clock;
      const tint =
        settings.darkness === 1
          ? 0x425579
          : settings.darkness === 0.5
            ? 0xd89877
            : 0xffffff;
      leaf.color.setHex(tint);
      palm.color.setHex(tint);
      const z = camera.position.z - root.position.z;
      for (const m of leaves) {
        const sphere = m.geometry.boundingSphere;
        m.visible =
          Math.abs(sphere.center.z - z) <
          sphere.radius + (settings.lighting ? 58 : 32);
      }
    },
  };
}
