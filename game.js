import { weaponModel } from "./src/arsenal.js";
import { createWireBirds } from "./src/birds.js";
import { electricalFaults } from "./src/electrical.js";
import { menus } from "./src/menu.js";
import { deck } from "./src/layout.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import opticUrl from "./assets/optic.glb?url&inline";
import { TrainController, EnemyWaveManager, guardDetail } from "./src/train.js";
import { announce, drawVitals, hurt, resetHud, MAX_HP } from "./src/hud.js";
import {
  Navigation,
  animate,
  squadRenderer,
  createOpponent,
  hear,
  updateOpponent,
  fall,
  fallenTick,
} from "./src/squad.js";
import * as T from "three";
import {
  scene,
  trainRoot,
  stationRoot,
  breeze,
  solids,
  doors,
  supplies,
  records,
  targets,
  detailLevel,
  sun,
} from "./world.js";
import { compressWear } from "./src/textures.js";
import { grain } from "./src/fixtures.js";
import { Physics } from "./src/physics.js";
import { Particles } from "./src/particles.js";
import { Damage } from "./src/damage.js";
import { Acoustics } from "./src/audio.js";
import { quality, lighting } from "./src/quality.js";
const $ = (id) => document.getElementById(id),
  menu = document.querySelector("aside"),
  V = T.Vector3;
let renderer;
try {
  renderer = new T.WebGLRenderer({ antialias: true });
} catch (e) {
  $("status").textContent =
    "WebGL 2 is required. Enable hardware acceleration.";
  throw e;
}
document.body.append(renderer.domElement);
const cam = new T.PerspectiveCamera(72, 1, 0.03, 130),
  pos = cam.position,
  ray = new T.Ray(),
  dir = new V(),
  tmp = new V(),
  velocity = new V();
cam.rotation.order = "YXZ";
scene.add(cam);
function resize() {
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  renderer.setPixelRatio($("res").value / 100);
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = $("shadow").checked;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
}
const mobile = matchMedia("(pointer:coarse)").matches;
if (mobile) {
  $("res").value = 85;
  $("shadow").checked = false;
}
onresize = resize;
$("fullscreen").hidden = !document.fullscreenEnabled;
$("fullscreen").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
$("res").oninput = $("shadow").onchange = resize;
let physics,
  damageSystem,
  sfx,
  recovery = 0;
const settings = quality(renderer, sun, mobile, resize, () => physics?.trim());
compressWear(renderer, scene, grain);
const illuminate = lighting(
  scene,
  renderer,
  stationRoot,
  trainRoot,
  sun,
  records,
);
const effects = new Particles(scene, settings);
const faults = electricalFaults(scene, records, effects);
const wireBirds = createWireBirds({
  scene,
  stationRoot,
  effects,
  getSfx: () => sfx,
  onNoise: (p) => noise(p),
});
const missions = [
  "Metro infiltration",
  "Platform conflict",
  "Train exploration",
  "Coach combat",
  "Railway sector",
];
const tasks = [
  "Reach the platform",
  "Clear the platform",
  "Board coach 01",
  "Clear the coaches",
  "Exit left · restore power",
];
const points = [
  [-1, 6],
  [-1, 12],
  [3.5, 15],
  [3.5, 43],
  [-1, 54],
];
const spawns = [
  [-1, -4],
  [-1, 6],
  [-0.5, 13],
  [3.5, 15],
  [-0.5, 44],
];
const guns = [
  ["Kite AR", 30, 36, 0.11, 1.55],
  ["Swift SMG", 40, 24, 0.07, 1.25],
  ["Thunder 8", 8, 25, 0.7, 2],
  ["Delta 9", 14, 56, 0.29, 1],
];
const keys = {},
  enemies = [],
  gun = new T.Group();
cam.add(gun);
const recoil = new T.AnimationMixer(gun);
const cycle = recoil.clipAction(
  new T.AnimationClip("cycle", 0.09, [
    new T.NumberKeyframeTrack(".rotation[y]", [0, 0.022, 0.09], [0, -0.017, 0]),
    new T.NumberKeyframeTrack(".scale[z]", [0, 0.032, 0.09], [1, 0.96, 1]),
  ]),
);
cycle.setLoop(T.LoopOnce, 1);
let optic;
new GLTFLoader().load(opticUrl, ({ scene: asset }) => {
  optic = asset;
  asset.traverse((m) => {
    if (m.isMesh) {
      m.receiveShadow = true;
      m.material.emissive.copy(m.material.color).multiplyScalar(0.105);
    }
  });
  if (gun.children.length && weapon === 0) gun.add(optic);
});
let playing = false,
  mission = 0,
  health,
  ammo,
  reserve,
  weapon = 0,
  reload = 0,
  cool = 0,
  kick = 0,
  damage = 0,
  hit = 0,
  trigger = false,
  zoom = false,
  sight = 0,
  yaw = 0,
  pitch = 0,
  jump = 0,
  height = 0,
  walk = 0,
  clock = 0,
  flash,
  audio,
  master,
  music,
  joyX = 0,
  joyY = 0;
const marker = new T.Mesh(
  new T.OctahedronGeometry(0.19),
  new T.MeshBasicMaterial({ color: 0xffc242 }),
);
scene.add(marker);
function sound(f, t, type = "triangle", gain = 0.3) {
  sfx?.voice(null, f, t, gain, type === "sawtooth");
}
let activeRound;
const controls = menus(menu, (round) => {
  activeRound = round;
  if (playing) {
    announce(round.name + " rounds");
    sfx?.weapon(weapon, "handle", pos);
  }
});
function equip(i) {
  weapon = i;
  $("gunName").textContent = guns[i][0];
  sfx?.weapon(i, "handle", pos);
  reload = 0;
  optic?.removeFromParent();
  gun.clear();
  const view = weaponModel(i);
  flash = view.flash;
  flash.visible = false;
  gun.add(view.model);
  if (optic && i === 0) gun.add(optic);
}
const drawSquad = squadRenderer(scene);
const nav = new Navigation(blocked),
  fallen = [];
function enemy(x, d, id) {
  const e = createOpponent(scene, x, d, id);
  e.pursuit = true;
  enemies.push(e);
  return e;
}
function clearEnemy(e, killed = false) {
  if (killed) {
    hear(enemies, e.root.position, 14);
    if (e.root.position.x > 1.7) trainRoot.attach(e.root);
    else stationRoot.attach(e.root);
    fallen.push(fall(e));
  } else e.root.removeFromParent();
  enemies.splice(enemies.indexOf(e), 1);
}
function hostileFire(origin, enemy) {
  if (mission === 0) stage(1);
  sfx?.weapon(enemy.role.gun, "fire", origin);
  const end = pos.clone();
  const landed = Math.random() < (keys.ControlLeft ? 0.48 : 0.67);
  if (!landed) end.x += Math.random() > 0.5 ? 0.92 : -0.92;
  effects.tracer(origin, end);
  if (landed) {
    health = Math.max(0, health - [4, 4, 6, 5, 4][enemy.id]);
    recovery = 3;
    hurt(origin, pos, yaw);
    damage = 0.27;
    shake = 0.007;
  }
}
let resupplyMessage = 0;
const waves = new EnemyWaveManager(),
  train = new TrainController(onTrain);
function onTrain(state) {
  nav.dirty = true;
  if (state === "DOORS_OPENING") waves.cancelPending();
  if (state === "APPROACHING" && waves.incoming) {
    waves.board(enemy);
    announce("Metro train arriving");
  }
  if (state === "DOORS_OPEN" && waves.incoming) {
    waves.unload();
    announce(
      waves.completed ? "Elite reinforcements" : "Reinforcements · both doors",
    );
  }
  if (state === "DEPARTING" && train.riding) {
    if (mission === 2) stage(3);
    announce("In transit · clear the coaches");
  }
  if (state === "IDLE" && mission === 2) stage(3);
  if (state === "STOPPED" && train.rideRequested) announce("Back at Motijheel");
  sfx?.trainEvent(state, pos);
}
function moveDoors() {
  doors.forEach(({ leaves, d, bounds, amount, panel, gate }, index) => {
    const next = train.bays & (1 << index) ? train.aperture : 0;
    if (panel.collider.isEnabled() !== next <= 0.97)
      panel.collider.setEnabled(next <= 0.97);
    if (gate.panel.collider.isEnabled() !== next <= 0.97)
      gate.panel.collider.setEnabled(next <= 0.97);
    if (amount === next) return;
    doors[index].amount = next;
    leaves[0].position.z = -d + 0.5 + next;
    leaves[1].position.z = -d - 0.5 - next;
    for (let i = 0; i < 2; i++) gate.pair[i].position.z = leaves[i].position.z;
    if (amount > 0.97 !== next > 0.97) nav.dirty = true;
    if (next > 0.97) bounds.makeEmpty();
    else {
      bounds.min.set(1.55, 0, -d - 1);
      bounds.max.set(1.69, 2.15, -d + 1);
    }
    renderer.shadowMap.needsUpdate = true;
  });
}
function service(dt) {
  train.tick(dt, pos.x);
  trainRoot.position.z = train.trainZ;
  stationRoot.position.z = train.stationZ;
  physics.align(train.stationZ, train.trainZ);
  moveDoors();
  sfx?.motor(train, pos, dt, clock);
  const proximity =
    1 /
    (1 +
      Math.abs(
        pos.z - T.MathUtils.clamp(pos.z, train.trainZ - 46, train.trainZ - 10),
      ) *
        0.22);
  shake = Math.max(shake, Math.abs(train.speed) * 0.00015 * proximity);
  for (const e of enemies) {
    if (e.transit && !waves.unloading)
      e.root.position.z = e.home.z + train.trainZ;
  }
}
function walkOff(e, dt) {
  const p = e.root.position,
    t = e.transit;
  e.stagger = Math.max(0, e.stagger - dt);
  if (!waves.unloading) {
    // Move down the aisle from the inter-car vestibule to form a boarding queue.
    const side = t.bay === 43 ? -1 : 1;
    t.walk = Math.max(0, (t.walk ?? 3.7 + t.row * 0.32) - dt * 2.15);
    p.z -= side * t.walk;
    e.root.rotation.y = side > 0 ? 0 : Math.PI;
    animate(e, dt, t.walk ? 2.15 : 0);
    return;
  }
  if ((t.delay -= dt) > 0 || e.stagger) {
    animate(e, dt, 0);
    return;
  }
  e.state = "disembark";
  const target =
    p.x > 1.05
      ? new V(0.88, 0, -t.bay)
      : new V(-0.15 - t.row * 0.8, 0, -t.bay + (t.row % 2 ? -1.14 : 1.14));
  if (Math.abs(p.z + t.bay) > 0.08 && p.x > 2.8) target.set(p.x, 0, -t.bay);
  const delta = target.sub(p).clampLength(0, dt * 3.14);
  const heading = Math.atan2(delta.x, delta.z) - e.root.rotation.y;
  e.root.rotation.y +=
    Math.atan2(Math.sin(heading), Math.cos(heading)) * Math.min(1, dt * 10);
  if (!blocked(p.x + delta.x, p.z + delta.z)) p.add(delta);
  animate(e, dt, 3.14);
  if (p.x <= -0.14 - t.row * 0.8) {
    e.transit = null;
    e.home.copy(p);
    e.lastSeen = pos.clone().setY(0);
    e.memory = 12;
    e.next = e.id === 3 ? 0.31 : 0.55;
  }
}
function objectives() {
  if (
    mission === 0 &&
    (pos.z <= -5 || enemies.some((e) => e.wounded) || enemies.length < 3)
  )
    stage(1);
  const remaining = enemies.length > 0;
  if (mission === 1 && !remaining && !waves.completed && waves.request()) {
    train.summon();
    announce("Reinforcements incoming");
  }
  if (waves.unloading && !enemies.some((e) => e.transit)) waves.landed();
  if (mission === 1 && waves.completed && !remaining) {
    stage(2);
    announce("Platform clear · board coach 01");
  }
  if (mission === 2 && pos.x > 2.2 && (pos.z < -17.5 || pos.z > -12.5))
    train.close("dock", pos.x);
  if (mission === 3) {
    if (train.state === "PLAYER_BOARDING" && pos.x > 2.18)
      train.close("dock", pos.x);
    if (!remaining && pos.z < -40 && pos.x > 2.1 && train.open(2)) stage(4);
  }
  if (
    mission === 4 &&
    !remaining &&
    !waves.incoming &&
    !waves.unloading &&
    !waves.finished &&
    train.close("dispatch", pos.x)
  ) {
    waves.request();
    announce("Reinforcements incoming");
  }
}
function machine() {
  if (train.riding || pos.x > 1.6) return;
  let nearest,
    best = 1.75;
  for (const m of supplies) {
    const distance = Math.hypot(pos.x - m.x, pos.z - m.z);
    if (distance < best) {
      best = distance;
      nearest = m;
    }
  }
  return nearest;
}
function stage(n, restart = false) {
  mission = n;
  if (n === 2 || n === 4) {
    sound(1350, 0.45, "sine");
    sfx?.voice(new V(1.6, 1, -doors[n === 2 ? 0 : 1].d), 420, 0.61, 0.31, true);
  }
  resupplyMessage = 0;
  for (const m of supplies) m.used = false;
  if (n !== 1 || restart) {
    health = MAX_HP;
    ammo = guns.map((g) => g[1]);
    reserve = ammo.map((x) => x * 5);
    reload = 0;
    recovery = 0;
  }
  if (n === 3) {
    // A separate coach encounter starts only once the doors interlock.
    for (const args of guardDetail)
      enemy(...args).next = 0.65 + Math.random() * 0.45;
    nav.dirty = true;
  }
  marker.position.set(points[n][0], 0.53, -points[n][1]);
  marker.visible = true;
  try {
    localStorage.setItem("metro06", n);
  } catch {}
  sound(840, 0.36);
}
function reset(n) {
  fallenTick(fallen, 6);
  nav.dirty = true;
  trainRoot.position.z = stationRoot.position.z = 0;
  train.reset(n < 2 ? "DEPARTING" : n === 3 ? "IDLE" : "PLAYER_BOARDING");
  train.bays = n === 4 ? 2 : 3;
  waves.reset(n < 2 ? 0 : 1);
  resetHud();
  enemies.slice().forEach((e) => clearEnemy(e));
  damageSystem.reset();
  wireBirds.reset();
  if (n < 2) {
    enemy(-1, 14, 0);
    enemy(-2.7, 19, 1);
    enemy(0.6, 24, 2);
  }

  renderer.shadowMap.needsUpdate = true;
  stage(n, true);
  pos.set(spawns[n][0], 1.62, -spawns[n][1]);
  yaw = n === 2 ? -0.96 : 0;
  sight = pitch = height = jump = cool = damage = kick = hit = shake = 0;
  moveDoors();
  velocity.set(0, 0, 0);
  equip(0);
  play();
}
function play() {
  if (!audio && window.AudioContext) {
    audio = new AudioContext();
    master = audio.createGain();
    master.connect(audio.destination);
    sfx = new Acoustics(audio, master, cam);
    sfx.update(cam, $("fx").value / 100);
    music = audio.createGain();
    music.connect(master);
    for (let f of [55, 82.41, 110.4]) {
      const o = audio.createOscillator();
      o.frequency.value = f;
      o.connect(music);
      o.start();
    }
  }
  audio?.resume();
  playing = true;
  menu.hidden = true;
  $("hud").hidden = false;
  if (!mobile) renderer.domElement.requestPointerLock?.()?.catch(() => {});
}
function stop(mode) {
  playing = false;
  trigger = zoom = tapShot = false;
  $("aim").classList.remove("active");
  joyX = joyY = 0;
  for (let k in keys) keys[k] = false;
  document.exitPointerLock?.();
  menu.hidden = false;
  controls.close();
  $("hud").hidden = true;
  const paused = mode === "Paused",
    lost = mode === "Mission failed",
    end = mode === "Mission complete · Line 06 secured";
  $("status").textContent =
    mode || "05 missions   /   Secure the elevated line";
  $("start").querySelector("span").textContent = paused
    ? "Resume"
    : lost
      ? "Retry"
      : "Start game";
  $("start").onclick = paused ? play : () => reset(lost ? mission : 0);
  let saved = null;
  try {
    if (end) localStorage.removeItem("metro06");
    saved = localStorage.getItem("metro06");
    if (!/^[0-4]$/.test(saved)) saved = null;
  } catch {}
  if (paused) saved = mission;
  $("save").hidden = saved === null || lost;
  $("save").querySelector("span").textContent = paused
    ? "Restart checkpoint"
    : "Continue";
  $("save").onclick = () => reset(+saved);
  $("home").hidden = !mode;
  $("home").onclick = () => {
    enemies.slice().forEach((e) => clearEnemy(e));
    fallenTick(fallen, 6);
    damageSystem.reset();
  wireBirds.reset();
    train.reset();
    service(0);
    stop();
  };
}
function blocked(x, z, elevation = 0) {
  if (
    x < deck.minX ||
    x > deck.maxX ||
    z > deck.maxZ ||
    z < deck.minZ ||
    (train.riding && x < 1.92) ||
    (x > 1.28 && (train.trainZ !== 0 || z > -10 || z < -46)) ||
    (x > 1.28 &&
      x < 1.92 &&
      !doors.some((d) => d.amount > 0.97 && Math.abs(z + d.d) < 0.78))
  )
    return true;
  return solids.some(
    (b) =>
      x > b.min.x - 0.23 &&
      x < b.max.x + 0.23 &&
      z - (b.aboard ? train.trainZ : train.stationZ) > b.min.z - 0.23 &&
      z - (b.aboard ? train.trainZ : train.stationZ) < b.max.z + 0.23 &&
      elevation < b.max.y,
  );
}
function wall(origin, direction) {
  ray.set(origin, direction);
  let distance = 100;
  for (const b of solids) {
    ray.origin.z = origin.z - (b.aboard ? train.trainZ : train.stationZ);
    if (!b.isEmpty() && ray.intersectBox(b, tmp))
      distance = Math.min(distance, ray.origin.distanceTo(tmp));
  }
  return distance;
}
function load() {
  if (!reload && ammo[weapon] < guns[weapon][1] && reserve[weapon]) {
    reload = guns[weapon][4];
    sfx?.weapon(weapon, "reload", pos);
  }
}
let shake = 0;
function noise(p) {
  if (p.distanceTo(pos) < 3) shake = 0.008;
  nav.dirty = true;
  renderer.shadowMap.needsUpdate = true;
  hear(enemies, p, 18);
}
function shoot() {
  if (!ammo[weapon]) {
    sfx?.weapon(weapon, "empty", pos);
    cool = 0.35;
    load();
    return;
  }
  const [, , basePower, delay] = guns[weapon];
  const power = basePower * activeRound.power;
  cool = delay * activeRound.delay;
  kick = [1, 0.69, 1.55, 0.9][weapon];
  ammo[weapon]--;
  damageSystem.shot++;
  hear(enemies, pos, 24);
  gun.updateWorldMatrix(true, true);
  const muzzle = flash.getWorldPosition(new V());
  const forward = cam.getWorldDirection(new V());
  effects.fire(muzzle, forward, weapon);
  cycle.reset().play();
  physics.eject(
    weapon,
    gun.localToWorld(new V(0.056, 0.078, -0.024)),
    cam.getWorldQuaternion(new T.Quaternion()),
  );
  sfx?.weapon(weapon, "fire", muzzle);
  flash.rotation.z = Math.random() * Math.PI;
  for (let i = 0; i < (weapon === 2 ? 8 : 1); i++) {
    cam.getWorldDirection(dir);
    if (weapon === 2)
      dir
        .add(new V((Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.1, 0))
        .normalize();
    ray.set(pos, dir);
    const surface = damageSystem.trace(pos, dir);
    let dist = surface?.distance ?? 95,
      target;
    for (const e of enemies) {
      e.bounds.setFromCenterAndSize(
        tmp.copy(e.root.position).setY(0.9 - e.duck * 0.12),
        new V(
          0.74 * e.role.scale,
          1.85 * e.role.height - e.duck * 0.4,
          0.66 * e.role.scale,
        ),
      );
      if (ray.intersectBox(e.bounds, tmp) && pos.distanceTo(tmp) < dist) {
        target = e;
        dist = pos.distanceTo(tmp);
      }
    }
    const p = pos.clone().addScaledVector(dir, dist);
    if (!i) effects.tracer(muzzle, p, activeRound);
    if (!target)
      wireBirds.checkShot(pos, dir, dist, power, damageSystem.shot);
    if (!target && surface) {
      damageSystem.hit(surface, dir, power, sfx);
      if (!i) hear(enemies, surface.point, 9);
    }
    if (target) {
      effects.impact(p, dir.clone().negate(), "metal", 0.37);
      hit = 0.16;
      const head = p.y > 1.45 * target.role.height - target.duck * 0.24;
      target.hp -= Math.round(power * (head ? 2 : target.id === 2 ? 0.76 : 1));
      target.wounded = 1.5;
      if (!i || weapon !== 2) sfx?.impact(head ? "metal" : "rubber", p, 0.75);
      if (target.hp <= 0) clearEnemy(target, true);
      else {
        target.stagger = target.id === 2 && !head ? 0.055 : 0.17;
        target.next = Math.max(0.34, target.next);
      }
    }
  }
}
function distance() {
  return Math.hypot(pos.x - marker.position.x, pos.z - marker.position.z);
}
function interact() {
  if (!playing) return;
  const m = machine();
  if (m && !m.used) {
    if (
      health === MAX_HP &&
      reserve[weapon] === guns[weapon][1] * 5 &&
      ammo[weapon] === guns[weapon][1]
    )
      return;
    health = Math.min(MAX_HP, health + 90);
    ammo[weapon] = guns[weapon][1];
    reserve[weapon] = ammo[weapon] * 5;
    reload = 0;
    m.used = true;
    resupplyMessage = 2;
    sound(905, 0.32, "sine");
    sfx?.impact("metal", new V(m.x, 1, m.z), 0.22);
    return;
  }
  if (distance() < 2.3 && mission === 2 && pos.x >= 2.18)
    train.close("ride", pos.x);
  else if (
    mission === 4 &&
    waves.finished &&
    !enemies.length &&
    distance() < 2.4
  )
    stop("Mission complete · Line 06 secured");
}
function look(x, y) {
  const s = 0.000045 * (+$("sens").value + 5) * (zoom ? 0.55 : 1);
  yaw -= x * s;
  pitch = T.MathUtils.clamp(pitch - y * s, -1.36, 1.36);
}
onkeydown = (e) => {
  if (!playing || e.repeat) return;
  keys[e.code] = true;
  if (e.code === "Escape") stop("Paused");
  if (e.code === "KeyR") load();
  if (e.code === "KeyB") controls.cycle();
  if (e.code === "KeyE") interact();
  if (+e.key >= 1 && +e.key <= 4) equip(+e.key - 1);
  if (e.code === "Space" && !height) jump = 5;
};
onkeyup = (e) => (keys[e.code] = false);
onblur = () => {
  if (playing) stop("Paused");
};
document.onpointerlockchange = () => {
  if (playing && !document.pointerLockElement) stop("Paused");
};
oncontextmenu = (e) => e.preventDefault();
onmousemove = (e) => {
  if (playing && (document.pointerLockElement || e.buttons === 2))
    look(e.movementX, e.movementY);
};
renderer.domElement.onmousedown = (e) => {
  if (mobile) return;
  if (playing) {
    if (e.button === 0) trigger = tapShot = true;
    if (e.button === 2) zoom = true;
  }
};
onmouseup = (e) => {
  if (!mobile && e.button === 0) trigger = false;
  if (e.button === 2) zoom = false;
};
let tapShot = false;
for (const el of [renderer.domElement, $("stick"), $("fire")]) {
  el.onpointerdown = (e) => {
    if (e.pointerType === "mouse") return;
    el.setPointerCapture(e.pointerId);
    let x = e.clientX,
      y = e.clientY;
    if (el === $("fire")) {
      trigger = true;
      tapShot = true;
    }
    el.onpointermove = (p) => {
      if (el === $("stick")) {
        joyX = (p.clientX - x) / 38;
        joyY = (p.clientY - y) / 38;
      } else {
        look((p.clientX - x) * 2, (p.clientY - y) * 2);
        x = p.clientX;
        y = p.clientY;
      }
    };
  };
  el.onlostpointercapture = () => {
    el.onpointermove = null;
    if (el === $("fire")) trigger = false;
    if (el === $("stick")) joyX = joyY = 0;
  };
}
$("cycle").onclick = () => equip((weapon + 1) % guns.length);
$("aim").onclick = () => {
  zoom = !zoom;
  $("aim").classList.toggle("active", zoom);
};
$("use").onclick = interact;
$("reload").onclick = load;
$("pause").onclick = () => stop("Paused");
function update(dt) {
  resupplyMessage -= dt;
  service(dt);
  physics.tick(dt);
  recovery -= dt;
  if (recovery <= 0 && health < MAX_HP * 0.65)
    health = Math.min(MAX_HP * 0.65, health + dt * 8);
  const crouch = keys.ControlLeft || keys.ControlRight;
  const speed = crouch ? 1.9 : keys.ShiftLeft ? 7 : 4.3;
  const move = new V(
    joyX + Number(!!keys.KeyD) - Number(!!keys.KeyA),
    0,
    joyY + Number(!!keys.KeyS) - Number(!!keys.KeyW),
  )
    .clampLength(0, 1)
    .multiplyScalar(speed)
    .applyAxisAngle(new V(0, 1, 0), yaw);
  velocity.lerp(move, 1 - Math.exp(-13 * dt));
  for (const a of ["x", "z"]) {
    const old = pos[a];
    pos[a] += velocity[a] * dt;
    if (blocked(pos.x, pos.z, height)) pos[a] = old;
  }
  height = Math.max(0, height + (jump -= 14 * dt) * dt);
  if (!height) jump = 0;
  const prev = walk;
  walk += velocity.length() * dt * 2.1;
  if (!height && Math.floor(prev / Math.PI) !== Math.floor(walk / Math.PI)) {
    sound(88, 0.1, "triangle", 0.17);
    if (!crouch) hear(enemies, pos, speed > 5 ? 10 : 4);
  }
  pos.y = T.MathUtils.lerp(
    pos.y,
    (crouch ? 1.02 : 1.62) + height + 0.024 * Math.sin(walk),
    Math.min(1, dt * 19),
  );
  shake *= Math.exp(-19 * dt);
  cam.rotation.set(
    pitch + kick * 0.021 + shake * Math.sin(clock * 96),
    yaw + shake * Math.cos(clock * 69),
    kick * 0.004,
    "YXZ",
  );
  cam.fov = T.MathUtils.lerp(cam.fov, zoom && !reload ? 47 : 72, dt * 13);
  cam.updateProjectionMatrix();
  cool -= dt;
  kick = Math.max(0, kick - dt * 10);
  hit -= dt;
  damage -= dt;
  if (reload) {
    reload = Math.max(0, reload - dt);
    if (!reload) {
      let n = Math.min(reserve[weapon], guns[weapon][1] - ammo[weapon]);
      ammo[weapon] += n;
      reserve[weapon] -= n;
      sfx?.weapon(weapon, "insert", pos);
    }
  } else if ((trigger || tapShot) && cool <= 0) shoot();
  tapShot = false;
  // Lower the weapon during a magazine change, even when aim is held.
  const dip = Math.sin((Math.PI * reload) / guns[weapon][4]);
  sight = T.MathUtils.damp(sight, zoom && !reload ? 1 : 0, 29, dt);
  recoil.update(dt);
  const offset = 0.216 * Math.min(1, cam.aspect);
  gun.position.set(
    (1 - sight) * (offset + 0.012 * Math.sin(walk)),
    T.MathUtils.lerp(
      -0.239 + 0.008 * Math.cos(walk) - 0.18 * dip,
      weapon === 3 ? -0.108 : -0.164,
      sight,
    ),
    -0.514 + sight * 0.024 + kick * 0.055 - 0.065 * dip,
  );
  gun.rotation.x = kick * 0.085 - 0.32 * dip;
  gun.rotation.z = -0.25 * dip + (1 - sight) * 0.037;
  flash.visible = effects.time > 0;
  if (flash.visible)
    flash.scale.set(
      0.021 + 0.034 * Math.random(),
      0.028 + 0.025 * Math.random(),
      [0.19, 0.13, 0.27, 0.094][weapon],
    );

  fallenTick(fallen, dt);
  for (const e of enemies) {
    e.wounded = Math.max(0, (e.wounded || 0) - dt);
    if (e.transit) walkOff(e, dt);
    else {
      e.elapsed = (e.elapsed || 0) + dt;
      if (
        e.elapsed >=
        (e.root.position.distanceToSquared(pos) > 400 ? 0.095 : 0.016)
      ) {
        updateOpponent(e, e.elapsed, enemies, pos, nav, wall, hostileFire);
        e.elapsed = 0;
      }
    }
    if (health <= 0) {
      stop("Mission failed");
      return;
    }
  }
  objectives();
  const pending = waves.incoming && waves.wave === waves.completed + 1;
  const active = enemies.length;
  const waiting = waves.incoming || waves.unloading;
  const exiting =
    mission === 4 && !waves.finished && pos.x > 1.08 && !waiting && !active;
  marker.visible =
    mission === 0 ||
    (!active && !waiting && !exiting && !train.riding && !train.rideRequested);
  marker.rotation.y += dt * 2;
  marker.scale.setScalar(Math.min(1, distance() / 6));
  const objective = waves.incoming
    ? train.state === "APPROACHING" || train.state === "DECELERATING"
      ? "Metro train arriving"
      : "Reinforcements incoming"
    : mission === 3 && !active
      ? train.riding
        ? "Returning to Motijheel"
        : "Reach the rear door"
      : mission === 4 && active
        ? "Clear the final wave"
        : exiting
          ? "Exit coach 03 · stand clear"
          : tasks[mission];
  const text =
    "<b>0" +
    (mission + 1) +
    " / " +
    missions[mission] +
    "</b><br>" +
    objective +
    (marker.visible ? " · " + Math.ceil(distance()) + " m" : "");
  if ($("mission").innerHTML !== text) $("mission").innerHTML = text;
  const waitingCount = pending ? waves.routes[waves.completed].length : active;
  drawVitals(
    dt,
    health,
    enemies,
    cam,
    wall,
    waves.wave + Number(pending),
    waitingCount,
  );
  const bearing =
    Math.atan2(marker.position.x - pos.x, pos.z - marker.position.z) + yaw;
  $("prompt").textContent = !marker.visible
    ? ""
    : distance() < 2.3 && [2, 4].includes(mission)
      ? mission === 2
        ? pos.x < 2.18
          ? "Enter the coach"
          : "[ E ] Ride train · or walk down aisle"
        : "[ E ] Restore power"
      : Math.cos(bearing) < 0.94
        ? Math.sin(bearing) > 0
          ? "Turn right ↻"
          : "↺ Turn left"
        : "";
  if (active === 1 && !waiting && mission !== 0) {
    const last = enemies[0].root.position;
    const bearing = Math.atan2(last.x - pos.x, pos.z - last.z) + yaw;
    if (Math.cos(bearing) < 0)
      $("prompt").textContent =
        Math.sin(bearing) > 0
          ? "Last hostile · turn right ↻"
          : "↺ Last hostile · turn left";
  }
  const nearby = machine();
  if (resupplyMessage > 0) $("prompt").textContent = "Health and ammo restored";
  else if (nearby && !nearby.used)
    $("prompt").textContent =
      health === MAX_HP &&
      ammo[weapon] === guns[weapon][1] &&
      reserve[weapon] === guns[weapon][1] * 5
        ? "Full supplies"
        : "[ E ] Health + ammo";
  else if (train.state === "DOORS_CLOSING")
    $("prompt").textContent = "Doors closing · stand clear";
  else if (exiting)
    $("prompt").textContent = "Exit at the sliding doors · Coach 03";
  else if (playing && !mobile && !document.pointerLockElement)
    $("prompt").textContent = "Hold right mouse and drag to look";
  $("dot").textContent = hit > 0 ? "✕" : "+";
  $("dot").style.color = hit > 0 ? "salmon" : "white";

  const count = reload ? "Reloading" : ammo[weapon] + " / " + reserve[weapon];
  if ($("count").textContent !== count) $("count").textContent = count;
  $("hud").style.boxShadow = damage > 0 ? "inset 0 0 100px #e52222aa" : "none";
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;
  if (master) {
    master.gain.value = playing ? $("vol").value / 100 : 0;
    music.gain.value = $("music").value * 0.0009;
    sfx.update(cam, $("fx").value / 100);
  }
  gun.visible = playing;
  if (playing) {
    effects.tick(dt, cam);
    update(dt);
  } else if ($("home").hidden) {
    pos.set(-1.25, 1.58, -4.7);
    cam.fov = 56;
    cam.updateProjectionMatrix();
    cam.rotation.set(
      -0.07,
      -(cam.aspect < 1 ? 0.66 : 0.325) + 0.028 * Math.sin(clock * 0.23),
      0,
      "YXZ",
    );
    marker.visible = false;
  }
  breeze(clock, cam, settings);
  wireBirds.tick(dt, clock, train, cam);
  drawSquad(cam, enemies, fallen, settings.range);
  detailLevel(cam, settings.range);
  faults.tick(cam, playing ? dt : 0, settings, $("blink").checked);
  illuminate(cam, dt, settings);
  renderer.render(scene, cam);
  requestAnimationFrame(frame);
}
$("status").textContent = "Loading station and physics…";
Physics.create(scene, settings, (...args) => sfx?.contact(...args))
  .then((sim) => {
    physics = sim;
    damageSystem = new Damage(scene, sim, effects, records, targets, noise);
    stop();
    $("start").disabled = false;
    frame(last);
  })
  .catch((error) => {
    console.error(error);
    $("status").textContent =
      "Unable to start physics. Reload in a WebGL 2 browser with WebAssembly enabled.";
  });
