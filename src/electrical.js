import * as T from "three";
import { gradient } from "./particles.js";

function fireTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 96;
  const g = canvas.getContext("2d");
  const flame = g.createLinearGradient(0, 0, 0, 96);
  flame.addColorStop(0, "#ef3f0000");
  flame.addColorStop(0.45, "#ff6500bb");
  flame.addColorStop(0.82, "#ffdc65");
  flame.addColorStop(1, "#ff960000");
  g.fillStyle = flame;
  g.beginPath();
  g.moveTo(30, 95);
  g.bezierCurveTo(1, 85, 11, 50, 6, 36);
  g.quadraticCurveTo(20, 48, 19, 63);
  g.bezierCurveTo(40, 42, 14, 27, 30, 0);
  g.bezierCurveTo(26, 27, 57, 34, 44, 65);
  g.quadraticCurveTo(56, 56, 57, 44);
  g.bezierCurveTo(63, 70, 58, 95, 30, 95);
  g.fill();
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

// The broken fitting stays on its original mount, independently of the loose diffuser.
export function electricalFaults(scene, records, effects) {
  const fixtures = records
    .filter((r) => r.lamp)
    .map((lamp, id) => ({
      lamp,
      phase: id * 12.658,
      wait: 0,
    }));
  const plane = new T.PlaneGeometry();
  function batch(map, capacity) {
    const m = new T.InstancedMesh(
      map ? plane : new T.BoxGeometry(),
      new T.MeshBasicMaterial({
        map,
        transparent: !!map,
        depthWrite: !map,
        toneMapped: false,
        blending: map ? T.AdditiveBlending : T.NormalBlending,
      }),
      capacity,
    );
    m.frustumCulled = false;
    m.count = 0;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(m);
    return m;
  }
  const count = fixtures.length;
  const wires = batch(null, 2 * count),
    fire = batch(fireTexture(), 2 * count),
    glow = batch(gradient(), 2 * count);
  const layers = [wires, fire, glow];
  const dummy = new T.Object3D(),
    p = new T.Vector3(),
    v = new T.Vector3(),
    tint = new T.Color();
  const bounce = new T.PointLight(0xff7931, 0, 3.4, 1.7);
  scene.add(bounce);
  let time = 0;
  function draw(layer, x, y, z, w, h, l, color, power) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, l);
    dummy.updateMatrix();
    layer.setMatrixAt(layer.count, dummy.matrix);
    layer.setColorAt(layer.count++, tint.setHex(color).multiplyScalar(power));
  }
  function tick(cam, dt, settings, blink) {
    time += dt;
    let nearest = 100;
    bounce.intensity = 0;
    for (const layer of layers) layer.count = 0;
    for (const f of fixtures) {
      const { lamp, phase } = f;
      if (!lamp.broken) {
        f.wait = 0;
        continue;
      }
      const { position, scale, parent } = lamp.mesh;
      p.copy(position).add(parent.position);
      const dist = p.distanceToSquared(cam.position);
      if (dist > settings.range ** 2) continue;
      const { x, y, z } = p;
      const t = time + phase;
      const pulse = blink
        ? Math.pow(Math.max(0, Math.sin(7 * t + 0.88 * Math.sin(2.9 * t))), 5)
        : 0.08;
      const heat = 1 + 0.15 * Math.sin(14 * t) + 0.12 * Math.sin(23 * t);
      dummy.quaternion.identity();
      for (const side of [-1, 1]) {
        draw(
          wires,
          x + scale.x * 0.14 * side,
          y - 0.017,
          z + side * 0.32 * scale.z,
          scale.x * 0.22,
          0.028,
          scale.z * (side === 1 ? 0.27 : 0.18),
          0xbdeaff,
          0.06 + pulse * 0.94,
        );
      }
      dummy.quaternion.copy(cam.quaternion);
      draw(
        glow,
        x,
        y - 0.057,
        z + 0.3 * scale.z,
        0.84,
        0.52,
        1,
        0x80dfff,
        pulse * 0.61,
      );
      p.y -= 0.117;
      p.z += 0.18 * scale.z;
      draw(glow, x, p.y, p.z, 0.57, 0.52, 1, 0xff690e, 0.6 * heat);
      dummy.rotateZ(Math.sin(t * 12) * 0.16);
      draw(fire, x, p.y + 0.025, p.z, 0.106, 0.18 * heat, 1, 0xffffff, 1);
      draw(
        fire,
        x + 0.04,
        p.y + 0.022,
        p.z,
        0.07,
        0.125 / heat,
        1,
        0xffce71,
        0.85,
      );
      if (dist < nearest && settings.lighting) {
        nearest = dist;
        bounce.position.copy(p);
        bounce.position.y -= 0.13;
        bounce.color.setHex(0xff792e).lerp(tint.setHex(0xaadfff), pulse);
        bounce.intensity = heat * 0.63 + pulse * 1.4;
      }
      if (dt > 0 && dist < 18 ** 2 && (f.wait -= dt) <= 0) {
        f.wait = 0.18 + Math.random() * 0.3;
        const sparks = settings.lighting ? 4 : 2;
        for (let j = 0; j < sparks; j++) {
          v.set(
            Math.random() * 1.5 - 0.75,
            -Math.random() * 0.88,
            Math.random() * 1.5 - 0.75,
          );
          effects.add(
            p,
            v,
            0.55 + Math.random() * 0.29,
            j % 2 ? 0xffb13c : 0xffefad,
            0.014,
            0.068 + Math.random() * 0.102,
            7.7,
          );
        }
        if (settings.lighting)
          effects.add(
            p,
            v.set(0.06, 0.21, 0.06),
            0.58,
            0x716d6a,
            0.13,
            0,
            0,
            true,
          );
      }
    }
    for (const layer of layers) {
      layer.visible = layer.count > 0;
      if (layer.visible)
        layer.instanceMatrix.needsUpdate =
          layer.instanceColor.needsUpdate = true;
    }
  }
  return { tick, wires, fire, bounce };
}
