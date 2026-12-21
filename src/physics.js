import * as T from "three";
import R from "@dimforge/rapier3d-compat";

const V = T.Vector3,
  random = Math.random;
const fixedLayer = 0x00010006,
  chipLayer = 0x00020001,
  propLayer = 0x00040005;
const brass = new T.MeshStandardMaterial({
  color: 0xffce69,
  metalness: 0.72,
  roughness: 0.23,
});
const hull = new T.MeshStandardMaterial({ color: 0xab2b1e, roughness: 0.49 });
const dimensions = [
  [0.025, 0.008],
  [0.016, 0.007],
  [0.034, 0.013],
  [0.018, 0.008],
];
// Hollow cases with a recessed mouth, extractor groove and primer.
function casingProfile(r, h, points) {
  return new T.LatheGeometry(
    points.map(([x, y]) => new T.Vector2(x * r, y * h)),
    18,
  );
}
const casingShapes = dimensions.map(([h, r], i) => {
  const neck = i === 0 ? 0.71 : 0.95;
  const side =
    i === 2
      ? Array.from({ length: 24 }, (_, n) => [
          n % 2 ? 1 : 0.97,
          -0.55 + n * 0.064,
        ])
      : [
          [1, 0.49],
          [neck, 0.67],
        ];
  return casingProfile(r, h, [
    [1, -0.68],
    ...side,
    [neck, 0.961],
    [neck - 0.02, 1],
    [neck - 0.13, 1],
    [neck - 0.14, 0.97],
    [neck - 0.14, 0.36],
    [0, 0.36],
  ]);
});
const bases = dimensions.map(([h, r], i) =>
  casingProfile(r, h, [
    [0, -0.99],
    [0.39, -0.99],
    [0.42, -1],
    [1, -1],
    [1.08, -0.97],
    [1.08, -0.91],
    [0.87, -0.89],
    [0.87, -0.82],
    [1, -0.77],
    [1, i === 2 ? -0.53 : -0.66],
  ]),
);
const primer = new T.MeshStandardMaterial({
  color: 0x9e8c72,
  roughness: 0.31,
  metalness: 0.62,
});
const cap = new T.CylinderGeometry(1, 1, 1, 16);
function shellModel(type) {
  const [h, r] = dimensions[type];
  const mesh = new T.Mesh(casingShapes[type], type === 2 ? hull : brass);
  const base = new T.Mesh(bases[type], brass);
  const pin = new T.Mesh(cap, primer);
  pin.position.y = -h;
  pin.scale.set(r * 0.38, h * 0.04, r * 0.38);
  mesh.add(base, pin);
  mesh.receiveShadow = base.receiveShadow = true;
  return mesh;
}
export class Physics {
  static async create(...args) {
    await R.init();
    return new Physics(...args);
  }
  constructor(scene, limits, onContact) {
    this.scene = scene;
    this.limits = limits;
    this.contact = onContact;
    this.world = new R.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = 1 / 90;
    this.queue = new R.EventQueue(true);
    this.anchor = this.world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased(),
    );
    this.coach = null;
    this.offsets = [0, 0];
    this.dynamic = [];
    this.pools = dimensions.map(() => []);
    this.byHandle = new Map();
    this.surfaces = new Map();
    this.time = 0;
    this.acc = 0;
  }
  fixed(bounds, kind, rotation, aboard = false) {
    if (aboard && !this.coach)
      this.coach = this.world.createRigidBody(
        R.RigidBodyDesc.kinematicPositionBased(),
      );
    const size = bounds.getSize(new V()).multiplyScalar(0.5),
      p = bounds.getCenter(new V());
    if (Math.min(size.x, size.y, size.z) <= 0) return;
    const desc = R.ColliderDesc.cuboid(size.x, size.y, size.z)
      .setTranslation(p.x, p.y, p.z)
      .setCollisionGroups(fixedLayer)
      .setFriction(kind === "rubber" ? 0.95 : 0.64)
      .setRestitution(kind === "rubber" ? 0.65 : 0.22);
    if (rotation) desc.setRotation(rotation);
    const c = this.world.createCollider(
      desc,
      aboard ? this.coach : this.anchor,
    );
    this.surfaces.set(c.handle, kind);
    return c;
  }
  fixedHull(center, rotation, vertices, kind, aboard) {
    const shape = R.ColliderDesc.convexHull(new Float32Array(vertices));
    if (!shape) return;
    shape
      .setTranslation(center.x, center.y, center.z)
      .setRotation(rotation)
      .setCollisionGroups(fixedLayer);
    const collider = this.world.createCollider(
      shape,
      aboard ? this.coach : this.anchor,
    );
    this.surfaces.set(collider.handle, kind);
    return collider;
  }
  removeFixed(collider) {
    this.surfaces.delete(collider.handle);
    this.world.removeCollider(collider, true);
  }
  retire(item) {
    const { body, mesh, kind } = item;
    this.byHandle.delete(item.collider.handle);
    this.dynamic.splice(this.dynamic.indexOf(item), 1);
    this.scene.remove(mesh);
    if (kind === "shell") {
      body.setEnabled(false);
      this.pools[item.weapon].push(item);
    } else {
      this.world.removeRigidBody(body);
      if (item.dispose) mesh.geometry.dispose();
    }
  }
  trim(incoming) {
    for (const shell of [true, false]) {
      const limit = shell ? this.limits.casings : this.limits.debris;
      const selected = this.dynamic.filter(
        (a) => (a.kind === "shell") === shell,
      );
      const count =
        selected.length -
        limit +
        Number(incoming !== undefined && shell === (incoming === "shell"));
      for (let i = 0; i < count; i++) this.retire(selected[i]);
    }
    while (
      this.dynamic.length + Number(incoming !== undefined) >
      this.limits.bodies
    )
      this.retire(this.dynamic[0]);
  }
  spawn(
    kind,
    mesh,
    shape,
    velocity,
    spin,
    {
      weapon,
      life = 18,
      mass = 0.08,
      bounce = 0.36,
      dispose = false,
      hinge,
    } = {},
  ) {
    const shell = kind === "shell";
    if (!shell) this.trim(kind);
    const old = shell ? this.pools[weapon].pop() : null;
    const body =
      old?.body ??
      this.world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setCanSleep(true)
          .setCcdEnabled(true)
          .setLinearDamping(shell ? 0.14 : 0.26)
          .setAngularDamping(shell ? 0.68 : 1.2),
      );
    if (old) body.setEnabled(true);
    if (shell) {
      body.setLinearDamping(0.14);
      body.setAngularDamping(0.68);
    }
    body.setTranslation(mesh.position, true);
    body.setRotation(mesh.quaternion, true);
    const collider =
      old?.collider ??
      this.world.createCollider(
        shape
          .setMass(mass)
          .setFriction(0.55)
          .setRestitution(bounce)
          .setRestitutionCombineRule(R.CoefficientCombineRule.Max)
          .setCollisionGroups(shell || kind === "glass" ? chipLayer : propLayer)
          .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS),
        body,
      );
    // A pooled body may not regain its collider mass until the next
    // Rapier step. Launch with the specified velocity even on that frame.
    body.setLinvel(velocity, true);
    body.setAngvel(spin, true);
    if (hinge) {
      const joint = R.JointData.revolute(
        mesh.position.clone().add(hinge),
        hinge,
        { x: 0, y: 0, z: 1 },
      );
      this.world
        .createImpulseJoint(joint, this.anchor, body, true)
        .setLimits(-1.35, 0);
    }
    const item = {
      mesh,
      kind,
      weapon,
      body,
      collider,
      dispose,
      expires: this.time + life,
      nextSound: 0,
      contacts: 0,
      slowAfter: this.time + 1.65,
    };
    this.scene.add(mesh);
    this.dynamic.push(item);
    this.byHandle.set(collider.handle, item);
    return item;
  }
  eject(weapon, origin, rotation) {
    // Evict before choosing a mesh so the pooled body and mesh stay paired.
    this.trim("shell");
    const mesh = this.pools[weapon].at(-1)?.mesh ?? shellModel(weapon);
    const [h, r] = dimensions[weapon];
    mesh.position.copy(origin);
    mesh.quaternion.copy(rotation);
    mesh.rotateX(Math.PI / 2);
    const speed = [1.68, 1.94, 1.16, 1.38][weapon];
    const v = new V(
      speed * 0.66 + random() * 0.36,
      1.05 + random() * 0.85,
      -0.37 + random() * 0.26,
    ).applyQuaternion(rotation);
    return this.spawn(
      "shell",
      mesh,
      R.ColliderDesc.cylinder(h, r),
      v,
      new V(8 + random() * 28, 11, random() * 23 - 12),
      { weapon, mass: 0.008, bounce: 0.61, life: this.limits.persistence },
    );
  }
  release(mesh, kind, size, v, options = {}) {
    const shape = options.round
      ? R.ColliderDesc.cylinder(size.y / 2, size.x / 2)
      : R.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2);
    return this.spawn(
      kind,
      mesh,
      shape,
      v,
      new V(random() * 7 - 3, random() * 5, random() * 5 - 2.5),
      options,
    );
  }
  fragment(mesh, vertices, velocity, kind) {
    const shape = R.ColliderDesc.convexHull(new Float32Array(vertices));
    if (!shape) {
      mesh.geometry.dispose();
      return;
    }
    this.spawn(
      kind,
      mesh,
      shape,
      velocity,
      new V(random() * 10 - 5, random() * 7, random() * 9 - 4),
      kind === "glass"
        ? { dispose: true, mass: 0.035, life: 15, bounce: 0.29 }
        : { dispose: true, mass: 0.49, life: 25, bounce: 0.19 },
    );
  }
  align(station, train) {
    this.offsets[0] = station;
    this.offsets[1] = train;
  }
  // Advance both collision frames in fixed substeps. The player's riding frame
  // stays inertial, so shells, glass and actors in that coach need no correction.
  advanceFrames(steps) {
    for (let i = 0; i < 2; i++) {
      const base = i ? this.coach : this.anchor;
      if (!base) continue;
      const z = base.translation().z;
      const delta = (this.offsets[i] - z) / steps;
      if (Math.abs(delta) < 1e-6) continue;
      const next = { x: 0, y: 0, z: z + delta };
      if (!this.dynamic.length) base.setTranslation(next, false);
      base.setNextKinematicTranslation(next);
      for (const item of this.dynamic) {
        const p = item.body.translation();
        if (item.body.isSleeping() && (p.x > 1.7 && p.x < 5.4) === !!i) {
          p.z += delta;
          item.body.setTranslation(p, false);
          item.mesh.position.z = p.z;
        }
      }
    }
  }
  tick(dt) {
    this.acc += Math.min(0.08, dt);
    let sounds = 0;
    while (this.acc >= this.world.timestep) {
      this.time += this.world.timestep;
      this.acc -= this.world.timestep;
      this.advanceFrames(Math.floor(this.acc / this.world.timestep) + 1);
      if (!this.dynamic.length) continue;
      this.world.step(this.queue);
      this.queue.drainCollisionEvents((a, b, start) => {
        if (!start) return;
        const item = this.byHandle.get(a) ?? this.byHandle.get(b);
        if (!item) return;
        item.contacts++;
        const speed = new V().copy(item.body.linvel()).length();
        if (item.nextSound > this.time || sounds >= 6 || speed < 0.055) return;
        item.nextSound = this.time + 0.052;
        sounds++;
        this.contact(
          item.kind,
          (item.surface =
            this.surfaces.get(a) ?? this.surfaces.get(b) ?? "metal"),
          item.body.translation(),
          Math.min(1, speed * 0.48 + 0.08),
          item.weapon,
          item.contacts === 1 ? "strike" : "bounce",
        );
      });
    }
    for (let i = this.dynamic.length - 1; i >= 0; i--) {
      const item = this.dynamic[i],
        b = item.body;
      if (item.expires <= this.time || b.translation().y < -15) {
        this.retire(item);
        continue;
      }
      if (!b.isSleeping()) {
        if (
          item.kind === "shell" &&
          item.contacts &&
          this.time > item.slowAfter &&
          Math.abs(b.linvel().y) < 0.2
        ) {
          b.setLinearDamping(8);
          b.setAngularDamping(15);
          item.slowAfter = Infinity;
          this.contact(
            "shell",
            item.surface ?? "tile",
            b.translation(),
            0.17,
            item.weapon,
            "settle",
          );
        }
        item.mesh.position.copy(b.translation());
        item.mesh.quaternion.copy(b.rotation());
      }
    }
  }
  clear() {
    for (const item of [...this.dynamic]) this.retire(item);
    this.acc = 0;
    this.align(0, 0);
    this.advanceFrames(1);
  }
}
