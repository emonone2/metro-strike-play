import assert from "node:assert/strict";
import * as T from "three";
import { Physics } from "../src/physics.js";
import { Damage } from "../src/damage.js";
global.document = {
  createElement: () => ({
    getContext: () => new Proxy({}, { get: () => () => {} }),
  }),
};
const { fixtures } = await import("../src/fixtures.js");
const scene = new T.Scene(),
  V = T.Vector3;
const physics = await Physics.create(
  scene,
  { casings: 5, debris: 42, bodies: 46, shards: 16, persistence: 20 },
  () => {},
);
const { machine, records, seating, light } = fixtures(
  scene,
  [],
  () => {},
  () => {},
);
machine(0);
seating(3);
const tube = light(0, 3, 0, 0.2, 1.8);
scene.updateMatrixWorld(true);
const damage = new Damage(
  scene,
  physics,
  { impact() {}, clear() {} },
  records,
  [...scene.children],
  () => {},
);
const dir = new V(-1, 0, 0);
const shoot = (y, z) => {
  const hit = damage.trace(new V(-3, y, z), dir);
  damage.shot++;
  damage.hit(hit, dir, 36);
  return hit;
};
const first = shoot(1, 0);
assert(!first.part.fracture && !first.part.broken);
for (let i = 0; i < 7; i++) damage.hit(first, dir, 36);
assert.equal(first.part.hits, 1, "a shotgun blast counts once per part");
for (let i = 0; i < 3; i++) shoot(1, 0);
assert(!first.part.fracture);
shoot(1, 0);
assert(first.part.fracture && !first.part.broken);
assert(Math.abs(first.point.x + 4.4915) < 0.002);
assert(first.normal.x > 0.99);
shoot(1, 0);
shoot(1, 0);
assert(first.part.sections.length > 0 && !first.part.broken);
assert.notEqual(damage.trace(new V(-3, 1, 0), dir)?.part, first.part);
while (first.part.sections) {
  const middle = first.part.sections[0].section.position.clone().setX(-3);
  const hit = damage.trace(middle, dir);
  assert.equal(hit?.part === first.part, true);
  damage.shot++;
  damage.hit(hit, dir, 36);
}
assert(first.part.broken);
const item = shoot(1, 0.564);
assert(item.part.product);
const tray = shoot(0.887, 0);
for (let i = 0; i < 8; i++) shoot(0.887, 0);
assert(tray.part.broken);
assert.equal(physics.dynamic.filter((b) => b.expires >= 18).length, 9);
for (let i = 0; i < 60; i++) physics.tick(1 / 90);
assert(
  physics.dynamic.some(
    (b) => b.kind === "plastic" && b.mesh.position.x > -4.45,
  ),
);
assert.equal(damage.trace(new V(-3, 0.52, -5), dir), null);
const bench = shoot(0.52, -5.344);
assert.equal(bench.kind, "wood");
assert(damage.marks.at(-1).position.distanceTo(bench.point) < 0.002);
for (let i = 1; i <= 3; i++) {
  const up = new V(0, 1, 0);
  const ray = damage.trace(new V(0, 1, 0), up);
  damage.shot++;
  damage.hit(ray, up, 36);
  assert.equal(tube.broken, i === 3);
}
assert(
  physics.dynamic.filter((o) => o.kind === "plastic" && o.mesh.position.y > 2.5)
    .length === 3,
);
damage.reset();
assert(!tube.broken && !tube.fracture && tube.hits === 0);
assert.equal(physics.dynamic.length, 0);
assert(!first.part.broken && !tray.part.broken && !item.part.broken);
console.log(
  "Glass progression, aligned decals, shelf hinge, individual products and reset passed",
);
