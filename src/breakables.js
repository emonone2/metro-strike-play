import { cells, shardMaterial } from "./fracture.js";
import * as T from "three";

const V = T.Vector3;

// Keep the front and back lettering upright and black out the narrow extrusion.
function boardGeometry() {
  const geo = new T.BoxGeometry();
  const { normal } = geo.attributes,
    colors = [];
  for (let i = 0; i < normal.count; i++) {
    const face = normal.getZ(i);
    const shade = face ? 1 : 0.004;
    colors.push(shade, shade, shade);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  return geo;
}
const boardBox = boardGeometry();
const unpowered = new WeakMap();
function brokenPanel(material) {
  // Detached sections no longer receive power from the sign's light box.
  if (!unpowered.has(material))
    unpowered.set(
      material,
      new T.MeshStandardMaterial({
        map: material.map,
        vertexColors: true,
        roughness: 0.56,
        metalness: 0.16,
      }),
    );
  return unpowered.get(material);
}
export function signPanel(
  scene,
  records,
  material,
  x,
  y,
  d,
  w,
  h,
  angle = 0,
  depth = 0.048,
) {
  material.vertexColors = true;
  const mesh = new T.Mesh(boardBox, material);
  mesh.scale.set(w, h, depth);
  mesh.position.set(x, y, -d);
  mesh.rotation.y = angle;
  mesh.castShadow = true;
  const part = { mesh, kind: "metal", board: true, physics: true };
  mesh.userData.part = part;
  records.push(part);
  scene.add(mesh);
  return mesh;
}
// Build a small set of physical sections only when cracks go all the way
// through. Work in the local coordinates of the station or moving carriage.
const opening = new T.MeshBasicMaterial({
  color: 0x101923,
  side: T.DoubleSide,
});
const glassAxis = new T.Quaternion().setFromAxisAngle(
  new V(0, 1, 0),
  -Math.PI / 2,
);
function sections(record, point, physics) {
  const { mesh, board, window } = record;
  const frame = record.frame ?? mesh.parent;
  const rotation = mesh.quaternion.clone();
  if (!board) rotation.multiply(glassAxis);
  const { x, y: h, z } = mesh.scale,
    w = board ? x : z,
    depth = board ? z : x;
  const local = point
    .clone()
    .sub(frame.position)
    .sub(mesh.position)
    .applyQuaternion(rotation.clone().invert());
  const count = board
    ? w * h > 0.8
      ? 10
      : 6
    : Math.max(6, Math.min(14, physics.limits.shards));
  const polygons = cells(
    w,
    h,
    T.MathUtils.clamp(local.x, -0.48 * w, 0.48 * w),
    T.MathUtils.clamp(local.y, -0.48 * h, 0.48 * h),
    count,
  );
  record.collider?.setEnabled(false);
  record.sections = polygons.map((poly) => {
    const mid = new T.Vector2();
    for (const [u, v] of poly) {
      mid.x += u;
      mid.y += v;
    }
    mid.divideScalar(poly.length);
    const vertices = [];
    const shape = poly.map(([u, v]) => {
      const pt = new T.Vector2((u - mid.x) * 0.989, (v - mid.y) * 0.989);
      for (const side of [-1, 1]) vertices.push(pt.x, pt.y, depth * 0.5 * side);
      return pt;
    });
    const geo = new T.ExtrudeGeometry(new T.Shape(shape), {
      bevelEnabled: false,
      depth,
    });
    geo.translate(0, 0, -depth * 0.5);
    const { position, normal, uv } = geo.attributes;
    const colors = [];
    for (let i = 0; i < position.count; i++) {
      const nz = normal.getZ(i);
      const u = (mid.x + position.getX(i)) / w;
      uv.setXY(
        i,
        0.5 + (nz < 0 ? -u : u),
        0.5 + (mid.y + position.getY(i)) / h,
      );
      const value = Math.abs(nz) > 0.98 ? 1 : 0.056;
      colors.push(value, value, value);
    }
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    const section = new T.Mesh(geo, window ? shardMaterial : mesh.material);
    section.position
      .set(mid.x, mid.y, 0)
      .applyQuaternion(rotation)
      .add(mesh.position);
    section.quaternion.copy(rotation);
    section.castShadow = !!board;
    section.receiveShadow = true;
    section.updateMatrix();
    // TargetIndex intersects each fixed frame in local space.
    const proxy = new T.Mesh(geo, section.material);
    proxy.matrixWorld.copy(section.matrix);
    proxy.userData.part = record;
    proxy.frame = frame;
    const collider =
      record.collider &&
      physics.fixedHull(
        section.position,
        rotation,
        vertices,
        record.kind,
        record.aboard,
      );
    if (!window) frame.add(section);
    return { section, vertices, proxy, collider };
  });
  // Facade glass stays in the shared city shader. Mask only the cells that
  // have fallen so undamaged areas keep their original lit rooms.
  if (!window) mesh.visible = false;
  record.batchSize = Math.ceil(record.sections.length / 4);
}
export function clearSections(record, physics) {
  for (const piece of record.sections ?? []) {
    piece.section.removeFromParent();
    piece.section.geometry.dispose();
    if (piece.collider) physics.removeFixed(piece.collider);
  }
  for (const cut of record.cuts ?? []) {
    cut.removeFromParent();
    cut.geometry.dispose();
  }
  record.sections = null;
  record.cuts = null;
}
export function releaseSections(record, hit, direction, physics) {
  const { point, object } = hit;
  const first = !record.sections;
  if (first) sections(record, point, physics);
  // The initial Voronoi seed is the impact itself. On subsequent hits the
  // ray test already identifies the exact surviving polygon, even on a rim.
  const struck = first ? record.sections[0].proxy : object;
  const frame = record.frame ?? record.mesh.parent;
  const local = point.clone().sub(frame.position);
  const score = (piece) =>
    piece.proxy === struck
      ? -1
      : piece.section.position.distanceToSquared(local);
  record.sections.sort((a, b) => score(a) - score(b));
  const removed = record.sections.splice(0, record.batchSize);
  for (const { section, vertices, collider } of removed) {
    if (collider) physics.removeFixed(collider);
    section.removeFromParent();
    if (record.window && record.sections.length) {
      const cut = new T.Mesh(section.geometry.clone(), opening);
      cut.quaternion.copy(section.quaternion);
      cut.position
        .copy(section.position)
        .addScaledVector(
          new V(0, 0, 1).applyQuaternion(section.quaternion),
          0.006,
        );
      frame.add(cut);
      (record.cuts ??= []).push(cut);
    }
    section.position.add(frame.position);
    section.material = record.board
      ? brokenPanel(record.mesh.material)
      : shardMaterial;
    const velocity = section.position
      .clone()
      .sub(point)
      .normalize()
      .multiplyScalar(0.64)
      .addScaledVector(direction, 1.57);
    // Clear the lip of the surviving panel before applying spin. Otherwise
    // elongated cells can wedge themselves back into their original opening.
    const outward = new V(0, 0, 1).applyQuaternion(section.quaternion);
    if (!record.window && outward.dot(direction) < 0) outward.negate();
    const thickness = record.board ? record.mesh.scale.z : record.mesh.scale.x;
    section.position.addScaledVector(outward, thickness + 0.014);
    velocity.addScaledVector(
      outward,
      1.72 + Math.random() - velocity.dot(outward),
    );
    physics.fragment(section, vertices, velocity, record.kind);
  }
  if (record.sections.length) return false;
  clearSections(record, physics);
  if (record.window) {
    record.state.setX(record.slot, 1);
    record.state.needsUpdate = true;
  }
  return true;
}

// Bounds measured on the 340 px tiles in facades.js. The surrounding brick,
// window trims and balconies remain independent of the glass.
function aperture(tile) {
  if (tile < 6) return [228, 82, 158];
  if (tile < 12) return [252, 62, 273];
  if (tile < 18) return tile % 2 === 0 ? [112, 89, 143] : null;
  if (tile < 24) return [331, 7, 285];
  return null;
}
export function glazing(root, targets, records) {
  const panes = [];
  function place(x, y, d, w, h, tile, angle) {
    const opening = aperture(tile);
    if (!opening) return;
    const [width, top, height] = opening;
    const mesh = new T.Object3D();
    mesh.position.set(
      x + Math.sin(angle) * 0.019,
      y + (0.5 - (top + height / 2) / 340) * h,
      -d + Math.cos(angle) * 0.019,
    );
    mesh.scale.set(0.024, (height * h) / 340, (width * w) / 340);
    mesh.rotation.y = angle + Math.PI / 2;
    mesh.updateMatrix();
    const part = {
      mesh,
      kind: "glass",
      window: true,
      frame: root,
      slot: panes.length,
    };
    panes.push(part);
    records.push(part);
  }
  function finish() {
    const geo = new T.BoxGeometry();
    const state = new T.InstancedBufferAttribute(
      new Float32Array(panes.length),
      1,
    );
    geo.setAttribute("damageState", state);
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: {
        ...T.UniformsUtils.clone(T.UniformsLib.fog),
        darkness: { value: 0 },
      },
      vertexShader: `
        #include <fog_pars_vertex>
        attribute float damageState;
        varying vec2 st;
        varying float broken;
        varying float room;
        void main(){
          st=uv;broken=damageState;
          room=fract(sin(float(gl_InstanceID)*34.277)*6832.42);
          vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        #include <fog_pars_fragment>
        varying vec2 st;
        varying float broken;
        varying float room;
        uniform float darkness;
        void main(){
          vec2 p=st-.5;
          float edge=.5-max(abs(p.x),abs(p.y));
          if(broken>.5){
            float angle=atan(p.y,p.x);
            float crack=edge-.025-.032*sin(17.*angle)-.026*sin(33.*angle)-.014*cos(57.*angle);
            vec3 hole=mix(vec3(.024,.034,.041),vec3(.003,.005,.009),smoothstep(.0,.17,edge));
            gl_FragColor=vec4(crack<.0?vec3(.22,.32,.37):hole,.96);
          } else {
            vec3 sky=mix(vec3(.075,.121,.155),vec3(.46,.62,.69),st.y);
            float lit=step(.53,room)*darkness;
            vec3 bulbs=mix(vec3(.93,.5,.16),vec3(.43,.73,.95),step(.87,room));
            float frames=smoothstep(.011,.024,abs(fract(st.x*3.+.5)-.5))*smoothstep(.016,.031,abs(st.y-.73));
            float curtain=step(st.x,.08+.37*fract(room*12.))*(.43+.14*cos(82.*st.x));
            float wash=(.27+.71*st.y)*(1.-curtain)+.16*fract(room*7.);
            float lamp=1.-smoothstep(.0,.38,length((st-vec2(.64,.81))*vec2(1.,1.6)));
            vec3 interior=bulbs*(wash+.68*lamp)*frames*smoothstep(.0,.065,edge);
            gl_FragColor=vec4(mix(sky*(1.-darkness*.95),interior,lit),.145+.49*lit);
          }
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    const surface = new T.InstancedMesh(geo, mat, panes.length);
    surface.userData.panes = panes;
    surface.frame = root;
    root.add(surface);
    targets.push(surface);
    for (const p of panes) {
      surface.setMatrixAt(p.slot, p.mesh.matrix);
      p.state = state;
    }
    return mat;
  }
  return { place, finish };
}
