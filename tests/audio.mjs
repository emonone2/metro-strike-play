import { acousticZone } from "../src/audio.js";
import assert from "node:assert/strict";
for (const [x, z, zone] of [
  [0, -5, "platform"],
  [-5, -3, "outside"],
  [3, -22.35, "corridor"],
  [2.9, -26, "coach"],
])
  assert.equal(acousticZone({ x, z }), zone);
console.log("Four acoustic zones passed");
