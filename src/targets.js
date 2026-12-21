import * as T from "three";

// Cache a local tree for each independently translating reference frame.
// Ask Three for the exact triangle and normal only on candidate meshes.
function partition(entries) {
  const bounds = entries.reduce(
    (box, item) => box.union(item.bounds),
    new T.Box3(),
  );
  if (entries.length <= 12) return { bounds, entries };
  const size = bounds.getSize(new T.Vector3());
  const axis =
    size.x > size.z && size.x > size.y ? "x" : size.z > size.y ? "z" : "y";
  entries.sort(
    (a, b) =>
      a.bounds.min[axis] +
      a.bounds.max[axis] -
      (b.bounds.min[axis] + b.bounds.max[axis]),
  );
  const mid = entries.length >> 1;
  return {
    bounds,
    left: partition(entries.slice(0, mid)),
    right: partition(entries.slice(mid)),
  };
}
export class TargetIndex {
  constructor(targets) {
    this.moving = [];
    const groups = new Map();
    for (const mesh of targets) {
      if (mesh.parent?.userData.door) {
        this.moving.push(mesh);
        continue;
      }
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const count = mesh.isInstancedMesh ? mesh.count : 1;
      for (let i = 0; i < count; i++) {
        if (!groups.has(mesh.frame)) groups.set(mesh.frame, []);
        const entries = groups.get(mesh.frame);
        const target = new T.Mesh(mesh.geometry, mesh.material);
        target.userData = mesh.userData.parts?.[i]
          ? { part: mesh.userData.parts[i] }
          : mesh.userData.panes
            ? { part: mesh.userData.panes[i] }
            : mesh.userData;
        target.frame = mesh.frame;
        target.matrixWorld.copy(mesh.matrixWorld);
        if (mesh.isInstancedMesh) {
          mesh.getMatrixAt(i, target.matrixWorld);
          target.matrixWorld.premultiply(mesh.matrixWorld);
        }
        entries.push({
          target,
          bounds: target.geometry.boundingBox
            .clone()
            .applyMatrix4(target.matrixWorld),
        });
      }
    }
    this.trees = [...groups].map(([frame, entries]) => [
      frame,
      partition(entries),
    ]);
  }
  intersect(caster) {
    const hits = [];
    const walk = (node) => {
      if (!caster.ray.intersectsBox(node.bounds)) return;
      if (node.entries) {
        for (const { target, bounds } of node.entries) {
          const part = target.userData.part;
          if (part?.broken || !caster.ray.intersectsBox(bounds)) continue;
          if (part?.sections) {
            for (const { proxy } of part.sections) proxy.raycast(caster, hits);
          } else target.raycast(caster, hits);
        }
      } else {
        walk(node.left);
        walk(node.right);
      }
    };
    const z = caster.ray.origin.z;
    for (const [frame, tree] of this.trees) {
      const delta = frame?.position.z ?? 0;
      caster.ray.origin.z = z - delta;
      const start = hits.length;
      walk(tree);
      for (let j = start; j < hits.length; j++) hits[j].point.z += delta;
    }
    caster.ray.origin.z = z;
    for (const m of this.moving) {
      m.updateWorldMatrix(true, false);
      m.raycast(caster, hits);
    }
    return hits.sort((a, b) => a.distance - b.distance)[0];
  }
}
