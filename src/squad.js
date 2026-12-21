import { deck } from "./layout.js";
import * as T from "three";
const V = T.Vector3,
  random = Math.random,
  damp = T.MathUtils.damp;
const roles = [
  {
    name: "Standard",
    hp: 92,
    gun: 0,
    color: 0x485453,
    height: 1,
    scale: 1,
    speed: 1.52,
    burst: 3,
    reach: 18,
  },
  {
    name: "Tactical",
    hp: 112,
    gun: 1,
    color: 0x654b3d,
    height: 0.976,
    scale: 0.87,
    speed: 2.15,
    burst: 4,
    reach: 23,
  },
  {
    name: "Heavy",
    hp: 164,
    gun: 2,
    color: 0x303950,
    height: 1.035,
    scale: 1.15,
    speed: 1.26,
    burst: 5,
    reach: 23,
  },
  {
    name: "Elite",
    hp: 150,
    gun: 0,
    color: 0x492935,
    height: 1.02,
    scale: 1.02,
    speed: 2.48,
    burst: 5,
    reach: 25,
  },
  {
    name: "Rail unit",
    hp: 104,
    gun: 3,
    color: 0x26534e,
    height: 1,
    scale: 0.95,
    speed: 1.9,
    burst: 3,
    reach: 20,
  },
];
const cap = new T.CapsuleGeometry(0.5, 0.28, 3, 8);
const metal = new T.MeshStandardMaterial({ color: 0x151e26, metalness: 0.34 });
const visor = new T.MeshStandardMaterial({
  color: 0xff6338,
  emissive: 0xad240c,
});
const gold = new T.MeshStandardMaterial({ color: 0xf2a13a, metalness: 0.46 });
const reflective = new T.MeshStandardMaterial({ color: 0xb2dfc2 });
const red = new T.MeshStandardMaterial({ color: 0xb73525 });
const cloth = roles.map(
  (r) => new T.MeshStandardMaterial({ color: r.color, roughness: 0.95 }),
);
const footprint = new T.CircleGeometry(0.37, 12),
  shade = new T.MeshBasicMaterial({
    color: 0x191e24,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
const shape = new T.BoxGeometry();
function piece(group, x, y, z, w, h, l, mat, geo = shape) {
  const mesh = new T.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, l);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}
function pivot(parent, x, y, z) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
export function createOpponent(scene, x, d, id) {
  const role = roles[id % roles.length],
    fabric = cloth[id % roles.length];
  const root = pivot(scene, x, 0, -d);
  const upper = pivot(root, 0, 0.82, 0),
    legs = [],
    arms = [];
  root.scale.set(role.scale, role.height, role.scale);
  piece(upper, 0, 0.24, 0, 0.48, 0.53, 0.32, fabric, cap);
  piece(upper, 0, 0.25, 0.047, 0.46, 0.38, 0.325, metal);
  piece(upper, 0, 0.33, 0.219, 0.33, 0.055, 0.017, red);
  piece(upper, 0, 0.724, 0, 0.315, 0.323, 0.309, metal, cap);
  piece(upper, 0, 0.827, 0, 0.371, 0.202, 0.365, fabric, cap);
  piece(upper, 0, 0.762, 0.147, 0.265, 0.055, 0.052, visor);
  piece(upper, 0, 0.78, 0.179, 0.033, 0.063, 0.021, metal);
  for (let i = -1; i <= 1; i++)
    piece(upper, i * 0.125, 0.115, 0.221, 0.108, 0.154, 0.084, fabric);
  if (id === 3) {
    piece(upper, 0, 0.91, 0.04, 0.225, 0.074, 0.31, metal);
    for (const s of [-1, 1])
      piece(upper, s * 0.25, 0.393, 0.032, 0.16, 0.177, 0.34, gold);
    piece(upper, 0, 0.303, 0.235, 0.058, 0.29, 0.021, gold);
  }
  if (id === 4) {
    for (const s of [-1, 1])
      piece(upper, 0.157 * s, 0.259, 0.222, 0.055, 0.32, 0.025, reflective);
    piece(upper, 0, 0.87, 0.077, 0.372, 0.04, 0.298, reflective);
  }
  if (id === 2) {
    for (const s of [-1, 1])
      piece(upper, s * 0.315, 0.38, 0, 0.2, 0.225, 0.35, metal);
    piece(upper, 0, 0.577, 0.179, 0.325, 0.184, 0.12, fabric);
    piece(upper, 0, 0.25, -0.256, 0.47, 0.48, 0.21, fabric);
    piece(upper, -0.17, 0.71, -0.265, 0.023, 0.55, 0.023, metal);
  } else if (id === 1) piece(upper, 0, 0.872, 0.129, 0.369, 0.05, 0.253, metal);
  for (const s of [-1, 1]) {
    const leg = pivot(root, 0.134 * s, 0.811, 0),
      arm = pivot(upper, 0.289 * s, 0.41, 0);
    piece(leg, 0, -0.21, 0, 0.213, 0.365, 0.241, fabric, cap);
    piece(leg, 0, -0.4, 0.084, 0.162, 0.17, 0.117, metal);
    const knee = pivot(leg, 0, -0.406, 0);
    piece(knee, 0, -0.17, 0, 0.17, 0.307, 0.173, fabric, cap);
    piece(knee, 0, -0.33, 0.047, 0.194, 0.146, 0.292, metal);
    piece(arm, 0, -0.112, 0.053, 0.19, 0.23, 0.219, fabric, cap);
    piece(arm, 0, -0.105, 0.053, 0.195, 0.062, 0.219, red);
    piece(
      arm,
      -0.066 * s,
      -0.206,
      0.243,
      0.144,
      0.151,
      0.321,
      fabric,
    ).rotation.y = -s * 0.41;
    piece(arm, -0.139 * s, -0.185, 0.412, 0.146, 0.147, 0.148, metal, cap);
    legs.push({ leg, knee });
    arms.push(arm);
  }
  const weapon = pivot(upper, 0.081, 0.238, 0.395);
  piece(weapon, 0, 0, 0, 0.09, 0.135, 0.485, metal);
  piece(weapon, 0, 0.09, 0.014, 0.056, 0.086, 0.098, fabric);
  piece(weapon, 0, -0.125, 0.057, 0.072, 0.193, 0.091, metal);
  piece(weapon, 0, 0, 0.314, 0.052, 0.052, id === 2 ? 0.417 : 0.296, metal);
  const muzzle = piece(weapon, 0, 0, 0.524, 0.104, 0.104, 0.161, visor);
  muzzle.visible = false;
  const shadow = new T.Mesh(footprint, shade);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);
  return {
    root,
    upper,
    legs,
    arms,
    weapon,
    muzzle,
    role,
    id,
    home: root.position.clone(),
    hp: role.hp,
    stagger: 0,
    next: (id === 3 ? 0.58 : 1.1) + random() * 0.55,
    bounds: new T.Box3(),
    state: "patrol",
    goal: new V(),
    memory: 0,
    lastSeen: null,
    reload: 0,
    rounds: role.burst,
    route: [],
    replan: 0,
    phase: id * 2,
    patrol: 1,
    flash: 0,
    duck: 0,
    tactics: 0,
    retreat: 0,
    alert: 0,
  };
}
// Breadth-first routing on a half metre grid. Rebuild only when doors or obstacles change.
export class Navigation {
  constructor(blocked) {
    this.blocked = blocked;
    this.x0 = deck.left + 0.25;
    this.width = Math.ceil((deck.maxX - this.x0) * 2) + 1;
    this.height = (deck.maxZ - deck.minZ) * 2 + 1;
    this.count = this.width * this.height;
    this.open = new Uint8Array(this.count);
    this.queue = new Int32Array(this.count);
    this.back = new Int32Array(this.count);
    this.dirty = true;
  }
  point(i) {
    return new V(
      (i % this.width) * 0.5 + this.x0,
      0,
      deck.maxZ - Math.floor(i / this.width) * 0.5,
    );
  }
  prepare() {
    if (!this.dirty) return;
    for (let i = 0; i < this.count; i++) {
      const p = this.point(i);
      this.open[i] = Number(!this.blocked(p.x, p.z));
    }
    this.dirty = false;
  }
  nearest(p) {
    let best = Infinity,
      id = -1;
    for (let i = 0; i < this.count; i++) {
      if (!this.open[i]) continue;
      const d =
        ((i % this.width) * 0.5 + this.x0 - p.x) ** 2 +
        (deck.maxZ - Math.floor(i / this.width) * 0.5 - p.z) ** 2;
      if (d < best) {
        best = d;
        id = i;
        if (d < 0.05) return id;
      }
    }
    return id;
  }
  path(a, b) {
    this.prepare();
    const start = this.nearest(a),
      end = this.nearest(b);
    if (start < 0 || end < 0) return [];
    this.back.fill(-1);
    this.back[start] = start;
    this.queue[0] = start;
    let cursor = 0,
      length = 1,
      closest = start,
      best = Infinity;
    while (cursor < length) {
      const i = this.queue[cursor++];
      const d = this.point(i).distanceToSquared(b);
      if (d < best) {
        best = d;
        closest = i;
      }
      if (i === end) break;
      for (const j of [i - 1, i + 1, i - this.width, i + this.width]) {
        if (
          !this.open[j] ||
          this.back[j] !== -1 ||
          Math.abs((i % this.width) - (j % this.width)) > 1
        )
          continue;
        this.back[j] = i;
        this.queue[length++] = j;
      }
    }
    const route = [];
    for (let i = closest; i !== start; i = this.back[i])
      route.push(this.point(i));
    return route.reverse();
  }
}
export function hear(enemies, where, radius) {
  for (const e of enemies) {
    const distance = e.root.position.distanceTo(where);
    if (distance > radius || e.alert > 0) continue;
    e.lastSeen = where.clone().setY(0);
    e.memory = 5;
    e.state = "investigate";
    e.replan = 0;
    e.suspicion = (e.id === 3 ? 0.08 : 0.27) + distance * 0.011;
  }
}
function findCover(enemy, threat, nav, wall) {
  const p = enemy.root.position;
  let choice = null,
    score = Infinity;
  const cover = [];
  if (p.x > 1.6) {
    for (const d of [10, 22, 34, 46])
      for (const x of [2.34, 4.66]) cover.push(new V(x, 0, -d));
  } else {
    for (let d = deck.firstColumn; d <= deck.lastColumn; d += 6) {
      cover.push(new V(-3.91, 0, -d));
      cover.push(new V(-4.67, 0, -d - 2));
    }
  }
  for (const spot of cover) {
    const candidate = spot
      .clone()
      .addScaledVector(spot.clone().sub(threat).setY(0).normalize(), 0.87);
    if (nav.blocked(candidate.x, candidate.z)) continue;
    const dist = p.distanceTo(candidate);
    if (dist > 7.8 || dist > score) continue;
    const from = candidate.clone().setY(1.25),
      sight = threat.clone().sub(from);
    if (wall(from, sight.normalize()) < from.distanceTo(threat)) {
      score = dist;
      choice = candidate;
    }
  }
  return choice;
}
export function animate(e, dt, speed) {
  const crouch = e.state === "cover" || e.state === "reload";
  e.duck = damp(e.duck, crouch ? 1 : 0, 9, dt);
  e.phase += dt * (speed > 0.05 ? speed * (e.id === 2 ? 4 : 5) : 1.65);
  e.upper.rotation.z =
    (e.id === 2 ? 0.07 : 0.027) * Math.sin(e.phase) * Math.min(1, speed) +
    (e.id === 3 && e.state === "flank" ? 0.16 : 0);
  e.upper.position.y = 0.82 + 0.022 * Math.sin(e.phase * 2) - 0.255 * e.duck;
  e.upper.rotation.x = damp(
    e.upper.rotation.x,
    e.duck * 0.22 - e.stagger * 1.6 - e.flash,
    15,
    dt,
  );
  e.legs.forEach(({ leg, knee }, i) => {
    const step = (i ? 1 : -1) * Math.sin(e.phase) * Math.min(1, speed);
    leg.rotation.x = damp(leg.rotation.x, step * 0.48 - e.duck * 0.78, 16, dt);
    knee.rotation.x = damp(
      knee.rotation.x,
      e.duck * 1.36 + Math.max(0, -step) * 0.61,
      16,
      dt,
    );
    e.arms[i].rotation.x = damp(
      e.arms[i].rotation.x,
      (e.reload > 0 ? 0.77 : e.alert > 0 ? -0.14 : 0.27) + step * 0.05,
      11,
      dt,
    );
  });
  e.weapon.rotation.x = damp(
    e.weapon.rotation.x,
    e.reload > 0 ? 0.82 : e.alert > 0 ? -0.1 : 0.24,
    12,
    dt,
  );
  e.muzzle.visible = e.flash > 0;
}
export function updateOpponent(e, dt, team, player, nav, wall, fire) {
  const p = e.root.position,
    angle = e.root.rotation.y;
  const eye = p.clone().setY(1.46 - e.duck * 0.24),
    delta = player.clone().sub(eye);
  const distance = delta.length();
  delta.normalize();
  const sees =
    distance < e.role.reach + 3 &&
    (distance < 2.8 ||
      Math.sin(angle) * delta.x + Math.cos(angle) * delta.z >
        (e.alert > 0 ? -0.25 : [0.26, 0.04, 0.32, -0.2, 0.2][e.id])) &&
    wall(eye, delta) >= distance - 0.02;
  for (const k of [
    "memory",
    "alert",
    "retreat",
    "next",
    "replan",
    "stagger",
    "flash",
    "tactics",
    "suspicion",
  ])
    e[k] = Math.max(0, (e[k] || 0) - dt);
  // Active squads keep closing the distance around obstacles and through
  // open gangways. The sight and range tests still gate every shot.
  if (e.pursuit) {
    e.lastSeen = player.clone().setY(0);
    e.memory = 10;
    e.suspicion = 0;
  }
  if (sees) {
    e.lastSeen = player.clone().setY(0);
    e.memory = 5.6;
    e.alert = 1.4;
    e.suspicion = 0;
    for (const ally of team) {
      if (ally === e || ally.alert > 0 || p.distanceTo(ally.root.position) > 14)
        continue;
      ally.lastSeen = e.lastSeen.clone();
      ally.memory = 4;
      ally.suspicion = 0;
    }
  }
  if (e.reload > 0) {
    e.reload = Math.max(0, e.reload - dt);
    if (!e.reload) e.rounds = e.role.burst;
  }
  const oldState = e.state;
  const goal = e.goal.copy(p);
  const axis = delta.clone().setY(0).normalize();
  if (e.memory <= 0) {
    e.state = "patrol";
    goal.copy(e.home);
    goal.z += e.patrol * 1.9;
    if (goal.distanceTo(p) < 0.4 || nav.blocked(goal.x, goal.z)) e.patrol *= -1;
    if (e.id === 0 && Math.cos(e.phase * 0.5) < -0.86) {
      e.state = "idle";
      goal.copy(p);
    }
  } else if (e.suspicion > 0) e.state = "suspicious";
  else if (e.retreat > 0 && e.cover) {
    goal.copy(e.cover);
    e.state = p.distanceTo(goal) < 0.47 ? "cover" : "retreat";
  } else if (e.reload > 0) e.state = "reload";
  else if (!sees) {
    goal.copy(e.lastSeen);
    e.state = goal.distanceTo(p) < 1.35 ? "search" : "investigate";
  } else {
    if (!e.tactics && (e.stagger > 0 || e.hp < 50 || e.rounds === 1)) {
      e.cover = findCover(e, player, nav, wall);
      e.tactics = 5;
      if (e.cover) e.retreat = e.pursuit ? 0.72 : 2.8;
    }
    if (distance < 1.45 && e.hp < 60) {
      goal.addScaledVector(axis, -1.45);
      e.state = "retreat";
    } else if (
      (e.id === 1 || e.id === 3) &&
      p.x < 1.3 &&
      player.x < 1.3 &&
      distance > 4.5
    ) {
      goal.copy(e.lastSeen);
      goal.x = player.x > -1.35 ? -2.87 : 0.66;
      e.state = "flank";
    } else if (distance > (e.id === 2 ? 4.7 : 3.45)) {
      goal.copy(e.lastSeen);
      e.state = "chase";
    } else e.state = "attack";
    if (!e.next && !e.stagger && distance <= e.role.reach) {
      e.flash = 0.082;
      e.next = (e.id === 3 ? 0.48 : 0.64) + random() * 0.39;
      fire(eye, e);
      if (--e.rounds <= 0) e.reload = 1.42;
    }
  }
  if (e.state !== oldState) e.replan = 0;
  const start = p.clone();
  const moving = goal.distanceTo(p) > 0.34 && !e.stagger;
  if (moving) {
    if (!e.replan) {
      e.route = nav.path(p, goal);
      e.replan = 0.32 + random() * 0.12;
    }
    while (e.route.length && e.route[0].distanceTo(p) < 0.155) e.route.shift();
    const next = e.route[0] ?? goal;
    const stride = next.clone().sub(p).setY(0);
    const speed =
      e.state === "patrol" ? 0.65 : e.role.speed * (e.pursuit ? 1.43 : 1);
    stride.clampLength(0, speed * dt);
    const clear = (q) =>
      !nav.blocked(q.x, q.z) &&
      !team.some(
        (m) =>
          m !== e &&
          q.distanceToSquared(m.root.position) < 0.49 &&
          q.distanceToSquared(m.root.position) <
            p.distanceToSquared(m.root.position),
      );
    const aim = p.clone().add(stride);
    if (clear(aim)) p.copy(aim);
    else {
      // Slide past another pursuer instead of queuing behind a blocked tile.
      const turn = e.id % 2 ? 1 : -1;
      for (const side of [turn, -turn]) {
        aim.set(p.x + stride.z * side, p.y, p.z - stride.x * side);
        if (clear(aim)) {
          p.copy(aim);
          break;
        }
      }
      e.replan = 0;
    }
  }
  const heading = sees
    ? axis
    : e.state === "search"
      ? new V(Math.sin(e.phase * 2), 0, Math.cos(e.phase * 2))
      : goal.clone().sub(p);
  if (heading.lengthSq() > 0.001) {
    const diff = Math.atan2(heading.x, heading.z) - angle;
    e.root.rotation.y +=
      Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 8));
  }
  animate(e, dt, p.distanceTo(start) / Math.max(dt, 0.001));
}
export function fall(e) {
  e.state = "dead";
  e.age = 0;
  e.muzzle.visible = false;
  e.side = e.id % 2 ? 1 : -1;
  return e;
}
export function fallenTick(fallen, dt) {
  for (let i = fallen.length - 1; i >= 0; i--) {
    const e = fallen[i];
    e.age += dt;
    const u = Math.min(1, e.age / 0.54);
    e.root.rotation.x = e.side * 1.53 * u * u;
    e.root.position.y = 0.25 * u;
    e.upper.rotation.x = -0.2 * e.side * u;
    if (e.age > 5) {
      e.root.removeFromParent();
      fallen.splice(i, 1);
    }
  }
}

// Characters retain independent animation pivots. Submit matching pieces from
// the visible squad together, dropping tiny webbing details at long range.
export function squadRenderer(scene) {
  const batches = new Map(),
    frustum = new T.Frustum(),
    projection = new T.Matrix4();
  const sphere = new T.Sphere(new V(), 1.45);
  function groupFor(m) {
    const key = m.geometry.uuid + m.material.uuid;
    if (!batches.has(key)) {
      // The busiest batch is the metal equipment on nine actors plus recent falls.
      const draw = new T.InstancedMesh(m.geometry, m.material, 480);
      draw.frustumCulled = false;
      draw.castShadow = m.castShadow;
      draw.receiveShadow = m.receiveShadow;
      draw.instanceMatrix.setUsage(T.DynamicDrawUsage);
      draw.count = 0;
      scene.add(draw);
      batches.set(key, draw);
    }
    return batches.get(key);
  }
  return (camera, enemies, fallen, range) => {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      projection.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
    for (const draw of batches.values()) draw.count = 0;
    for (const e of [...enemies, ...fallen]) {
      // Invisible rig meshes still update their transforms, including muzzle and limbs.
      e.root.visible = false;
      e.root.updateWorldMatrix(true, true);
      sphere.center.setFromMatrixPosition(e.root.matrixWorld);
      sphere.center.y += 0.86;
      if (!frustum.intersectsSphere(sphere)) continue;
      const dist = sphere.center.distanceTo(camera.position);
      if (dist > 65) continue;
      e.root.traverse((m) => {
        if (!m.isMesh || !m.visible) return;
        if (dist > range && m.material !== visor && m.scale.lengthSq() < 0.087)
          return;
        const draw = groupFor(m);
        if (draw.count < draw.instanceMatrix.count)
          draw.setMatrixAt(draw.count++, m.matrixWorld);
      });
    }
    for (const draw of batches.values()) {
      draw.visible = draw.count > 0;
      if (draw.visible) draw.instanceMatrix.needsUpdate = true;
    }
  };
}
