import { Vector3 } from "three";

export const MAX_HP = 200;
const el = (id) => document.getElementById(id);
const labels = new Map(),
  point = new Vector3(),
  dir = new Vector3();
let alertTime = 0,
  hurtTime = 0,
  clock = 0;
const tint = (f) => (f > 0.6 ? "#78ffc2" : f > 0.28 ? "#ffcb55" : "#ff5548");
export function announce(text) {
  el("notice").textContent = text;
  el("notice").classList.add("shown");
  alertTime = 2.3;
}
export function hurt(source, player, yaw) {
  const angle = Math.atan2(source.x - player.x, player.z - source.z) + yaw;
  el("bearing").style.transform =
    "translate(-50%,-50%) rotate(" + angle + "rad)";
  hurtTime = 0.73;
}
export function resetHud() {
  for (const node of labels.values()) node.remove();
  labels.clear();
  alertTime = hurtTime = clock = 0;
}
export function drawVitals(dt, hp, enemies, cam, wall, wave, count) {
  clock += dt;
  if ((alertTime -= dt) <= 0) el("notice").classList.remove("shown");
  el("bearing").style.opacity = Math.max(0, (hurtTime -= dt) * 2);
  el("hud").classList.toggle("critical", hp <= MAX_HP * 0.28);
  el("life").style.setProperty("--health", (hp / MAX_HP) * 100 + "%");
  el("life").style.setProperty("--tint", tint(hp / MAX_HP));
  const shown = Math.ceil(hp);
  if (el("hp").dataset.value !== String(shown)) {
    el("hp").dataset.value = shown;
    el("hp").innerHTML = "✚ " + shown + " <small>/ " + MAX_HP + "</small>";
  }
  const text =
    "WAVE " +
    String(wave).padStart(2, "0") +
    "    /    " +
    count +
    " REMAINING";
  if (el("wave").textContent !== text) el("wave").textContent = text;
  for (const [enemy, node] of labels)
    if (!enemies.includes(enemy)) {
      node.remove();
      labels.delete(enemy);
    }
  cam.updateMatrixWorld();
  const slots = [];
  for (const e of enemies) {
    let node = labels.get(e);
    point.copy(e.root.position).setY(e.role.height * 1.55 - e.duck * 0.25);
    const distance = dir.subVectors(point, cam.position).length();
    point.project(cam);
    const inView =
      Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && Math.abs(point.z) < 1;
    const relevant =
      e.wounded > 0 ||
      distance < 11 ||
      (distance < 33 && Math.hypot(point.x, point.y) < 0.038);
    if (inView && relevant && (!e.sightTime || clock > e.sightTime)) {
      e.visibleToPlayer =
        wall(cam.position, dir.normalize()) >= distance - 0.05;
      e.sightTime = clock + 0.09;
    }
    if (!inView || !relevant || !e.visibleToPlayer) {
      if (node) node.hidden = true;
      continue;
    }
    if (!node) {
      node = document.createElement("div");
      node.className = "enemy";
      node.innerHTML = "<span></span><i></i>";
      el("hud").appendChild(node);
      labels.set(e, node);
    }
    node.hidden = false;
    const ratio = e.hp / e.role.hp;
    node.style.setProperty("--health", 100 * ratio + "%");
    node.style.setProperty("--tint", tint(ratio));
    const text = e.role.name + "   " + e.hp + "/" + e.role.hp;
    if (node.firstChild.textContent !== text)
      node.firstChild.textContent = text;
    point
      .copy(e.root.position)
      .setY(e.role.height * 1.96 - e.duck * 0.25)
      .project(cam);
    const x = ((point.x + 1) * innerWidth) / 2;
    let y = ((1 - point.y) * innerHeight) / 2;
    while (
      slots.some(([a, b]) => Math.abs(x - a) < 136 && Math.abs(y - b) < 32)
    )
      y -= 32;
    node.hidden = y < 32;
    slots.push([x, y]);
    node.style.left = x + "px";
    node.style.top = y + "px";
  }
}
