window.check = () => {
  const events = [];
  const expect = (ok, name) => {
    if (!ok)
      throw Error(name + " " + [pos.x, pos.z, health, mission, enemies.length]);
    events.push(name);
  };
  document.querySelector("[data-open=ammo]").click();
  expect(
    !$("ammo").hidden && activeRound.name === "Standard",
    "open ammo selector",
  );
  $("roundList").children[1].click();
  $("back").click();
  reset(0);
  update(0.01);
  expect(
    health === 200 && $("life").style.getPropertyValue("--health") === "100%",
    "full health and meter",
  );
  const guard = enemies[0];
  for (let i = 0; health === 200 && i < 64; i++)
    hostileFire(guard.root.position, guard);
  expect(health === 196 && recovery === 3, "guard hit and recovery delay");
  reset(2);
  health = 129;
  recovery = 0.1;
  update(0.05);
  expect(health === 129, "no regeneration during delay");
  for (let i = 0; i < 8; i++) update(0.05);
  expect(health === 130, "regeneration capped");
  expect(
    activeRound.name === "Heavy" && activeRound.power === 1.35,
    "heavy ammo carries into game",
  );
  shoot();
  expect(cool === guns[0][3] * 1.25, "heavy firing delay");
  onkeydown({ code: "KeyB" });
  expect(
    activeRound.name === "Tracer" && ammo[0] === 29 && reserve[0] === 150,
    "B switches without refilling",
  );
  shoot();
  expect(
    cool < guns[0][3] && activeRound.power === 0.9,
    "tracer rate and damage",
  );
  effects.clear();
  effects.tracer(new V(0, 1, 0), new V(0, 1, -20), activeRound);
  effects.tick(0.025, cam);
  const start = new T.Matrix4(),
    next = new T.Matrix4(),
    color = new T.Color();
  effects.tips.getMatrixAt(0, start);
  effects.tick(0.025, cam);
  effects.tips.getMatrixAt(0, next);
  effects.trails.getColorAt(0, color);
  expect(
    next.elements[14] < start.elements[14] &&
      next.elements[14] > -20 &&
      color.getHex() === activeRound.trail,
    "colored projectile advances toward impact",
  );
  for (let i = 0; i < 5; i++) effects.tick(0.025, cam);
  expect(
    effects.trails.count === 0 && effects.tips.count === 0,
    "no projectile past impact",
  );
  $("mag").click();
  expect(
    activeRound.name === "Standard" &&
      JSON.parse(localStorage.metroControls).round === 0,
    "counter switches and saves choice",
  );
  reset(0);
  expect(
    !blocked(-7.25, 12) &&
      !blocked(-7.25, -62) &&
      blocked(-8.4, 0) &&
      blocked(-1, 13.5) &&
      blocked(-1, -63.5),
    "expanded platform bounds",
  );
  const promenade = nav.path(new V(-7.25, 0, 12), new V(-7.25, 0, -62));
  expect(
    promenade.length === 148 && promenade.every((p) => !blocked(p.x, p.z)),
    "continuous AI route along the new outer lane",
  );
  for (const z of [12, -62]) {
    const floor = damageSystem.trace(new V(-7.25, 1.62, z), new V(0, -1, 0));
    expect(
      floor?.kind === "tile" && Math.abs(floor.point.y) < 0.01,
      "platform floor at " + z,
    );
  }
  const canopies = stationRoot.children.filter(
    (m) => m.name === "Street canopy",
  );
  expect(
    canopies.length > 1 &&
      canopies.every((m) => m.geometry.hasAttribute("flex")),
    "branch and frond meshes",
  );
  // Render identical camera views with the same lighting. Only shader time
  // changes. A frozen billboard or a broken wind uniform must fail this check.
  const before = pos.clone(),
    orientation = cam.quaternion.clone();
  const target = new T.WebGLRenderTarget(256, 144);
  pos.set(-7.1, 1.7, 4);
  cam.lookAt(-12, 1, -2);
  const canopyPixels = (t) => {
    breeze(t, cam, settings);
    renderer.setRenderTarget(target);
    renderer.render(scene, cam);
    const pixels = new Uint8Array(256 * 144 * 4);
    renderer.readRenderTargetPixels(target, 0, 0, 256, 144, pixels);
    return pixels;
  };
  const first = canopyPixels(0),
    gust = canopyPixels(1.37),
    repeat = canopyPixels(0);
  const changed = first.reduce(
    (n, v, i) => n + Number(Math.abs(v - gust[i]) > 10),
    0,
  );
  expect(
    changed > 80 && first.every((v, i) => v === repeat[i]),
    "wind moves rendered leaves",
  );
  renderer.setRenderTarget(null);
  target.dispose();
  pos.copy(before);
  cam.quaternion.copy(orientation);

  expect(blocked(1.6, -15) && blocked(1.6, -43), "closed doors");
  // Exercise the same ray path as the weapons from playable positions.
  const right = new V(1, 0, 0);
  const closedGate = damageSystem.trace(new V(-1, 0.45, -15.4), right);
  expect(
    closedGate?.object.parent?.userData.door &&
      closedGate.object.frame === stationRoot &&
      doors.every((d) => d.gate.panel.collider.isEnabled()),
    "closed platform screen doors",
  );
  const ahead = new V(0, 0, -1),
    origin = new V(-1.82, 2.97, 3);
  const board = damageSystem.trace(origin, ahead);
  expect(
    board?.part?.board && board.part.mesh.position.z === 0,
    "route sign has a hit surface",
  );
  function fireAt(hit, direction, n = 1) {
    for (let i = 0; i < n; i++) {
      damageSystem.shot++;
      damageSystem.hit(hit, direction, 36);
    }
  }
  function finishPanel(part, origin) {
    while (part.sections) {
      // The random edges of a shattered apartment pane can sit behind
      // the railing. Try sight lines from the same platform at standing
      // and crouching height before declaring a section unreachable.
      let hit;
      for (const from of part.window
        ? [
            origin,
            new V(0.5, 1.62, 6),
            new V(0.5, 1.62, 10),
            new V(0.5, 1.02, 8),
          ]
        : [origin]) {
        for (const { section } of part.sections) {
          const dir = section.position.clone().sub(from).normalize();
          const impact = damageSystem.trace(from, dir);
          if (impact?.part === part) {
            hit = { impact, dir };
            break;
          }
        }
        if (hit) break;
      }
      expect(hit, "remaining section is hittable");
      fireAt(hit.impact, hit.dir);
    }
    expect(part.broken, "last section detached");
  }
  fireAt(board, ahead, 3);
  expect(
    !board.part.fracture && !board.part.broken && !physics.dynamic.length,
    "three shots leave sign mounted",
  );
  fireAt(board, ahead);
  expect(board.part.fracture && !board.part.broken, "fourth hit cracks sign");
  fireAt(board, ahead, 2);
  const falling = physics.dynamic.filter((o) => o.kind === "metal");
  expect(
    !board.part.broken &&
      !board.part.collider.isEnabled() &&
      falling.length >= 1 &&
      board.part.sections.length > falling.length &&
      damageSystem.trace(origin, ahead)?.part !== board.part,
    "bullet passes through missing section",
  );
  const altitude = () =>
    falling.reduce((y, o) => y + o.mesh.position.y, 0) / falling.length;
  const startHeight = altitude();
  for (let i = 0; i < 36; i++) physics.tick(1 / 90);
  expect(altitude() < startHeight - 0.34, "board pieces fall under gravity");
  for (let i = 0; i < 100; i++) physics.tick(1 / 90);
  expect(
    falling.some((o) => o.surface === "tile") && altitude() < 0.7,
    "board pieces strike platform",
  );
  finishPanel(board.part, origin);
  const ad = damageSystem.trace(new V(-4.995, 1.26, -6.25), ahead);
  expect(
    ad?.part?.board && ad.part.mesh.scale.y > 1,
    "advertising board has a hit surface",
  );
  fireAt(ad, ahead, 6);
  expect(
    ad.part.sections.length > 0 &&
      !ad.part.broken &&
      physics.dynamic.length > falling.length,
    "advert breaks into pieces",
  );
  const apartment = records.find(
    ({ window, mesh }) =>
      window &&
      mesh.position.x > 10 &&
      mesh.position.x < 17 &&
      mesh.position.y > 1.3 &&
      mesh.position.y < 6 &&
      Math.abs(mesh.position.z - 8) < 2,
  );
  const street = new V(0.5, 1.62, 8);
  right.copy(apartment.mesh.position).sub(street).normalize();
  const glass = damageSystem.trace(street, right);
  expect(glass?.part === apartment, "window hit from platform");
  fireAt(glass, right, 4);
  expect(
    apartment.fracture && !apartment.broken,
    "fourth hit cracks apartment glass",
  );
  fireAt(glass, right, 2);
  expect(
    apartment.sections.length &&
      !apartment.broken &&
      damageSystem.trace(street, right)?.part !== apartment,
    "local window opening",
  );
  finishPanel(apartment, street);
  const shards = physics.dynamic.filter((o) => o.kind === "glass");
  expect(
    apartment.broken &&
      apartment.state.getX(apartment.slot) === 1 &&
      shards.length > 1 &&
      records.filter((r) => r.window && r.broken).length === 1 &&
      damageSystem.trace(street, right)?.part !== apartment,
    "independent glass breakage",
  );
  for (let i = 0; i < 45; i++) physics.tick(1 / 90);
  expect(
    shards.every(
      (o) =>
        o.mesh.position.x < apartment.mesh.position.x && o.body.linvel().y < 0,
    ),
    "glass falls outside facade",
  );
  reset(0);
  expect(
    !board.part.broken &&
      !ad.part.broken &&
      board.part.collider.isEnabled() &&
      apartment.state.getX(apartment.slot) === 0 &&
      !physics.dynamic.length,
    "reset glass and signs",
  );
  const columnOrigin = new V(-1, 1, 0),
    left = new V(-1, 0, 0);
  const support = damageSystem.trace(columnOrigin, left);
  expect(support.kind === "concrete", "load bearing column target");
  fireAt(support, left, 5);
  expect(
    damageSystem.surface(support).fracture && !physics.dynamic.length,
    "support cracks at five",
  );
  fireAt(support, left, 2);
  expect(
    physics.dynamic.length && blocked(-3.9, 0),
    "fragments fall while the column remains solid",
  );
  reset(0);
  expect(!ad.part.sections && !ad.part.hits, "reset partial panel");
  for (const [x, y, z, count] of [
    [-1.92, 3.617, -1.5, 3],
    [2.72, 2.54, -13, 3],
    [3.5, 2.55, -16, 4],
  ]) {
    const up = new V(0, 1, 0),
      from = new V(x, 1.64, z);
    const lamp = damageSystem.trace(from, up);
    expect(
      lamp?.part?.lamp && Math.abs(lamp.part.mesh.position.y - y) < 0.01,
      "ceiling light target",
    );
    fireAt(lamp, up, count - 1);
    expect(lamp.part.fracture && !lamp.part.broken, "lamp holds");
    fireAt(lamp, up);
    expect(
      lamp.part.broken && damageSystem.trace(from, up)?.part !== lamp.part,
      "lamp drops",
    );
    pos.copy(from);
    const before = effects.cursor;
    faults.tick(cam, 0.05, settings, true);
    expect(
      faults.fire.count === 2 &&
        faults.wires.count === 2 &&
        before !== effects.cursor,
      "fallen light emits flame and sparks",
    );
    const levels = new Set();
    for (let i = 0; i < 32; i++) {
      faults.tick(cam, 0.05, settings, true);
      levels.add(faults.wires.instanceColor.getX(0).toFixed(2));
    }
    expect(levels.size > 3, "broken tube flickers");
    faults.tick(cam, 0.05, settings, false);
    const steady = faults.wires.instanceColor.getX(0);
    const parent = lamp.part.mesh.parent;
    parent.position.z += 1;
    faults.tick(cam, 0.05, settings, false);
    const matrix = new T.Matrix4();
    faults.fire.getMatrixAt(0, matrix);
    expect(
      steady === faults.wires.instanceColor.getX(0) &&
        Math.abs(
          matrix.elements[14] - (z + 1 + 0.18 * lamp.part.mesh.scale.z),
        ) < 0.001,
      "flicker switch and moving fixture",
    );
    parent.position.z -= 1;
    const pieces = physics.dynamic.filter((o) => o.kind === "plastic");
    for (let i = 0; i < 48; i++) physics.tick(1 / 90);
    expect(
      pieces.length === 3 && pieces.every((o) => o.mesh.position.y < y - 0.44),
      "broken diffuser falls",
    );
    reset(0);
    faults.tick(cam, 0, settings, true);
    expect(
      !faults.fire.count && !faults.wires.count && !faults.bounce.intensity,
      "reset removes electrical faults",
    );
    expect(!lamp.part.broken && !lamp.part.hits, "lamp restored");
  }
  const daySettings = new Set();
  for (const mode of ["Day", "Dusk", "Night"]) {
    $("timeOfDay").value = mode;
    $("timeOfDay").onchange();
    breeze(0, cam, settings);
    illuminate(cam, 0.05, settings);
    expect(
      settings.timeOfDay === mode &&
        JSON.parse(localStorage.metroQuality).limits.timeOfDay === mode,
      mode + " is saved",
    );
    daySettings.add(
      [
        sun.color.getHex(),
        sun.intensity,
        scene.fog.color.getHex(),
        scene.environmentIntensity,
        canopies[0].material.color.getHex(),
      ].join(),
    );
  }
  expect(daySettings.size === 3, "distinct lighting presets");
  pos.set(-3.5, 1.62, 4);
  health = 40;
  ammo[0] = 0;
  interact();
  expect(health === 130 && ammo[0] === 30, "resupply");
  interact();
  expect(health === 130, "one use");
  reset(0);
  for (let i = 0; i < 18; i++) update(0.05);
  expect(
    enemies.every((e) => e.pursuit && e.root.position.z > e.home.z + 0.1),
    "all platform guards advance without waiting for first shot",
  );
  // Use the cleared platform checkpoint to isolate reload timing.
  reset(2);
  yaw = Math.PI;
  update(0.05);
  const observed = [];
  for (let i = 0; i < 4; i++) {
    equip(i);
    shoot();
    const shell = physics.dynamic.at(-1);
    expect(
      shell.kind === "shell" &&
        shell.weapon === i &&
        ammo[i] === guns[i][1] - 1,
      "weapon " + i + " casing",
    );
    const launch = shell.mesh.position.clone().project(cam);
    expect(
      Math.abs(launch.x) < 1 &&
        Math.abs(launch.y) < 1 &&
        shell.body.linvel().y > 0,
      "port on screen " + i,
    );
    load();
    for (let k = 0; k < 46; k++) update(0.05);
    expect(
      ammo[i] === guns[i][1] && reserve[i] === guns[i][1] * 5 - 1,
      "reload " + i,
    );
  }
  for (const name of ["Low", "Medium", "High", "Ultra", "Low"]) {
    $("quality").value = name;
    $("quality").onchange();
    expect(
      settings.bodies >= 20 &&
        settings.particles >= 100 &&
        settings.shadowSize === sun.shadow.mapSize.width,
      name,
    );
    observed.push(settings.bodies);
  }
  expect(new Set(observed).size === 4, "quality profiles");
  expect(
    settings.timeOfDay === "Night",
    "time of day survives graphics changes",
  );
  $("timeOfDay").value = "Day";
  $("timeOfDay").onchange();
  reset(0);
  pos.set(-2.75, 1.3, 4);
  cam.lookAt(-4.49, 1.1, 4);
  equip(0);
  const pane = damageSystem.trace(pos, cam.getWorldDirection(new V())).part;
  for (let i = 0; i < 5; i++) shoot();
  expect(!!pane.fracture && !pane.broken, "glass crack");
  shoot();
  shoot();
  expect(
    !pane.broken &&
      pane.sections.length &&
      physics.dynamic.some((i) => i.kind === "glass"),
    "physical glass",
  );
  sfx.update(cam, 0.6);
  expect(sfx.zone === "platform", "platform reverb");
  pos.set(3.5, 1.61, -20);
  sfx.update(cam, 0.6);
  expect(sfx.zone === "coach", "coach reverb");
  expect(
    sfx.takes.length === 4 && sfx.takes[0][0] !== sfx.takes[0][1],
    "distinct weapon samples",
  );
  reset(0);
  expect(!pane.broken && !physics.dynamic.length, "damage reset");
  keys.KeyW = true;
  for (let i = 0; i < 55; i++) update(0.05);
  keys.KeyW = false;
  expect(mission === 1, "walk onto platform");
  velocity.set(0, 0, 0);
  function runUntil(test, name, seconds = 32) {
    for (let i = 0; i < seconds * 20 && playing && !test(); i++) update(0.05);
    if (!test())
      throw Error(
        name +
          " " +
          [
            train.state,
            train.z,
            waves.wave,
            JSON.stringify(
              enemies.map((e) => [
                e.role.name,
                e.state,
                e.root.position.x,
                e.root.position.z,
              ]),
            ),
          ],
      );
    expect(true, name);
  }
  function combat() {
    for (let i = 0; i < 30; i++) {
      const e = enemies[0];
      if (!e) break;
      const p = e.root.position;
      pos.set(p.x > 1.65 ? 3.5 : -1, 1.62, p.z + 1.65);
      cam.lookAt(p.clone().setY(1.55));
      shoot();
      if (!ammo[weapon]) load();
    }
    expect(!enemies.length, "clear hostiles");
    update(0.05);
  }
  combat();
  pos.set(-1, 1.62, -13);
  runUntil(() => train.state === "APPROACHING", "incoming train");
  const actor = enemies[0],
    t = actor.root.position.z;
  for (let i = 0; i < 66; i++) update(0.05);
  expect(
    actor.root.position.z > t + 10 && train.trainZ < 0 && blocked(1.6, -15),
    "moving passengers",
  );
  const door = damageSystem.trace(
    new V(-0.3, 1.51, train.trainZ - 15.32),
    new V(1, 0, 0),
  );
  expect(
    door?.object.parent?.userData.door,
    "moving leaves collide with bullets",
  );
  runUntil(() => waves.unloading, "stop at both doors");
  expect(
    train.z === 0 && !blocked(1.6, -43) && !blocked(1.6, -15),
    "both bays open",
  );
  expect(
    doors.every(
      (d) =>
        !d.gate.panel.collider.isEnabled() &&
        d.leaves.every(
          (leaf, i) => leaf.position.z === d.gate.pair[i].position.z,
        ),
    ),
    "station and train doors slide together",
  );
  expect(
    enemies.length === 6 &&
      enemies.every((e) => e.transit && e.root.position.x > 2),
    "passengers begin inside",
  );
  runUntil(() => waves.completed === 1, "walk onto platform");
  expect(
    enemies.every((e) => !e.transit && e.pursuit && e.root.position.x < 1),
    "platform units",
  );
  cam.lookAt(actor.root.position.clone().setY(1.5));
  drawVitals(0.2, health, enemies, cam, wall, 2, 3);
  expect(document.querySelector(".enemy:not([hidden])"), "enemy health");
  shoot();
  drawVitals(0.2, health, enemies, cam, wall, 2, 3);
  expect(
    actor.hp < actor.role.hp &&
      $("hud").textContent.includes(actor.hp + "/" + actor.role.hp),
    "health changed",
  );
  combat();
  expect(mission === 2, "boarding");
  for (let x = -1; x < 4; x += 0.05)
    if (blocked(x, -15)) throw Error("boarding door " + x);
  pos.set(3.5, 1.62, -15);
  interact();
  runUntil(() => train.riding, "consented ride");
  expect(mission === 3 && blocked(1.6, -15), "coach combat");
  for (let z = -15; z >= -43; z -= 0.1)
    if (blocked(3.5, z)) throw Error("aisle " + z);
  for (let i = 0; i < 50; i++) update(0.05);
  expect(
    stationRoot.position.z > 10 &&
      trainRoot.position.z === 0 &&
      pos.z === -15 &&
      pos.x === 3.5,
    "stable ride",
  );
  expect(
    enemies.length === 3 &&
      enemies.every(
        (e) =>
          e.pursuit &&
          !blocked(e.root.position.x, e.root.position.z) &&
          e.root.position.z > e.home.z + 0.25,
      ),
    "aisle navigation",
  );
  combat();
  pos.set(3.5, 1.62, -43);
  runUntil(
    () => mission === 4 && train.state === "PLAYER_BOARDING",
    "rear door",
  );
  expect(!blocked(1.6, -43) && blocked(1.6, -15), "exit only");
  for (let i = 0; i < 60; i++) update(0.05);
  expect(!train.z && !waves.incoming, "no forced departure");
  pos.x = -0.8;
  update(0.05);
  pos.x = 1.2;
  update(0.05);
  expect(!waves.incoming && train.state === "DOORS_OPENING", "cancel closing");
  pos.x = -1;
  runUntil(() => train.state === "DEPARTING", "clear to depart");
  runUntil(() => waves.finished, "elite wave");
  expect(
    enemies.some((e) => e.id === 3),
    "elite aboard",
  );
  combat();
  pos.set(-1, 1.62, -53);
  interact();
  expect($("status").innerText.includes("Mission complete"), "complete");
  expect(!localStorage.getItem("metro06"), "checkpoint cleared");
  reset(2);
  pos.set(3.5, 1.62, -18);
  runUntil(() => mission === 3 && train.state === "IDLE", "stay docked");
  reset(0);
  health = 21;
  update(0.05);
  expect(
    $("hud").classList.contains("critical") && health > 21,
    "critical recovery",
  );
  cam.lookAt(enemies[0].root.position.clone().setY(1.58));
  shoot();
  update(0.05);
  expect(
    mission === 1 && ammo[0] === 29,
    "first hit starts combat without refilling",
  );
  reset(1);
  health = 1;
  for (let i = 0; i < 400 && playing; i++) update(0.05);
  expect(
    !playing && $("status").innerText === "Mission failed",
    "mission failure",
  );
  $("start").click();
  expect(health === 200 && mission === 1 && playing, "retry");
  return events;
};
