import {
  Navigation,
  hear,
  updateOpponent,
  createOpponent,
  fall,
  fallenTick,
} from "../src/squad.js";
import * as T from "three";
import assert from "node:assert/strict";
const V = T.Vector3;
const nav = new Navigation((x, z) => Math.abs(x) < 0.55 && Math.abs(z + 5) < 1);
const path = nav.path(new V(0, 0, -7), new V(0, 0, -2));
assert(path.some((p) => Math.abs(p.x) > 0.55));
const scene = new T.Scene(),
  a = createOpponent(scene, 0, 9, 0),
  b = createOpponent(scene, -2, 14, 1);
const team = [a, b];
const pos = new V(0, 1.62, -15);
let shots = 0;
function tick() {
  updateOpponent(
    a,
    0.05,
    team,
    pos,
    nav,
    () => 100,
    () => shots++,
  );
}
tick();
assert.equal(a.state, "patrol");
hear(team, pos, 20);
tick();
assert.equal(a.state, "suspicious");
for (let i = 0; i < 14; i++) tick();
assert(["investigate", "attack", "chase"].includes(a.state));
pos.z = -6;
const states = new Set();
for (let i = 0; i < 160; i++) {
  tick();
  states.add(a.state);
}
assert(b.memory > 0);
assert(shots >= 3 && states.has("reload"));
const fallen = [fall(a)];
fallenTick(fallen, 0.55);
assert(Math.abs(a.root.rotation.x) > 1);
fallenTick(fallen, 6);
assert(!a.root.parent);
console.log(
  "Obstacle routing, vision cone, hearing, alerting, attack, reload, fall and cleanup passed",
);
