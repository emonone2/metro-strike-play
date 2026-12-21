import * as T from "three";
const V = T.Vector3,
  random = Math.random;
export function gradient() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d"),
    f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, "white");
  f.addColorStop(0.22, "#fff9");
  f.addColorStop(1, "#fff0");
  g.fillStyle = f;
  g.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}
const tint = {
  metal: 0xffb642,
  train: 0xffdc7a,
  glass: 0xbafaff,
  plastic: 0xa6d8cf,
  concrete: 0xd2c5b0,
  ceramic: 0xfffdea,
  wall: 0xd4cebb,
  tile: 0xc5b397,
  rubber: 0x243033,
  wood: 0xcb9155,
};
export class Particles {
  constructor(scene, limits) {
    this.limits = limits;
    this.pool = Array.from({ length: 1500 }, () => ({
      p: new V(),
      v: new V(),
      life: 0,
    }));
    this.color = new T.Color();
    this.end = new V();
    this.dummy = new T.Object3D();
    this.cursor = 0;
    const map = gradient();
    const layer = (geometry, material, capacity = this.pool.length) => {
      const m = new T.InstancedMesh(geometry, material, capacity);
      m.frustumCulled = false;
      m.count = 0;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      scene.add(m);
      return m;
    };
    // Visual travel ends at the resolved hit. The capped flight pool is
    // independent of the impact particles so bursts cannot erase a tracer.
    this.flights = Array.from({ length: 24 }, () => ({
      start: new V(),
      dir: new V(),
      age: 0,
      duration: 0,
    }));
    this.nextFlight = 0;
    const point = new T.LatheGeometry(
      [
        [0, 0],
        [0.83, 0],
        [1, 0.08],
        [1, 0.54],
        [0.84, 0.73],
        [0.46, 0.91],
        [0, 1],
      ].map(([x, y]) => new T.Vector2(x, y)),
      12,
    ).rotateX(Math.PI / 2);
    this.tips = layer(
      point,
      new T.MeshStandardMaterial({
        metalness: 0.62,
        roughness: 0.25,
        emissive: 0xaf5c1f,
        emissiveIntensity: 0.58,
      }),
      24,
    );
    this.trails = layer(
      new T.ConeGeometry(1, 1, 8).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        blending: T.AdditiveBlending,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        toneMapped: false,
      }),
      24,
    );
    this.chips = layer(new T.BoxGeometry(), new T.MeshBasicMaterial());
    this.clouds = layer(
      new T.PlaneGeometry(),
      new T.MeshBasicMaterial({
        map,
        transparent: true,
        depthWrite: false,
        opacity: 0.44,
      }),
    );
    this.light = new T.PointLight(0xffb453, 0, 4.4, 1.8);
    scene.add(this.light);
    this.glow = new T.Sprite(
      new T.SpriteMaterial({
        map,
        blending: T.AdditiveBlending,
        color: 0xffc56c,
        depthWrite: false,
      }),
    );
    this.light.add(this.glow);
    this.glow.visible = false;
    this.time = 0;
  }
  add(p, v, t, color, width, length, gravity = 7, fog = false) {
    this.cursor = (this.cursor + 1) % this.limits.particles;
    const a = this.pool[this.cursor];
    a.p.copy(p);
    a.v.copy(v);
    Object.assign(a, { life: t, total: t, color, width, length, gravity, fog });
  }
  impact(p, n, kind, intensity = 1) {
    const hot = ["metal", "train"].includes(kind),
      count = (hot ? 11 : kind === "glass" ? 14 : 7) * intensity;
    for (let i = 0; i < count; i++) {
      const v = new V()
        .randomDirection()
        .addScaledVector(n, 1.2)
        .multiplyScalar(0.55 + random() * (hot ? 4 : 1.95));
      this.add(
        p,
        v,
        0.18 + random() * 0.34,
        tint[kind],
        hot ? 0.006 : 0.009 + random() * 0.019,
        hot ? 0.095 : kind === "wood" ? 0.085 : 0.026,
      );
    }
    if (!hot && kind !== "glass")
      for (let i = 0; i < 4; i++)
        this.add(
          p,
          new V().randomDirection().add(n).multiplyScalar(0.44),
          0.38 + random() * 0.36,
          tint[kind],
          0.19,
          0.19,
          -0.1,
          true,
        );
  }
  fire(p, dir, i) {
    this.time = 0.04;
    this.light.position.copy(p);
    this.light.intensity = this.limits.lighting ? [2.9, 1.8, 5.2, 2.25][i] : 0;
    this.glow.visible = true;
    this.glow.scale.setScalar([0.39, 0.32, 0.54, 0.29][i]);
    for (let j = 0; j < 7; j++) {
      this.add(
        p,
        new V()
          .randomDirection()
          .multiplyScalar(0.62)
          .addScaledVector(dir, 1.8),
        0.08 + random() * 0.11,
        0xffcc68,
        0.004,
        0.024,
        3,
      );
      this.add(
        p,
        new V(
          random() * 0.35 - 0.15,
          0.19 + random() * 0.46,
          random() * 0.28 - 0.14,
        ).addScaledVector(dir, 0.35 + random()),
        0.24 + random() * 0.36,
        0x939caa,
        0.13,
        0.13,
        -0.26,
        true,
      );
    }
  }
  tracer(a, b, round) {
    const length = a.distanceTo(b);
    if (length < 0.75) return;
    const f = this.flights[this.nextFlight++ % this.flights.length];
    f.start.copy(a);
    f.dir.subVectors(b, a).normalize();
    f.age = 0;
    f.distance = length;
    f.duration = T.MathUtils.clamp(length / 245, 0.064, 0.116);
    f.tint = round?.trail ?? 0xffc885;
    f.size = round?.width ?? 0.011;
  }
  advanceRounds(dt) {
    const m = this.dummy;
    this.tips.count = this.trails.count = 0;
    for (const f of this.flights) {
      if (f.age >= f.duration) continue;
      const u = f.age / f.duration;
      const reach = f.distance * (0.08 + 0.92 * u);
      const tail = Math.min(reach - 0.062, f.size * 225);
      m.position.copy(f.start).addScaledVector(f.dir, reach - 0.062);
      m.lookAt(this.end.copy(m.position).add(f.dir));
      m.scale.set(f.size, f.size, 0.062);
      m.updateMatrix();
      this.tips.setMatrixAt(this.tips.count, m.matrix);
      this.tips.setColorAt(this.tips.count++, this.color.set(f.tint));
      if (tail > 0) {
        m.position.addScaledVector(f.dir, -tail / 2);
        m.scale.set(f.size * 0.74, f.size * 0.74, tail);
        m.updateMatrix();
        this.trails.setMatrixAt(this.trails.count, m.matrix);
        this.trails.setColorAt(this.trails.count++, this.color);
      }
      f.age += dt;
    }
  }
  clear() {
    for (const a of this.pool) a.life = 0;
    for (const f of this.flights) f.duration = 0;
    this.tips.count = this.trails.count = 0;
    this.time = 0;
    this.light.intensity = 0;
    this.glow.visible = false;
    this.chips.count = this.clouds.count = 0;
  }
  tick(dt, cam) {
    this.advanceRounds(dt);
    this.time -= dt;
    if (this.time <= 0) {
      this.glow.visible = false;
      this.light.intensity = 0;
    }
    const m = this.dummy;
    this.chips.count = this.clouds.count = 0;
    for (let i = 0; i < this.limits.particles; i++) {
      const a = this.pool[i];
      if (a.life <= 0) continue;
      const layer = a.fog ? this.clouds : this.chips;
      m.position.copy(a.p);
      const u = a.life / a.total;
      if (a.fog) {
        m.quaternion.copy(cam.quaternion);
        m.scale.setScalar(
          a.width * Math.sin(Math.PI * (0.94 * u + 0.015)) * 1.7,
        );
      } else {
        m.lookAt(this.end.copy(a.p).add(a.v));
        m.scale.set(a.width * u, a.width * u, a.length * u);
      }
      m.updateMatrix();
      layer.setMatrixAt(layer.count, m.matrix);
      layer.setColorAt(layer.count++, this.color.set(a.color));
      a.life -= dt;
      a.v.y -= a.gravity * dt;
      a.p.addScaledVector(a.v, dt);
      if (a.p.y < 0.01) {
        a.p.y = 0.01;
        a.v.y *= -0.3;
        a.v.multiplyScalar(0.53);
      }
    }
    for (const layer of [this.chips, this.clouds, this.trails, this.tips]) {
      layer.visible = layer.count > 0;
      if (layer.visible) {
        layer.instanceMatrix.needsUpdate = true;
        layer.instanceColor.needsUpdate = true;
      }
    }
  }
}
