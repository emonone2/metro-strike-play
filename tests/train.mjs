import { test } from "node:test";
import assert from "node:assert/strict";
import { TrainController, EnemyWaveManager } from "../src/train.js";

test("service stops at exact dock, opens and interlocks under uneven frame times", () => {
  const history = [];
  const t = new TrainController((s) => history.push(s));
  assert(t.summon());
  assert(!t.summon());
  let minZ = 0;
  for (let i = 0; i < 1200; i++) {
    const dt = [0.05, 0.016, 0.022][i % 3],
      z = t.z;
    t.tick(dt, 0);
    minZ = Math.min(minZ, t.z);
    assert(Math.abs(t.z - z) <= 13 * dt);
    if (t.aperture) assert.equal(t.z, 0);
    assert.equal(t.trainZ - t.stationZ, t.z);
  }
  assert.equal(minZ, -72);
  assert.equal(t.aperture, 1);
  assert.deepEqual(history, [
    "DEPARTING",
    "RETURNING",
    "APPROACHING",
    "DECELERATING",
    "STOPPED",
    "DOORS_OPENING",
    "DOORS_OPEN",
    "PLAYER_BOARDING",
  ]);
  assert(!t.close("dispatch", 3));
  assert(t.close("dispatch", 0));
  for (let i = 0; i < 26; i++) t.tick(0.05, 0);
  const aperture = t.aperture;
  assert(aperture > 0 && aperture < 1);
  t.tick(0.05, 1.23);
  assert.equal(t.state, "DOORS_OPENING");
  assert.equal(t.aperture, aperture);
  for (let i = 0; i < 80; i++) t.tick(0.05, 3);
  assert(!t.requested && !t.riding && t.aperture === 1);
});
test("player ride stays in coach space, returns closed without deploying a wave", () => {
  const t = new TrainController();
  t.reset("PLAYER_BOARDING");
  assert(!t.close("ride", 0));
  assert(t.close("ride", 3));
  let far = 0;
  for (let i = 0; i < 600; i++) {
    t.tick(0.05, 3);
    assert.equal(t.trainZ, 0);
    far = Math.max(far, t.stationZ);
    if (t.riding) assert(!t.summon() && t.aperture === 0);
  }
  assert.equal(far, 72);
  assert.equal(t.state, "IDLE");
  assert(!t.riding && t.z === 0 && t.aperture === 0);
});
test("one bounded manifest per service and no repeated final wave", () => {
  const waves = new EnemyWaveManager([Array(13).fill(0), [1, 3]]);
  const manifest = [],
    spawn = (x, d, id) => {
      const unit = { x, d, id };
      manifest.push(unit);
      return unit;
    };
  assert(waves.request());
  assert(!waves.request());
  waves.board(spawn);
  waves.board(spawn);
  assert.equal(manifest.length, 6);
  assert(manifest.every((u) => u.transit && u.transit.delay < 1));
  assert(manifest.some((u) => u.transit?.bay === 43));
  waves.unload();
  assert(!waves.request());
  waves.landed();
  assert(waves.request());
  waves.cancelPending();
  assert(waves.request());
  waves.board(spawn);
  waves.unload();
  waves.landed();
  assert.equal(manifest.length, 8);
  assert.equal(waves.wave, 3);
  assert(waves.finished && !waves.request());
});
