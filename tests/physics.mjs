import assert from "node:assert/strict";
import * as T from "three";
import { Physics } from "../src/physics.js";
const limits = { casings: 6, debris: 9, bodies: 10, persistence: 18 };
const hits = [];
const scene = new T.Scene();
const physics = await Physics.create(scene, limits, (...args) =>
  hits.push(args),
);
const V = T.Vector3;
physics.fixed(new T.Box3(new V(-30, -1, -30), new V(30, 0, 30)), "tile");
const eject = () => physics.eject(0, new V(0, 1.5, 0), new T.Quaternion());
// A random rim-first landing can slide straight to a stop. Use a repeatable
// launch when testing rebound and settling, and keep the pooled launches random.
function launchForBounce(item) {
  assert(item.body.linvel().y > 1 && item.body.angvel().x >= 8);
  item.body.setLinvel(new V(1.29, 1.45, -0.23), true);
  item.body.setAngvel(new V(22, 11, -0.5), true);
}
const c = eject();
launchForBounce(c);
for (let i = 0; i < 1200; i++) physics.tick(1 / 90);
assert(c.contacts > 1);
assert(c.body.isSleeping());
assert(c.mesh.position.y >= 0.003 && c.mesh.position.y < 0.04);
assert(hits.some(([k, m]) => k === "shell" && m === "tile"));
for (let i = 0; i < 60; i++) eject();
assert.equal(physics.dynamic.length, 6);
assert.equal(physics.world.bodies.len(), 7);
for (let i = 0; i < 1900; i++) physics.tick(1 / 90);
assert.equal(physics.dynamic.length, 0);
assert.equal(scene.children.length, 0);
for (let i = 0; i < 80; i++)
  physics.eject(i % 4, new V(0, 1.5, 0), new T.Quaternion());
assert.equal(new Set(physics.dynamic.map((item) => item.mesh)).size, 6);
limits.casings = 3;
physics.trim();
assert.equal(physics.dynamic.length, 3);
physics.clear();
assert.equal(scene.children.length, 0);
console.log(
  "Rapier casing: bounce, sleep, impact audio dispatch, body reuse and cleanup passed",
);
const phases = new Set(hits.map((hit) => hit[5]));
for (const stage of ["strike", "bounce", "settle"]) assert(phases.has(stage));
const coach = new T.Box3(new V(1.7, -0.3, -46), new V(5.3, 0, -10));
physics.fixed(coach, "train", undefined, true);
physics.align(72, 0);
physics.tick(1 / 30);
const spent = physics.eject(2, new V(2.8, 1.5, -15), new T.Quaternion());
launchForBounce(spent);
for (let i = 0; i < 600; i++) physics.tick(1 / 90);
assert(spent.body.isSleeping());
assert(hits.some(([kind, surface]) => kind === "shell" && surface === "train"));
assert(Math.abs(physics.anchor.translation().z - 72) < 0.001);
assert.equal(physics.coach.translation().z, 0);
console.log(
  "Separated station and coach colliders, brass impact, bounce and settle cues passed",
);
