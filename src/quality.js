import { deck } from "./layout.js";
import { atmosphere, runningGear } from "./atmosphere.js";
import * as T from "three";
const presets = {
  Low: [16, 12, 20, 120, 512, 12, 6, 12, 70],
  Medium: [38, 26, 54, 340, 1024, 21, 10, 18, 85],
  High: [72, 48, 96, 720, 2048, 32, 17, 26, 100],
  Ultra: [136, 80, 180, 1500, 4096, 56, 25, 40, 120],
};
// Linear light levels are independent of the resolution and debris presets.
const daylight = {
  Day: {
    darkness: 0,
    sun: 0xffdbab,
    power: 5.8,
    direction: [31, 24, -43],
    sky: 0xe1eeff,
    ground: 0xbb9983,
    bounce: 1.18,
    haze: 0xf1d7c2,
    density: 0.02,
    reflection: 0.54,
  },
  Dusk: {
    darkness: 0.5,
    sun: 0xff8544,
    power: 4.05,
    direction: [36, 7, -43],
    sky: 0xc8c1fb,
    ground: 0xce816e,
    bounce: 0.74,
    haze: 0xd98068,
    density: 0.021,
    reflection: 0.245,
  },
  Night: {
    darkness: 1,
    sun: 0x8fbaff,
    power: 1.18,
    direction: [29, 26, -43],
    sky: 0x829de1,
    ground: 0x767191,
    bounce: 0.48,
    haze: 0x152640,
    density: 0.026,
    reflection: 0.095,
  },
};
export function quality(renderer, sun, mobile, resize, onChange) {
  const $ = (id) => document.getElementById(id),
    limits = {};
  const names = [
    "debris",
    "casings",
    "bodies",
    "particles",
    "shadowSize",
    "persistence",
    "shards",
    "range",
    "res",
  ];
  function apply() {
    const preset = $("quality").value;
    names.forEach((name, i) => {
      const field = $(name);
      limits[name] = field
        ? T.MathUtils.clamp(+field.value, +field.min || 1, +field.max || 4096)
        : presets[preset][i];
    });
    limits.timeOfDay = $("timeOfDay").value;
    limits.darkness = daylight[limits.timeOfDay].darkness;
    limits.lighting = preset !== "Low";
    const size = Math.min(
      renderer.capabilities.maxTextureSize,
      limits.shadowSize,
    );
    if (sun.shadow.mapSize.width !== size) {
      sun.shadow.mapSize.set(size, size);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    resize();
    onChange();
    try {
      localStorage.setItem(
        "metroQuality",
        JSON.stringify({ preset, limits, shadows: $("shadow").checked }),
      );
    } catch {}
  }
  function choose(preset, saved) {
    $("quality").value = preset;
    names.forEach((name, i) => {
      if ($(name)) $(name).value = saved?.limits?.[name] ?? presets[preset][i];
    });
    $("shadow").checked = saved?.shadows ?? preset !== "Low";
    apply();
  }
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem("metroQuality"));
  } catch {}
  if (Object.hasOwn(daylight, saved?.limits?.timeOfDay))
    $("timeOfDay").value = saved.limits.timeOfDay;
  $("quality").onchange = () => choose($("quality").value);
  for (const name of [...names, "shadow", "timeOfDay"])
    if ($(name)) $(name).onchange = apply;
  choose(
    Object.hasOwn(presets, saved?.preset)
      ? saved.preset
      : mobile
        ? "Low"
        : "High",
    saved,
  );
  return limits;
}
export function lighting(scene, renderer, station, train, sun, records) {
  const hemisphere = scene.children.find((child) => child.isHemisphereLight);
  const lamps = records.filter((r) => r.lamp);
  const rows = [lamps.filter((l) => !l.aboard), lamps.filter((l) => l.aboard)];
  function output(row, x, z) {
    let on = 0,
      total = 0;
    for (const light of row) {
      const p = light.mesh.position;
      const dist = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (dist > 24) continue;
      const weight = 1 / (0.5 + dist);
      total += weight;
      if (!light.broken) on += weight;
    }
    return total ? on / total : 0;
  }
  const weather = atmosphere(scene, station, train, lamps),
    roll = runningGear(train);
  let shadowTime = 0,
    lastZ = 0;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  // Sky and roof strips form a compact reflection probe for painted metal and glass.
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d"),
    sky = g.createLinearGradient(0, 0, 0, 128);
  for (const [offset, color] of [
    [0, "#7dacc3"],
    [0.41, "#fff4de"],
    [0.52, "#abaeab"],
    [0.6, "#414949"],
    [1, "#594b38"],
  ])
    sky.addColorStop(offset, color);
  g.fillStyle = sky;
  g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 12; i++) {
    g.fillStyle = "#354448";
    g.fillRect(i * 23, 10, 5, 54);
    g.fillStyle = "#fff";
    g.fillRect(i * 23 + 8, 24, 12, 8);
  }
  const map = new T.CanvasTexture(c);
  map.mapping = T.EquirectangularReflectionMapping;
  map.colorSpace = T.SRGBColorSpace;
  scene.environmentIntensity = 0.42;
  const interior = new T.PointLight(0xfff4de, 0, 7, 1.8);
  scene.add(interior);
  // Soft occlusion under fixed furniture is baked into a shared contact texture.
  const tex = document.createElement("canvas");
  tex.width = tex.height = 64;
  const ctx = tex.getContext("2d"),
    fill = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fill.addColorStop(0, "#120d09c2");
  fill.addColorStop(0.57, "#170f0855");
  fill.addColorStop(1, "#0000");
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, 64, 64);
  const shadow = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(tex),
    transparent: true,
    depthWrite: false,
  });
  const plane = new T.PlaneGeometry(1, 1);
  const patches = new Map([
    [station, []],
    [train, []],
  ]);
  const spot = new T.Object3D();
  spot.rotation.x = -Math.PI / 2;
  function patch(x, z, w, h, y = 0.003) {
    spot.position.set(x, y, z);
    spot.scale.set(w, h, 1);
    spot.updateMatrix();
    patches.get(x > 1.7 ? train : station).push(spot.matrix.clone());
  }
  for (let d = deck.firstColumn; d <= deck.lastColumn; d += 6) {
    patch(-3.9, -d, 2, 2);
    patch(-3.9, -d, 1.08, 1.08);
    if (d % 12 === 0) {
      patch(-4.51, -d - 2, 2, 5.1);
      for (const s of [-1, 1]) patch(-4.51, -d - 2 + s * 0.982, 1.4, 0.51);
    } else {
      patch(-4.97, -d - 2.76, 2.6, 5.8);
      patch(-4.93, -d - 0.77, 1.65, 1.65);
    }
  }
  for (let d = deck.near + 1; d < deck.far; d += 2) patch(1.48, -d, 0.89, 4.75);
  for (let s of [2, 5])
    for (let z = 11; z <= 45; z += 2) patch(s, -z, 1.86, 3.7);
  for (let d = 12; d < 46; d += 4) patch(3.5, -d, 5.1, 9, -0.517);
  for (const [frame, matrices] of patches) {
    const mesh = new T.InstancedMesh(plane, shadow, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    frame.add(mesh);
  }
  const kiosk = new T.PointLight(0xb7eeff, 0, 4, 1.9);
  scene.add(kiosk);
  // Move the active pool of overhead fixtures in six-metre steps. Fade out
  // the outer fixtures before reusing them, even when travelling in the coach.
  const overhead = Array.from({ length: 4 }, () => {
    const light = new T.PointLight(0xfff2ce, 0, 8.4, 1.85);
    station.add(light);
    return light;
  });
  const dir = new T.Vector3();
  let previous;

  return (camera, dt, limits) => {
    const style = daylight[limits.timeOfDay];
    const { darkness } = style;
    // Keep fine shadows near the player and avoid moving the map on every step.
    const focus = Math.round(camera.position.z / 6) * 6;
    if (previous !== style || focus !== sun.target.position.z) {
      sun.target.position.z = focus;
      previous = style;
      hemisphere.color.setHex(style.sky);
      hemisphere.groundColor.setHex(style.ground);
      hemisphere.intensity = style.bounce;
      scene.environmentIntensity = style.reflection;
      scene.fog.color.setHex(style.haze);
      scene.fog.density = style.density;
      sun.color.setHex(style.sun);
      sun.intensity = style.power;
      sun.position.fromArray(style.direction).add(sun.target.position);
      renderer.shadowMap.needsUpdate = true;
    }
    const z = train.position.z - station.position.z;
    const moving = z !== lastZ;
    if (moving) roll(z);
    lastZ = z;
    shadowTime += dt;
    if (renderer.shadowMap.enabled && shadowTime >= (moving ? 0.05 : 0.087)) {
      renderer.shadowMap.needsUpdate = true;
      shadowTime = 0;
    }
    weather(camera, dt, limits, style.direction);
    scene.environment = limits.lighting ? map : null;
    const p = camera.position,
      inside = p.x > 1.65 && p.z < -10 && p.z > -46;
    const local = p.z - station.position.z;
    const stand = 4 - Math.round((4 - local) / 12) * 12 - 0.7;
    kiosk.position.set(-3.89, 1.52, stand + station.position.z);
    kiosk.intensity =
      limits.lighting && !inside && stand >= -deck.far && stand <= -deck.near
        ? (1.9 + darkness * 2.1) * Math.max(0, 1 - Math.abs(local - stand) / 5)
        : 0;
    const origin = Math.floor((local - 1.5) / 6);
    for (const [i, light] of overhead.entries()) {
      const cell = origin + i - 1,
        center = cell * 6 + 1.5;
      const warm = cell % 2 === 0;
      light.color.setHex(warm ? 0xffe3bc : 0xbce7ff);
      light.position.set(warm ? -1.92 : -5.35, 3.39, center);
      const active = center >= -deck.far && center <= -deck.near;
      const fade = 1 - T.MathUtils.smoothstep(Math.abs(center - local), 6, 12);
      light.intensity = active
        ? (3.1 + darkness * 11.4) *
          fade *
          output(rows[0], light.position.x, center)
        : 0;
    }
    camera.getWorldDirection(dir);
    const coachZ = T.MathUtils.clamp(
      p.z + dir.z * 1.7,
      train.position.z - 45,
      train.position.z - 11,
    );
    interior.position.set(3.5, 2.24, coachZ);
    interior.intensity = T.MathUtils.damp(
      interior.intensity,
      (inside ? 4.6 + 3.2 * darkness : darkness * 6.5) *
        output(rows[1], 3.5, coachZ - train.position.z),
      7,
      dt,
    );
    renderer.toneMappingExposure = T.MathUtils.damp(
      renderer.toneMappingExposure,
      inside ? 1.18 : 1.04,
      3,
      dt,
    );
  };
}
