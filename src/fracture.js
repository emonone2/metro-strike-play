import * as T from "three";
const V = T.Vector3,
  random = Math.random;
export const shardMaterial = new T.MeshStandardMaterial({
  color: 0xbbecfa,
  transparent: true,
  opacity: 0.66,
  metalness: 0.31,
  roughness: 0.16,
  side: T.DoubleSide,
});

// Clip an impact-centred Voronoi diagram to the pane's edges.
export function cells(w, h, x, y, count) {
  const seeds = [[x, y]];
  for (let i = 1; i < count; i++) {
    const scale = i % 3 === 0 ? 0.42 : 1;
    seeds.push([
      x * (1 - scale) + (random() - 0.5) * w * scale,
      y * (1 - scale) + (random() - 0.5) * h * scale,
    ]);
  }
  return seeds
    .map((a) => {
      let poly = [
        [-w / 2, -h / 2],
        [w / 2, -h / 2],
        [w / 2, h / 2],
        [-w / 2, h / 2],
      ];
      for (const b of seeds) {
        if (a === b) continue;
        const side = (p) =>
          (p[0] - (a[0] + b[0]) / 2) * (b[0] - a[0]) +
          (p[1] - (a[1] + b[1]) / 2) * (b[1] - a[1]);
        const out = [];
        poly.forEach((p, i) => {
          const q = poly[(i + 1) % poly.length],
            d = side(p),
            e = side(q);
          if (d <= 0) out.push(p);
          if (d > 0 !== e > 0) {
            const t = d / (d - e);
            out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
          }
        });
        poly = out;
      }
      return poly;
    })
    .filter((poly) => poly.length >= 3);
}
// The decal lies on the struck face, including horizontal ceiling fixtures
// and angled facade windows. Keep its canvas bounded for mobile devices.
export function crack(record, hit) {
  const { object, point, normal } = hit;
  const frame = object.parent?.userData.door
    ? object.parent
    : (object.frame ?? record.mesh.parent);
  if (!record.fracture) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const tex = new T.CanvasTexture(canvas);
    const size = record.window
      ? 1.88
      : record.board
        ? Math.min(1.27, record.mesh.scale.y * 1.6)
        : record.lamp
          ? 0.37
          : record.product
            ? 0.115
            : 0.59;
    const plane = new T.Mesh(
      new T.PlaneGeometry(size, size),
      new T.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    plane.position.copy(point).addScaledVector(normal, 0.002);
    frame.worldToLocal(plane.position);
    plane.quaternion.setFromUnitVectors(new V(0, 0, 1), normal);
    // Trim the drawn rays to the face so cracks cannot float past the rim.
    if (!record.structural) {
      const mesh = record.mesh;
      const dimensions = record.size ?? mesh.scale;
      const local = plane.position
        .clone()
        .sub(mesh.position)
        .applyQuaternion(mesh.quaternion.clone().invert());
      const relative = mesh.quaternion
        .clone()
        .invert()
        .multiply(plane.quaternion);
      const bounds = new T.Box3().setFromCenterAndSize(new V(), dimensions);
      const pixels = 256 / size;
      const extent = (dir) => {
        const delta = dir.applyQuaternion(relative);
        let reach = size / 2;
        for (const axis of ["x", "y", "z"]) {
          const velocity = delta[axis];
          if (Math.abs(velocity) < 0.001) continue;
          const limit = velocity > 0 ? bounds.max[axis] : bounds.min[axis];
          reach = Math.min(
            reach,
            Math.max(0, (limit - local[axis]) / velocity),
          );
        }
        return reach * pixels;
      };
      const left = extent(new V(-1, 0, 0)),
        top = extent(new V(0, 1, 0));
      const g = canvas.getContext("2d");
      g.beginPath();
      g.rect(
        128 - left,
        128 - top,
        left + extent(new V(1, 0, 0)),
        top + extent(new V(0, -1, 0)),
      );
      g.clip();
    }
    plane.renderOrder = 5;
    frame.add(plane);
    record.fracture = { canvas, tex, plane };
  }
  const { canvas, tex } = record.fracture;
  const g = canvas.getContext("2d");
  const x = 128,
    y = 128,
    span = record.hits === record.threshold ? 48 : 94;
  g.strokeStyle = record.kind === "glass" ? "#e7fffff8" : "#181315f5";
  g.lineWidth = record.window ? 3 : 2;
  g.shadowColor = record.kind === "glass" ? "#15242a" : "#ffeece";
  g.shadowBlur = 1.6;
  g.beginPath();
  let prev = [];
  for (let i = 0; i <= 13; i++) {
    const a = ((i + random() * 0.6) * Math.PI * 2) / 13;
    let u = x,
      v = y;
    const path = [];
    for (let j = 0; j < 6; j++) {
      const step = span * (0.04 + j * 0.06) * (0.35 + random()),
        angle = a + random() * 0.48 - 0.24;
      g.moveTo(u, v);
      u += step * Math.cos(angle);
      v += step * Math.sin(angle);
      g.lineTo(u, v);
      if (prev[j] && random() > 0.56 - j * 0.035) g.lineTo(...prev[j]);
      path.push([u, v]);
    }
    prev = path;
  }
  g.stroke();
  tex.needsUpdate = true;
}
export function removeCrack(record) {
  if (!record.fracture) return;
  const { plane, tex } = record.fracture;
  plane.removeFromParent();
  plane.material.dispose();
  plane.geometry.dispose();
  tex.dispose();
  record.fracture = null;
}
