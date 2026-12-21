import { releaseSections, clearSections } from "./breakables.js";
import { TargetIndex } from "./targets.js";
import * as T from "three";
import { crack, removeCrack } from "./fracture.js";
const V = T.Vector3;
const palette = {
  glass: "#d9ffff",
  metal: "#a3acb1",
  train: "#abbcc3",
  wood: "#bc855a",
  ceramic: "#eee7dc",
  tile: "#afa996",
  wall: "#c0b59c",
  concrete: "#a89986",
  plastic: "#869690",
  rubber: "#303030",
};
function scarTexture(kind) {
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const g = c.getContext("2d");
  const hard = ["train", "metal", "rubber"].includes(kind);
  for (const [r, color] of [
    [36, "#22190e50"],
    [28, palette[kind]],
    [19, "#322d29"],
    [15, "#060709"],
  ]) {
    g.beginPath();
    for (let i = 0; i < 23; i++) {
      const a = (i * Math.PI * 2) / 23,
        dist = r * (1 - Math.random() * (hard ? 0.15 : 0.5));
      g.lineTo(48 + Math.cos(a) * dist, 48 + Math.sin(a) * dist);
    }
    g.closePath();
    g.fillStyle = color;
    g.fill();
  }
  if (!hard) {
    g.strokeStyle = "#28211bbe";
    g.lineWidth = 2;
    for (let a = 0; a < 6; a++) {
      g.beginPath();
      g.moveTo(48, 48);
      g.lineTo(48 + 30 * Math.cos(a + 0.18), 48 + 30 * Math.sin(a + 0.18));
      g.lineTo(48 + 45 * Math.cos(a), 48 + 45 * Math.sin(a));
      g.stroke();
    }
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}
const chipShape = new T.DodecahedronGeometry(0.5),
  diffuser = new T.MeshStandardMaterial({
    color: 0xdaebee,
    metalness: 0.27,
    roughness: 0.39,
  });
const square = new T.PlaneGeometry(),
  up = new V(0, 0, 1);
export class Damage {
  constructor(scene, physics, fx, records, targets, notify) {
    Object.assign(this, { scene, physics, fx, records, targets, notify });
    this.index = new TargetIndex(targets);
    this.caster = new T.Raycaster(undefined, undefined, 0.015, 95);
    this.marks = [];
    this.chipPaint = {};
    this.patches = new Map();
    this.materials = {};
    this.shot = 0;
    for (const r of records) {
      r.hits = 0;
      r.broken = false;
      if (!r.physics) continue;
      r.bounds = r.bounds ?? new T.Box3().setFromObject(r.mesh);
      r.collider = physics.fixed(r.bounds, r.kind, undefined, r.aboard);
      if (r.obstacle) r.initial = r.obstacle.clone();
    }
  }
  trace(origin, direction) {
    this.caster.set(origin, direction);
    const hit = this.index.intersect(this.caster);
    if (!hit) return null;
    const { object, point, face, distance } = hit;
    const m = object.matrixWorld;
    const normal = face.normal
      .clone()
      .applyMatrix3(new T.Matrix3().getNormalMatrix(m))
      .normalize();
    if (normal.dot(direction) > 0) normal.negate();
    const part = object.userData.part;
    return {
      point,
      normal,
      distance,
      part,
      object,
      kind: part?.kind ?? object.userData.kind ?? "metal",
    };
  }
  mark(hit, power) {
    const { point, normal, kind, part, object } = hit;
    if (!this.materials[kind]) this.materials[kind] = scarTexture(kind);
    const m =
      this.marks.length >= 190
        ? this.marks.shift()
        : new T.Mesh(square, this.materials[kind]);
    m.removeFromParent();
    m.material = this.materials[kind];
    m.userData.host = part;
    m.position.copy(point).addScaledVector(normal, 0.0009);
    m.scale.setScalar(
      (0.066 + Math.min(60, power) * 0.001) * (kind === "wood" ? 1.48 : 1),
    );
    m.quaternion.setFromUnitVectors(up, normal);
    m.rotateZ(Math.random() * 6);
    m.renderOrder = 4;
    m.visible = true;
    if (object.parent?.userData.door) {
      object.parent.worldToLocal(m.position);
      object.parent.add(m);
    } else {
      const frame = object.frame ?? this.scene;
      m.position.sub(frame.position);
      frame.add(m);
    }
    this.marks.push(m);
  }
  // Keep structural supports and the running surface in place, but allow
  // local damage to their finish. Counters follow the moving frame.
  surface(hit) {
    const { object, point, kind } = hit;
    if (!object.frame) return;
    const moving = object.parent?.userData.door;
    const parent = moving ? object.parent : object.frame;
    const p = point.clone().sub(parent.getWorldPosition(new V()));
    const key = [
      object.id,
      ...p.toArray().map((n) => Math.round(n * 1.25)),
    ].join("/");
    if (!this.patches.has(key)) {
      if (this.patches.size >= 90) {
        const oldest = this.patches.keys().next().value;
        removeCrack(this.patches.get(oldest));
        this.patches.delete(oldest);
      }
      this.patches.set(key, { kind, mesh: object, structural: true, hits: 0 });
    }
    return this.patches.get(key);
  }
  chips(hit, part, n) {
    const material = part.lamp
      ? diffuser
      : (this.chipPaint[part.kind] ??= new T.MeshStandardMaterial({
          color: palette[part.kind] ?? 0x888888,
          roughness: 0.67,
        }));
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(chipShape, material);
      const scale = part.lamp ? 0.076 : part.product ? 0.018 : 0.045;
      m.scale.set(
        scale * (0.41 + Math.random()),
        scale * 0.43,
        scale * (1 + Math.random() * 1.46),
      );
      m.position
        .copy(hit.point)
        .addScaledVector(hit.normal, scale * (0.9 + Math.random()));
      const v = new V()
        .randomDirection()
        .multiplyScalar(1.5)
        .addScaledVector(hit.normal, 1.27);
      this.physics.release(m, part.lamp ? "glass" : part.kind, m.scale, v, {
        mass: 0.033,
        life: 9,
        bounce: 0.28,
      });
    }
  }
  hit(hit, direction, power, sound) {
    const { point, normal, kind } = hit;
    const part = hit.part ?? this.surface(hit);
    // One trigger pull may produce eight pellets. Each object advances once.
    if (part?.broken || part?.lastShot === this.shot) return;
    this.fx.impact(point, normal, kind, Math.min(1.36, power / 35));
    sound?.impact(kind, point);
    if (!part) {
      this.mark(hit, power);
      return;
    }
    part.lastShot = this.shot;
    part.hits = (part.hits ?? 0) + 1;
    const early = part.board || part.window;
    part.threshold = part.lamp ? 2 : early ? 4 : 5;
    const stage = part.hits - part.threshold;
    if (stage < 2 && !part.lamp && kind !== "glass") this.mark(hit, power);
    if (stage < 0) return;
    if (stage < 2) crack(part, hit);
    if (stage === 0) return;
    if (part.lamp) {
      if (part.hits < (part.wide ? 4 : 3)) return;
      this.chips(hit, part, 6);
      this.fx.impact(point, normal, "metal", 1.3);
    } else if (stage < 2) return;
    else if (part.structural) {
      this.chips(hit, part, 3);
      this.mark(hit, Math.min(60, power * 2));
      return;
    } else if (part.board || kind === "glass") {
      removeCrack(part);
      this.hideMarks(part);
      const done = releaseSections(part, hit, direction, this.physics);
      this.notify(point);
      sound?.break(kind, point, done ? 1.4 : 0.8);
      if (!done) return;
    } else {
      this.chips(hit, part, part.product ? 1 : 2);
      if (stage < 4) return;
    }
    this.detach(part, point, direction);
    if (!(part.board || kind === "glass")) {
      sound?.break(part.lamp ? "glass" : kind, point, 1);
      this.notify(point);
    }
  }
  hideMarks(part) {
    for (const m of this.marks) if (m.userData.host === part) m.visible = false;
  }
  detach(part, point, direction) {
    if (part.broken) return;
    part.broken = true;
    part.mesh.visible = false;
    part.collider?.setEnabled(false);
    if (part.obstacle) part.obstacle.makeEmpty();
    part.show?.(false);
    this.hideMarks(part);
    removeCrack(part);
    if (part.board || part.kind === "glass") return;
    const obj = new T.Mesh(
      part.mesh.geometry,
      part.lamp ? diffuser : part.mesh.material,
    );
    const mesh = part.mesh;
    mesh.getWorldPosition(obj.position);
    if (!mesh.parent) obj.position.add(part.frame.position);
    obj.quaternion.copy(mesh.quaternion);
    obj.scale.copy(mesh.scale);
    const v = new V()
      .randomDirection()
      .multiplyScalar(0.65)
      .addScaledVector(direction, 1.45);
    if (part.product) {
      v.x = Math.abs(v.x) + 0.67;
      v.y += 0.43;
    }
    if (part.lamp) {
      // The dark diffuser and its two ends rotate and hit the floor separately.
      for (let i = -1; i <= 1; i++) {
        const piece = obj.clone();
        piece.scale.z *= 0.32;
        piece.position.z += (i * mesh.scale.z) / 3;
        piece.position.y -= 0.046;
        this.physics.release(
          piece,
          "plastic",
          piece.scale,
          new V(i * 0.48, -0.48, i * 0.83),
          { mass: 0.2, bounce: 0.3 },
        );
      }
      return;
    }
    this.physics.release(obj, part.kind, part.size ?? obj.scale, v, {
      round: part.round,
      hinge: part.hinge,
      mass: part.product ? 0.24 : 0.56,
    });
    for (const item of part.items ?? []) this.detach(item, point, direction);
  }
  reset() {
    for (const m of this.marks) m.removeFromParent();
    this.marks.length = 0;
    for (const patch of this.patches.values()) removeCrack(patch);
    this.patches.clear();
    for (const part of this.records) {
      if (part.window && !part.hits) continue;
      if (part.sections) clearSections(part, this.physics);
      if (part.broken) part.show?.(true);
      if (part.window) {
        part.state.setX(part.slot, 0);
        part.state.needsUpdate = true;
      }
      removeCrack(part);
      part.hits = 0;
      part.lastShot = -1;
      part.broken = false;
      part.mesh.visible = true;
      if (part.initial) part.obstacle.copy(part.initial);
      part.collider?.setEnabled(true);
    }
    this.physics.clear();
    this.fx.clear();
  }
}
