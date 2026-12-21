import * as T from "three";

const V = T.Vector3;
const POLE_X = 8.44;
const SPAN = 12;
const POLE_COUNT = 16;

// Matches utilities() in src/district.js byte-for-byte.
const WIRES = [
  { offset: -1, y: 6.17, sag: 0.245, r: 0.015, high: true },
  { offset: 0, y: 6.17, sag: 0.245, r: 0.015, high: true },
  { offset: 1, y: 6.17, sag: 0.245, r: 0.015, high: true },
  { offset: -0.3, y: 2.77, sag: 0.49, r: 0.021, high: false },
  { offset: -0.3, y: 2.98, sag: 0.41, r: 0.021, high: false },
  { offset: -0.3, y: 3.12, sag: 0.42, r: 0.021, high: false },
];

// district.js draws each sagging wire with 6 straight rod segments.
function wirePoint(wire, d, t) {
  const seg = Math.min(5, Math.floor(t * 6));
  const f = t * 6 - seg;
  const t0 = seg / 6;
  const t1 = (seg + 1) / 6;
  const y0 = wire.y - wire.sag * t0 * (1 - t0) * 4;
  const y1 = wire.y - wire.sag * t1 * (1 - t1) * 4;
  return new V(
    POLE_X + wire.offset,
    y0 + (y1 - y0) * f + wire.r,
    -(d + SPAN * t),
  );
}

function makeWingGeometry(side) {
  const g = new T.BufferGeometry();
  const s = side;
  // Swept crow wing rooted at x = 0 (shoulder), extending outward along +X/-X.
  const verts = new Float32Array([
    // Inner wing (shoulder -> wrist)
    0, 0, -0.06,
    s * 0.24, 0.022, -0.055,
    s * 0.22, -0.004, 0.115,
    0, 0, -0.06,
    s * 0.22, -0.004, 0.115,
    0, -0.008, 0.105,
    // Outer primaries (wrist -> tapered tip)
    s * 0.24, 0.022, -0.055,
    s * 0.51, 0.008, 0.03,
    s * 0.42, -0.012, 0.13,
    s * 0.24, 0.022, -0.055,
    s * 0.42, -0.012, 0.13,
    s * 0.22, -0.004, 0.115,
  ]);
  g.setAttribute("position", new T.BufferAttribute(verts, 3));
  g.computeVertexNormals();
  return g;
}

function makeTailGeometry() {
  const g = new T.BufferGeometry();
  const verts = new Float32Array([
    -0.032, 0, 0,
    0.032, 0, 0,
    0.078, -0.01, 0.18,
    -0.032, 0, 0,
    0.078, -0.01, 0.18,
    -0.078, -0.01, 0.18,
  ]);
  g.setAttribute("position", new T.BufferAttribute(verts, 3));
  g.computeVertexNormals();
  return g;
}

// Ray vs vertical finite cylinder in stationRoot local space.
function rayCylinder(origin, dir, cx, cy, cz, radius, halfH, maxDist) {
  const ox = origin.x - cx;
  const oz = origin.z - cz;
  const a = dir.x * dir.x + dir.z * dir.z;
  let best = Infinity;
  if (a > 1e-8) {
    const b = 2 * (ox * dir.x + oz * dir.z);
    const c = ox * ox + oz * oz - radius * radius;
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const s = Math.sqrt(disc);
      for (const t of [(-b - s) / (2 * a), (-b + s) / (2 * a)]) {
        if (t > 0.02 && t <= maxDist && t < best) {
          const y = origin.y + dir.y * t;
          if (y >= cy - halfH && y <= cy + halfH) best = t;
        }
      }
    }
  }
  if (Math.abs(dir.y) > 1e-6) {
    for (const capY of [cy + halfH, cy - halfH]) {
      const t = (capY - origin.y) / dir.y;
      if (t > 0.02 && t <= maxDist && t < best) {
        const px = origin.x + dir.x * t - cx;
        const pz = origin.z + dir.z * t - cz;
        if (px * px + pz * pz <= radius * radius) best = t;
      }
    }
  }
  return best < Infinity ? best : -1;
}

function makeGlowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,215,130,0.85)");
  grad.addColorStop(0.7, "rgba(255,110,25,0.35)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}

function playCaw(sfx, worldPos, rng) {
  const ctx = sfx?.ctx;
  if (!ctx || ctx.state !== "running") return;
  try {
    const now = ctx.currentTime + rng() * 0.08;
    const dur = 0.18 + rng() * 0.12;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    const f0 = 620 + rng() * 210;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.68, now + dur);
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1150 + rng() * 450, now);
    filter.Q.value = 3.2;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(filter).connect(gain);
    let out = gain;
    if (worldPos && ctx.createPanner) {
      const pan = ctx.createPanner();
      pan.panningModel = "equalpower";
      pan.refDistance = 4;
      pan.rolloffFactor = 0.6;
      pan.setPosition(worldPos.x, worldPos.y, worldPos.z);
      gain.connect(pan);
      out = pan;
    }
    out.connect(sfx.out ?? ctx.destination);
    osc.onended = () => {
      out.disconnect();
      gain.disconnect();
      filter.disconnect();
      osc.disconnect();
    };
    osc.start(now);
    osc.stop(now + dur + 0.02);
  } catch {}
}

function playBlastSound(sfx, worldPos) {
  const ctx = sfx?.ctx;
  if (!ctx || ctx.state !== "running") return;
  try {
    const now = ctx.currentTime;
    // Deep transformer thump
    const boom = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boom.type = "triangle";
    boom.frequency.setValueAtTime(125, now);
    boom.frequency.exponentialRampToValueAtTime(28, now + 0.55);
    boomGain.gain.setValueAtTime(0.001, now);
    boomGain.gain.linearRampToValueAtTime(0.9, now + 0.015);
    boomGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    boom.connect(boomGain);

    // High-voltage arc crackle / oil burst noise
    const buf = sfx.noise;
    let src;
    const noiseGain = ctx.createGain();
    if (buf) {
      src = ctx.createBufferSource();
      src.buffer = buf;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(3400, now);
      lp.frequency.exponentialRampToValueAtTime(340, now + 0.85);
      noiseGain.gain.setValueAtTime(0.001, now);
      noiseGain.gain.linearRampToValueAtTime(0.75, now + 0.012);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.92);
      src.connect(lp).connect(noiseGain);
      src.start(now);
      src.stop(now + 0.95);
    }

    let out = sfx.out ?? ctx.destination;
    if (ctx.createPanner && worldPos) {
      const pan = ctx.createPanner();
      pan.panningModel = "equalpower";
      pan.refDistance = 5;
      pan.rolloffFactor = 0.5;
      pan.setPosition(worldPos.x, worldPos.y, worldPos.z);
      pan.connect(out);
      out = pan;
      boom.onended = () => {
        boom.disconnect();
        boomGain.disconnect();
        noiseGain.disconnect();
        pan.disconnect();
      };
    }
    boomGain.connect(out);
    if (src) noiseGain.connect(out);
    boom.start(now);
    boom.stop(now + 0.75);
  } catch {}
}

export function createWireBirds({
  scene,
  stationRoot,
  effects,
  getSfx,
  onNoise,
}) {
  let seed = 41893;
  const rng = () =>
    ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;

  const group = new T.Group();
  stationRoot.add(group);

  // Shared bird materials and low-poly sculpted geometries.
  const bodyMat = new T.MeshStandardMaterial({
    color: 0x0f1217,
    roughness: 0.48,
    metalness: 0.16,
  });
  const wingMat = new T.MeshStandardMaterial({
    color: 0x161b22,
    roughness: 0.44,
    metalness: 0.2,
    side: T.DoubleSide,
  });
  const darkMat = new T.MeshStandardMaterial({
    color: 0x07080a,
    roughness: 0.7,
    metalness: 0.1,
  });
  const bodyGeo = new T.SphereGeometry(1, 8, 6);
  const headGeo = new T.SphereGeometry(0.068, 8, 6);
  const beakGeo = new T.ConeGeometry(0.022, 0.105, 5);
  const legGeo = new T.CylinderGeometry(0.009, 0.007, 0.11, 5);
  const leftWingGeo = makeWingGeometry(-1);
  const rightWingGeo = makeWingGeometry(1);
  const tailGeo = makeTailGeometry();

  function buildBird(scale) {
    const root = new T.Group();
    root.scale.setScalar(scale);

    const rig = new T.Group();
    root.add(rig);

    const body = new T.Mesh(bodyGeo, bodyMat);
    body.scale.set(0.095, 0.108, 0.175);
    body.position.set(0, 0.165, 0);
    body.castShadow = false;
    rig.add(body);

    const headPivot = new T.Group();
    headPivot.position.set(0, 0.228, -0.145);
    const head = new T.Mesh(headGeo, bodyMat);
    headPivot.add(head);

    const beak = new T.Mesh(beakGeo, darkMat);
    beak.rotation.x = -Math.PI / 2;
    beak.position.set(0, -0.008, -0.092);
    headPivot.add(beak);
    rig.add(headPivot);

    const tail = new T.Mesh(tailGeo, wingMat);
    tail.position.set(0, 0.145, 0.13);
    rig.add(tail);

    const leftWing = new T.Group();
    leftWing.position.set(-0.072, 0.205, -0.03);
    leftWing.add(new T.Mesh(leftWingGeo, wingMat));
    rig.add(leftWing);

    const rightWing = new T.Group();
    rightWing.position.set(0.072, 0.205, -0.03);
    rightWing.add(new T.Mesh(rightWingGeo, wingMat));
    rig.add(rightWing);

    const legs = new T.Group();
    for (const s of [-1, 1]) {
      const leg = new T.Mesh(legGeo, darkMat);
      leg.position.set(s * 0.032, 0.055, 0.005);
      legs.add(leg);
    }
    root.add(legs);

    return { root, rig, headPivot, tail, leftWing, rightWing, legs };
  }

  // Build birds perched across visible electric pole wires along the platform.
  const birds = [];
  const used = [];
  function placeBird(wire, d, t) {
    const home = wirePoint(wire, d, t);
    if (used.some((p) => p.distanceToSquared(home) < 0.34)) return;
    used.push(home);
    const scale = 0.96 + rng() * 0.22;
    const mesh = buildBird(scale);
    const perchYaw =
      rng() < 0.72
        ? Math.PI * 0.5 + (rng() - 0.5) * 0.95 // facing platform/tracks
        : -Math.PI * 0.5 + (rng() - 0.5) * 0.9;
    mesh.root.position.copy(home);
    mesh.root.rotation.set(0, perchYaw, 0);
    group.add(mesh.root);

    birds.push({
      ...mesh,
      home,
      perchYaw,
      wireHigh: wire.high,
      state: "perched", // "perched" | "delayed" | "flying" | "returning"
      delay: 0,
      flightTimer: 0,
      flightDuration: 12,
      flapPhase: rng() * Math.PI * 2,
      flapRate: 8.5 + rng() * 2.5,
      idleTimer: 1 + rng() * 3.5,
      headYaw: 0,
      headTarget: 0,
      orbitCenter: new V(),
      orbitRadius: 9 + rng() * 9,
      orbitAlt: 10.5 + rng() * 7.5,
      orbitAngle: rng() * Math.PI * 2,
      orbitDir: rng() < 0.5 ? 1 : -1,
      orbitSpeed: 0.42 + rng() * 0.28,
      vel: new V(),
      pos: home.clone(),
      startPos: new V(),
      returnT: 0,
      returnDur: 2.2,
      curYaw: perchYaw,
      cawPending: false,
    });
  }

  for (let k = 2; k <= 9; k++) {
    const d = k * SPAN - 32;
    // Focus flocks along the platform spans (d = -8..64) plus next span out.
    const count = k <= 7 ? 4 + Math.floor(rng() * 3) : 2 + Math.floor(rng() * 2);
    for (let i = 0; i < count; i++) {
      // Favor high wires slightly so flocks stay visible even when the train docks.
      const wire =
        rng() < 0.62
          ? WIRES[Math.floor(rng() * 3)]
          : WIRES[3 + Math.floor(rng() * 3)];
      const t = 0.08 + rng() * 0.84;
      placeBird(wire, d, t);
    }
  }

  // Exact oil-filled transformer cans from utilities() in src/district.js.
  const sootMat = new T.MeshStandardMaterial({
    color: 0x161412,
    roughness: 0.96,
    metalness: 0.08,
  });
  const sootGeo = new T.CylinderGeometry(0.376, 0.376, 1.19, 14);
  const flashMat = new T.MeshBasicMaterial({
    color: 0xcbeeff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  });
  const fireballMat = new T.MeshBasicMaterial({
    color: 0xff8a22,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  });
  const glowTex = makeGlowTexture();
  const sphereGeo = new T.SphereGeometry(1, 14, 10);

  const transformers = [];
  for (let k = 0; k < POLE_COUNT; k++) {
    const d = k * SPAN - 32;
    for (const s of [-1, 1]) {
      const cx = POLE_X + s * 0.59;
      const cy = 4.41;
      const cz = -d;
      const soot = new T.Mesh(sootGeo, sootMat);
      soot.position.set(cx, cy, cz);
      soot.visible = false;
      group.add(soot);

      transformers.push({
        cx,
        cy,
        cz,
        hp: 68,
        lastShot: -1,
        blasted: false,
        sparkTimer: 0,
        soot,
      });
    }
  }

  const blastLight = new T.PointLight(0xff9b38, 0, 26, 1.6);
  scene.add(blastLight);
  const flashMesh = new T.Mesh(sphereGeo, flashMat);
  flashMesh.visible = false;
  scene.add(flashMesh);
  const fireballMesh = new T.Mesh(sphereGeo, fireballMat);
  fireballMesh.visible = false;
  scene.add(fireballMesh);
  const blastSprite = new T.Sprite(
    new T.SpriteMaterial({
      map: glowTex,
      color: 0xffb84d,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
  );
  blastSprite.visible = false;
  scene.add(blastSprite);

  const activeBlast = { age: 99, dur: 0.72, localPos: new V() };
  const tmp = new V();
  const tmp2 = new V();
  let lastTrainState = "";
  let cawCooldown = 0;

  function scareBird(b, threatZ, delayMax, minDur, maxDur, towardSky) {
    if (b.state === "flying" || b.state === "delayed") {
      // Extend flight time if scared again while airborne.
      b.flightDuration = Math.max(
        b.flightDuration,
        b.flightTimer + minDur * 0.7,
      );
      return;
    }
    b.state = "delayed";
    b.delay = rng() * delayMax;
    b.flightDuration = minDur + rng() * (maxDur - minDur);
    b.cawPending = rng() < 0.28;
    b.orbitCenter.set(
      POLE_X + 3 + (rng() - 0.5) * 8,
      b.orbitAlt,
      b.home.z + (b.home.z < threatZ ? -1 : 1) * (4 + rng() * 10),
    );
    b.orbitAngle = rng() * Math.PI * 2;
    b.vel.set(
      (towardSky ? 2.2 : 1.0) + rng() * 3.8,
      5.2 + rng() * 3.2,
      (rng() - 0.5) * 6.5,
    );
  }

  function scareNear(localZ, radius, delayMax, minDur, maxDur, towardSky) {
    for (const b of birds) {
      if (Math.abs(b.home.z - localZ) <= radius) {
        scareBird(b, localZ, delayMax, minDur, maxDur, towardSky);
      }
    }
  }

  function triggerBlast(tr, hitWorldPos) {
    if (tr.blasted) return;
    tr.blasted = true;
    tr.soot.visible = true;
    tr.sparkTimer = 0.08;

    const worldPos = tmp.set(tr.cx, tr.cy, tr.cz + stationRoot.position.z);
    activeBlast.age = 0;
    activeBlast.localPos.set(tr.cx, tr.cy, tr.cz);
    flashMesh.position.copy(worldPos);
    fireballMesh.position.copy(worldPos);
    blastSprite.position.copy(worldPos);
    blastLight.position.copy(worldPos);
    flashMesh.visible = fireballMesh.visible = blastSprite.visible = true;

    // Sparks, electric blue arcs, and rising oil smoke burst.
    if (effects) {
      for (let i = 0; i < 42; i++) {
        const dir = tmp2.set(
          (rng() - 0.5) * 2,
          rng() * 1.45 - 0.25,
          (rng() - 0.5) * 2,
        ).normalize();
        const speed = 2.8 + rng() * 9.5;
        const arc = i % 3 === 0;
        effects.add(
          worldPos,
          dir.multiplyScalar(speed),
          0.35 + rng() * 0.65,
          arc ? 0x9be4ff : i % 2 ? 0xffc857 : 0xff6e1a,
          arc ? 0.022 : 0.026 + rng() * 0.02,
          arc ? 0.24 : 0.14 + rng() * 0.12,
          arc ? 5.5 : 8.2,
        );
      }
      for (let i = 0; i < 18; i++) {
        effects.add(
          tmp2.set(
            worldPos.x + (rng() - 0.5) * 0.9,
            worldPos.y + rng() * 0.6,
            worldPos.z + (rng() - 0.5) * 0.9,
          ),
          new V((rng() - 0.5) * 1.8, 1.4 + rng() * 2.4, (rng() - 0.5) * 1.8),
          1.2 + rng() * 1.4,
          i < 5 ? 0xff8a2b : 0x262628,
          i < 5 ? 0.52 + rng() * 0.35 : 0.65 + rng() * 0.75,
          0,
          i < 5 ? -0.4 : -0.65,
          true,
        );
      }
    }

    playBlastSound(getSfx?.(), worldPos);
    onNoise?.(hitWorldPos ? hitWorldPos.clone() : worldPos.clone());

    // Startle nearby flocks immediately upon transformer blast.
    scareNear(tr.cz, 48, 0.36, 14, 22, true);
  }

  function checkShot(origin, direction, maxDist, power = 30, shotId = -1) {
    // Convert world-space ray into stationRoot local space.
    const localOrigin = tmp.copy(origin);
    localOrigin.z -= stationRoot.position.z;
    const limit = Math.min(95, maxDist + 0.35);

    let hitTr = null;
    let bestT = Infinity;
    for (const tr of transformers) {
      if (tr.blasted) continue;
      const t = rayCylinder(
        localOrigin,
        direction,
        tr.cx,
        tr.cy + 0.12,
        tr.cz,
        0.42,
        0.74,
        limit,
      );
      if (t > 0 && t < bestT) {
        bestT = t;
        hitTr = tr;
      }
    }
    if (!hitTr) return false;

    const hitWorld = new V(
      origin.x + direction.x * bestT,
      origin.y + direction.y * bestT,
      origin.z + direction.z * bestT,
    );
    // Small pre-blast electrical spark on each hit.
    if (effects) {
      for (let i = 0; i < 8; i++) {
        effects.add(
          hitWorld,
          new V(
            (rng() - 0.5) * 4.5,
            rng() * 2.5,
            (rng() - 0.5) * 4.5,
          ),
          0.18 + rng() * 0.25,
          i % 2 ? 0x99e6ff : 0xffd066,
          0.015,
          0.13,
          6.5,
        );
      }
    }
    getSfx?.()?.impact?.("metal", hitWorld, 0.9);
    if (shotId !== hitTr.lastShot || power >= 20) {
      hitTr.lastShot = shotId;
      hitTr.hp -= power;
    }
    if (hitTr.hp <= 0) triggerBlast(hitTr, hitWorld);
    return true;
  }

  function applyPerchedPose(b, dt, clock) {
    b.legs.visible = true;
    b.rig.position.set(0, 0, 0);
    b.rig.rotation.set(0.32 + Math.sin(clock * 2.4 + b.flapPhase) * 0.025, 0, 0);
    b.leftWing.rotation.set(0.18, 0.08, 1.34);
    b.rightWing.rotation.set(0.18, -0.08, -1.34);
    b.tail.rotation.set(0.24, 0, 0);

    b.idleTimer -= dt;
    if (b.idleTimer <= 0) {
      b.idleTimer = 1.4 + rng() * 3.8;
      b.headTarget = (rng() - 0.5) * 1.15;
    }
    b.headYaw = T.MathUtils.lerp(b.headYaw, b.headTarget, Math.min(1, dt * 6));
    b.headPivot.rotation.set(
      -0.26 + Math.sin(clock * 1.7 + b.flapPhase) * 0.04,
      b.headYaw,
      Math.sin(clock * 1.1 + b.flapPhase) * 0.06,
    );
    b.root.position.copy(b.home);
    b.root.rotation.set(0, b.perchYaw, 0);
  }

  function applyFlightPose(b, flapAngle, banking = 0, pitch = 0) {
    b.legs.visible = false;
    b.rig.position.set(0, -Math.sin(flapAngle) * 0.028, 0);
    b.rig.rotation.set(pitch, 0, banking);
    b.leftWing.rotation.set(0.05, 0.02, flapAngle);
    b.rightWing.rotation.set(0.05, -0.02, -flapAngle);
    b.tail.rotation.set(-0.08, 0, 0);
    b.headPivot.rotation.set(0.04, 0, 0);
  }

  function tick(dt, clock, train, cam) {
    if (dt <= 0) return;
    cawCooldown = Math.max(0, cawCooldown - dt);

    // Trigger 1: train coming to the platform ripples flocks into the air.
    if (train) {
      const incoming =
        train.state === "APPROACHING" || train.state === "DECELERATING";
      if (incoming && lastTrainState !== train.state && train.state === "APPROACHING") {
        // Startle near platform end immediately as the train enters view.
        scareNear(train.z - 22, 34, 0.55, 11, 18, true);
      }
      if (incoming && Math.abs(train.speed) > 1.0) {
        const trainFront = train.z - 10;
        const trainRear = train.z - 46;
        for (const b of birds) {
          if (b.state !== "perched") continue;
          if (b.home.z >= trainRear - 18 && b.home.z <= trainFront + 26) {
            scareBird(b, trainFront, 0.42, 10, 17, true);
          }
        }
      }
      lastTrainState = train.state;
    }

    // Update active transformer blast flash and fireball.
    const stationZ = stationRoot.position.z;
    if (activeBlast.age < activeBlast.dur) {
      activeBlast.age += dt;
      const wx = activeBlast.localPos.x;
      const wy = activeBlast.localPos.y;
      const wz = activeBlast.localPos.z + stationZ;
      flashMesh.position.set(wx, wy, wz);
      fireballMesh.position.set(wx, wy, wz);
      blastSprite.position.set(wx, wy, wz);
      blastLight.position.set(wx, wy, wz);
      const u = Math.min(1, activeBlast.age / activeBlast.dur);
      const flashFade = Math.max(0, 1 - u * 3.8);
      const fireFade = Math.max(0, 1 - u * 1.15);
      flashMat.opacity = flashFade * 0.92;
      flashMesh.scale.setScalar(0.55 + u * 5.2);
      fireballMat.opacity = fireFade * 0.85;
      fireballMesh.scale.setScalar(0.42 + u * 3.4);
      blastSprite.material.opacity = fireFade * 0.95;
      blastSprite.scale.setScalar(1.8 + u * 6.5);
      blastLight.intensity = fireFade * 16 + flashFade * 22;
      blastLight.color.setHex(u < 0.14 ? 0xaee6ff : 0xff8a24);
      if (u >= 1) {
        flashMesh.visible = fireballMesh.visible = blastSprite.visible = false;
        blastLight.intensity = 0;
      }
    }

    // Ongoing sparks & dark oil smoke from blasted transformers.
    for (const tr of transformers) {
      if (!tr.blasted) continue;
      tr.sparkTimer -= dt;
      if (tr.sparkTimer <= 0) {
        tr.sparkTimer = 0.25 + rng() * 0.65;
        const wx = tr.cx;
        const wy = tr.cy + 0.55;
        const wz = tr.cz + stationZ;
        if (cam && (wx - cam.position.x) ** 2 + (wz - cam.position.z) ** 2 > 80 * 80)
          continue;
        if (effects) {
          effects.add(
            tmp2.set(wx + (rng() - 0.5) * 0.35, wy, wz + (rng() - 0.5) * 0.35),
            new V((rng() - 0.5) * 0.7, 0.9 + rng() * 1.1, (rng() - 0.5) * 0.7),
            0.9 + rng() * 0.8,
            0x2a2a2c,
            0.34 + rng() * 0.35,
            0,
            -0.35,
            true,
          );
          if (rng() < 0.55) {
            for (let j = 0; j < 3; j++) {
              effects.add(
                tmp2.set(wx, wy - 0.1, wz),
                new V(
                  (rng() - 0.5) * 2.4,
                  rng() * 1.6 - 0.3,
                  (rng() - 0.5) * 2.4,
                ),
                0.24 + rng() * 0.28,
                j === 0 ? 0x9de6ff : 0xffbd4a,
                0.015,
                0.13,
                7.2,
              );
            }
          }
        }
      }
    }

    // Update every bird.
    for (const b of birds) {
      const distSq = cam
        ? (b.pos.x - cam.position.x) ** 2 +
          (b.pos.z + stationZ - cam.position.z) ** 2
        : 0;
      const maxRange = b.state === "perched" ? 90 : 130;
      b.root.visible = distSq <= maxRange * maxRange;
      if (!b.root.visible && b.state === "perched") continue;

      if (b.state === "perched") {
        applyPerchedPose(b, dt, clock);
        continue;
      }

      if (b.state === "delayed") {
        applyPerchedPose(b, dt, clock);
        b.delay -= dt;
        if (b.delay <= 0) {
          b.state = "flying";
          b.flightTimer = 0;
          b.pos.copy(b.home);
          if (b.cawPending && cawCooldown <= 0) {
            cawCooldown = 0.22 + rng() * 0.35;
            tmp2.set(b.home.x, b.home.y, b.home.z + stationZ);
            playCaw(getSfx?.(), tmp2, rng);
          }
        }
        continue;
      }

      if (b.state === "flying") {
        b.flightTimer += dt;
        b.flapPhase += dt * (b.flightTimer < 2.1 ? b.flapRate * 1.25 : b.flapRate);

        if (b.flightTimer < 1.9) {
          // Climb away cleanly above canopy & train before entering sky circle.
          b.pos.addScaledVector(b.vel, dt);
          b.vel.x += (b.orbitCenter.x - b.pos.x) * 0.35 * dt;
          b.vel.z += (b.orbitCenter.z - b.pos.z) * 0.35 * dt;
          b.vel.y = T.MathUtils.lerp(b.vel.y, 1.4, Math.min(1, dt * 1.4));
        } else {
          // Smooth circling flight high above the station and street.
          b.orbitAngle += b.orbitDir * b.orbitSpeed * dt;
          const tx = b.orbitCenter.x + Math.cos(b.orbitAngle) * b.orbitRadius;
          const tz =
            b.orbitCenter.z + Math.sin(b.orbitAngle) * (b.orbitRadius * 0.85);
          const ty = b.orbitAlt + Math.sin(b.orbitAngle * 2 + b.flapPhase * 0.04) * 1.4;
          const dx = tx - b.pos.x;
          const dy = ty - b.pos.y;
          const dz = tz - b.pos.z;
          b.vel.x = T.MathUtils.lerp(b.vel.x, dx * 1.6, Math.min(1, dt * 2.8));
          b.vel.y = T.MathUtils.lerp(b.vel.y, dy * 1.4, Math.min(1, dt * 2.8));
          b.vel.z = T.MathUtils.lerp(b.vel.z, dz * 1.6, Math.min(1, dt * 2.8));
          b.pos.addScaledVector(b.vel, dt);
        }

        const speed = b.vel.length();
        const desiredYaw =
          speed > 0.2 ? Math.atan2(-b.vel.x, -b.vel.z) : b.curYaw;
        const deltaYaw = Math.atan2(
          Math.sin(desiredYaw - b.curYaw),
          Math.cos(desiredYaw - b.curYaw),
        );
        b.curYaw += deltaYaw * Math.min(1, dt * 6);
        const bank = T.MathUtils.clamp(-deltaYaw * 1.15, -0.58, 0.58);
        const pitch = T.MathUtils.clamp(b.vel.y * 0.075, -0.28, 0.42);
        // Mix active flapping with short glides once aloft.
        const gliding = b.flightTimer > 2.4 && Math.sin(b.flightTimer * 1.3 + b.flapRate) > 0.65;
        const flap = gliding ? 0.06 : Math.sin(b.flapPhase) * 0.72 + 0.08;

        b.root.position.copy(b.pos);
        b.root.rotation.set(0, b.curYaw, 0);
        applyFlightPose(b, flap, bank, pitch);

        // Once the flight timer ends and train isn't actively rushing past, return.
        const trainBusy =
          train &&
          (train.state === "APPROACHING" || train.state === "DECELERATING") &&
          Math.abs(train.speed) > 1.0;
        if (b.flightTimer >= b.flightDuration && !trainBusy) {
          b.state = "returning";
          b.startPos.copy(b.pos);
          b.returnT = 0;
          b.returnDur = 2.1 + rng() * 1.2;
        }
        continue;
      }

      if (b.state === "returning") {
        b.returnT += dt / b.returnDur;
        const u = Math.min(1, b.returnT);
        const smooth = u * u * (3 - 2 * u);
        // Approach arc gently drops onto the exact wire perch.
        const arcY = Math.sin(u * Math.PI) * 1.8;
        const nx = T.MathUtils.lerp(b.startPos.x, b.home.x, smooth);
        const ny = T.MathUtils.lerp(b.startPos.y, b.home.y, smooth) + arcY;
        const nz = T.MathUtils.lerp(b.startPos.z, b.home.z, smooth);
        const dx = nx - b.pos.x;
        const dz = nz - b.pos.z;
        b.pos.set(nx, ny, nz);

        if (u > 0.72) {
          const dyaw = Math.atan2(
            Math.sin(b.perchYaw - b.curYaw),
            Math.cos(b.perchYaw - b.curYaw),
          );
          b.curYaw += dyaw * Math.min(1, dt * 8);
        } else if (dx * dx + dz * dz > 1e-5) {
          const desired = Math.atan2(-dx, -dz);
          const dyaw = Math.atan2(
            Math.sin(desired - b.curYaw),
            Math.cos(desired - b.curYaw),
          );
          b.curYaw += dyaw * Math.min(1, dt * 6);
        }

        b.flapPhase += dt * (b.flapRate * (u > 0.68 ? 1.25 : 1.0));
        const flap = Math.sin(b.flapPhase) * 0.68 + 0.1;
        const flare = u > 0.68 ? (u - 0.68) * 1.1 : -0.14;
        b.root.position.copy(b.pos);
        b.root.rotation.set(0, b.curYaw, 0);
        applyFlightPose(b, flap, 0, flare);
        b.legs.visible = u > 0.76;

        if (u >= 1) {
          b.state = "perched";
          b.pos.copy(b.home);
          b.curYaw = b.perchYaw;
          b.idleTimer = 0.8 + rng() * 2.5;
          applyPerchedPose(b, dt, clock);
        }
      }
    }
  }

  function reset() {
    lastTrainState = "";
    activeBlast.age = 99;
    flashMesh.visible = fireballMesh.visible = blastSprite.visible = false;
    blastLight.intensity = 0;
    for (const tr of transformers) {
      tr.hp = 68;
      tr.lastShot = -1;
      tr.blasted = false;
      tr.soot.visible = false;
    }
    for (const b of birds) {
      b.state = "perched";
      b.pos.copy(b.home);
      b.curYaw = b.perchYaw;
      b.root.position.copy(b.home);
      b.root.rotation.set(0, b.perchYaw, 0);
      b.root.visible = true;
      applyPerchedPose(b, 0.016, 0);
    }
  }

  return { tick, checkShot, reset, birds, transformers };
}
