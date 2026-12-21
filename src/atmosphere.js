import { bays } from "./rollingStock.js";
import { deck } from "./layout.js";
import * as T from "three";
import { gradient } from "./particles.js";

// Group lit strips, soft halos and reflected pools by frame and geometry.
export function atmosphere(scene, station, train, lamps) {
  const halo = gradient();
  const glow = new T.MeshBasicMaterial({
    map: halo,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    toneMapped: false,
  });
  const core = new T.MeshBasicMaterial({ toneMapped: false });
  const plane = new T.PlaneGeometry(),
    strip = new T.BoxGeometry();
  const dummy = new T.Object3D();
  function batch(parent, geometry, material, list) {
    const instances = new T.InstancedMesh(geometry, material, list.length);
    for (const [
      i,
      [x, y, d, w, h, l, color, rx = 0, ry = 0, rz = 0],
    ] of list.entries()) {
      dummy.position.set(x, y, -d);
      dummy.scale.set(w, h, l);
      dummy.rotation.set(rx, ry, rz);
      dummy.updateMatrix();
      instances.setMatrixAt(i, dummy.matrix);
      instances.setColorAt(i, new T.Color(color));
    }
    parent.add(instances);
    return instances;
  }
  const flat = -Math.PI / 2,
    side = Math.PI / 2;
  const signs = [],
    lights = [],
    coachLights = [],
    coachGlows = [];
  for (let d = deck.firstColumn; d <= deck.lastColumn; d += 3) {
    if (d % 6 !== 0) continue;

    if (d % 12 !== 0) {
      for (const k of [2, 3.53]) {
        lights.push([-4.48, 1.795, d + k, 0.028, 0.022, 1.32, 0xadffff]);
        signs.push(
          [-4.46, 1.76, d + k, 2.85, 1.67, 1, 0x27525f, 0, side],
          [-4.12, 0.012, d + k, 1.8, 2.6, 1, 0x193441, flat],
        );
      }
      lights.push([-4.46, 0.113, d + 3.53, 0.018, 0.018, 1.12, 0xf795ae]);
    }
  }
  for (let d = deck.near + 1; d < deck.far; d += 2) {
    if (bays.includes(d)) continue;
    lights.push([1.451, 0.111, d, 0.013, 0.026, 1.77, 0x80e4f4]);
    signs.push([1.338, 0.013, d, 0.51, 2.61, 1, 0x245965, flat]);
  }
  for (let d = 10; d < 46; d += 12) {
    for (const x of [2.38, 4.62]) {
      coachLights.push([x, 0.16, d + 6, 0.018, 0.018, 11.55, 0x97c8ff]);
      coachGlows.push([x, 0.019, d + 6, 1.45, 14, 1, 0x184566, flat]);
    }
    coachGlows.push([3.5, -0.494, d + 6, 4.9, 18, 1, 0x050505, flat]);
  }
  for (const x of [2.3, 4.7])
    coachGlows.push([x, 0.78, 9.29, 1.11, 0.84, 1, 0xffcb8e]);
  for (const frame of [station, train]) {
    const list = lamps.filter((l) => l.mesh.parent === frame);
    const group = batch(
      frame,
      plane,
      glow,
      list.map((l) => {
        const { position: p, scale: s } = l.mesh;
        return [
          p.x,
          p.y - 0.041,
          -p.z,
          s.x * 3.9,
          s.z * 1.61,
          1,
          0x526982,
          flat,
        ];
      }),
    );
    // Remove the soft reflection under the same fitting when its tube falls.
    const pools = batch(
      frame,
      plane,
      glow,
      list.map(({ mesh, aboard }) => {
        const { x, z } = mesh.position;
        const warm = x === -1.92 || x === 0.57;
        return [
          x,
          0.009,
          -z,
          aboard ? 1.8 : 3.7,
          aboard ? 3.4 : 6.5,
          1,
          aboard ? 0x17212a : warm ? 0x392911 : 0x1c2939,
          flat,
        ];
      }),
    );
    const hidden = new T.Matrix4().makeScale(0, 0, 0);
    list.forEach((lamp, i) => {
      const original = new T.Matrix4(),
        reflection = new T.Matrix4();
      group.getMatrixAt(i, original);
      pools.getMatrixAt(i, reflection);
      lamp.show = (on) => {
        group.setMatrixAt(i, on ? original : hidden);
        pools.setMatrixAt(i, on ? reflection : hidden);
        group.instanceMatrix.needsUpdate =
          pools.instanceMatrix.needsUpdate = true;
      };
    });
  }
  batch(station, strip, core, lights);
  batch(train, strip, core, coachLights);
  batch(station, plane, glow, signs);
  batch(train, plane, glow, coachGlows);
  // Cheap shafts under the roof edge. Sunlight stays on the track side.
  const sunlight = glow.clone();
  const shafts = batch(
    station,
    plane,
    sunlight,
    Array.from({ length: deck.length / 6 }, (_, i) => [
      0.11,
      1.88,
      6 * i + deck.firstColumn + 1,
      2.8,
      8.2,
      1,
      0x1d150c,
      0.77,
      0.54,
      -0.94,
    ]),
  );
  const motes = new Float32Array(1080);
  for (let i = 0; i < motes.length; i += 3) {
    motes[i] = Math.random() * (deck.width - 0.6) + deck.left + 0.3;
    motes[i + 1] = Math.random() * 3.32;
    motes[i + 2] = Math.random() * deck.length - deck.far;
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(motes, 3));
  const dust = new T.Points(
    geometry,
    new T.PointsMaterial({
      map: halo,
      color: 0xffe6ae,
      size: 0.035,
      opacity: 0.6,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  station.add(dust);
  // Sky radiance is evaluated once per background pixel. Keep buildings
  // and wires in front of the sun even when the player rides out of station.
  const dome = new T.Mesh(
    new T.SphereGeometry(118, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: {
        darkness: { value: 0 },
        lightDir: { value: new T.Vector3() },
      },
      depthWrite: false,
      vertexShader:
        "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 v;
      uniform vec3 lightDir;
      uniform float darkness;
      void main(){
        vec3 dir=normalize(v);
        float sun=max(dot(dir,lightDir),0.);
        float height=max(dir.y,0.);
        vec3 sky;
        if(darkness<.25){
          sky=mix(vec3(1.11,.87,.72),vec3(.21,.42,.69),smoothstep(.0,.71,height));
          sky+=vec3(1.,.68,.3)*(.81*pow(sun,26.)+3.*pow(sun,390.)+11.*pow(sun,2700.));
        }else if(darkness<.75){
          sky=mix(vec3(1.45,.445,.134),vec3(.315,.144,.32),smoothstep(.0,.31,height));
          sky=mix(sky,vec3(.031,.062,.174),smoothstep(.19,.76,height));
          sky+=vec3(1.,.36,.09)*(.82*pow(sun,14.)+1.88*pow(sun,280.)+15.*smoothstep(.99974,.99982,sun));
        }else{
          sky=mix(vec3(.031,.063,.122),vec3(.003,.007,.025),smoothstep(.0,.54,height));
          vec2 stars=vec2(atan(dir.x,dir.z),asin(dir.y))*123.;
          float hash=fract(sin(dot(floor(stars),vec2(43.71,19.85)))*4324.24);
          sky+=step(.978,hash)*(.5+hash)*smoothstep(.03,.39,height)*(1.-smoothstep(.0,.163,length(fract(stars)-.5)));
          sky+=vec3(.56,.81,1.)*(.071*pow(sun,21.)+.16*pow(sun,430.)+2.3*smoothstep(.99982,.99987,sun));
        }
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  dome.renderOrder = -1;
  scene.add(dome);
  let t = 0;
  return (camera, dt, limits, direction) => {
    const darkness = limits.darkness;
    dome.material.uniforms.lightDir.value.fromArray(direction).normalize();
    dome.material.uniforms.darkness.value = darkness;
    sunlight.color.setHex(darkness === 0.5 ? 0xff9861 : 0xffeedf);
    glow.opacity = 0.39 + 0.46 * darkness;
    dust.material.opacity = 0.54 - darkness * 0.31;
    t += dt;
    dust.visible = limits.lighting;
    shafts.visible = limits.lighting && darkness < 1;
    dust.position.set(
      0.23 * Math.sin(t * 0.61),
      0.15 * Math.cos(t * 0.43),
      1.38 * Math.sin(0.34 * t),
    );
    shafts.position.z = Math.sin(0.13 * t) * 0.27;
    dome.position.copy(camera.position);
  };
}

// The bogies share geometry and turn by actual distance, including reverse travel.
export function runningGear(train) {
  const mat = new T.MeshStandardMaterial({
    metalness: 0.74,
    roughness: 0.38,
    color: 0x44494b,
  });
  const wheels = new T.InstancedMesh(
    new T.CylinderGeometry(0.225, 0.225, 0.125, 18).rotateZ(Math.PI / 2),
    mat,
    24,
  );
  const hubs = new T.InstancedMesh(
    new T.BoxGeometry(0.15, 0.25, 0.05),
    mat,
    24,
  );
  const pivot = new T.Object3D();
  train.add(wheels, hubs);
  function roll(z) {
    let n = 0;
    pivot.rotation.x = z / 0.225;
    for (const x of [2.75, 4.25])
      for (const d of [11.7, 20.3, 23.7, 32.3, 35.7, 44.3])
        for (const side of [-1, 1]) {
          pivot.position.set(x, -0.174, -d + side * 0.57);
          pivot.updateMatrix();
          wheels.setMatrixAt(n, pivot.matrix);
          hubs.setMatrixAt(n++, pivot.matrix);
        }
    wheels.instanceMatrix.needsUpdate = hubs.instanceMatrix.needsUpdate = true;
  }
  roll(0);
  return roll;
}
