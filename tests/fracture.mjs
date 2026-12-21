import assert from "node:assert/strict";
import { releaseSections } from "../src/breakables.js";
import { cells } from "../src/fracture.js";
import { Physics } from "../src/physics.js";
import * as T from "three";
const V = T.Vector3;
for (const [w, h, x, y] of [
  [2, 1, 0.6, 0.25],
  [1, 0.8, -0.5, 0.4],
  [0.66, 0.24, 0, 0],
]) {
  const polys = cells(w, h, x, y, 13);
  const area = polys
    .flatMap((poly) =>
      poly.map(([x, y], i) => {
        const [u, v] = poly[(i + 1) % poly.length];
        return (x * v - y * u) / 2;
      }),
    )
    .reduce((a, b) => a + b, 0);
  assert(Math.abs(area - w * h) < 1e-5);
}
const sim = await Physics.create(
  new T.Scene(),
  { casings: 4, bodies: 18, debris: 16, shards: 12 },
  () => {},
);
sim.fixed(new T.Box3(new V(-10, -1, -10), new V(10, 0, 10)), "tile");
const mesh = new T.Mesh();
mesh.position.y = 1.4;
mesh.scale.set(0.02, 1, 1.3);
sim.scene.add(mesh);
const pane = { mesh, kind: "glass" };
const hit = { point: new V(0.01, 1.5, 0) };
for (let i = 0; i < 4; i++) {
  const complete = releaseSections(pane, hit, new V(1, 0, 0), sim);
  assert.equal(complete, i === 3);
  assert.equal(sim.dynamic.length, 3 * (i + 1));
}
assert.equal(sim.dynamic.length, 12);
for (let i = 0; i < 350; i++) sim.tick(1 / 90);
assert(sim.dynamic.filter((a) => a.contacts > 0).length > 8);
console.log(
  "Voronoi area conservation, shattering and rigid shard impacts passed",
);
