export const rounds = [
  {
    name: "Standard",
    color: "#84f9d0",
    description: "Balanced damage and fire rate.",
    power: 1,
    delay: 1,
    width: 0.012,
    trail: 0xffce7b,
  },
  {
    name: "Heavy",
    color: "#ffb965",
    description: "35% more damage. 25% longer between shots.",
    power: 1.35,
    delay: 1.25,
    width: 0.017,
    trail: 0xff823c,
  },
  {
    name: "Tracer",
    color: "#73caff",
    description: "Blue trails. 15% faster firing, 10% less damage.",
    power: 0.9,
    delay: 1 / 1.15,
    width: 0.019,
    trail: 0x62dbff,
  },
];
export function menus(root, onAmmo) {
  const $ = (id) => document.getElementById(id);
  const panel = $("panel");
  function page(name) {
    for (const section of panel.querySelectorAll(".pane"))
      section.hidden = section.id !== name;
    for (const tab of panel.querySelectorAll("[data-pane]"))
      tab.setAttribute("aria-pressed", tab.dataset.pane === name);
    root.scrollTop = 0;
  }
  let opener;
  for (const button of root.querySelectorAll("[data-open]"))
    button.onclick = () => {
      opener = button;
      root.classList.add("config");
      panel.hidden = false;
      page(button.dataset.open);
      $("back").focus({ preventScroll: true });
    };
  for (const button of $("tabs").children)
    button.onclick = () => page(button.dataset.pane);
  function close() {
    panel.hidden = true;
    root.classList.remove("config");
    root.scrollTop = 0;
    opener?.focus({ preventScroll: true });
  }
  $("back").onclick = close;
  document.addEventListener("keydown", (event) => {
    if (event.code === "Escape" && !panel.hidden && !root.hidden) close();
  });
  const fields = [...root.querySelectorAll("input[type=range]")];
  function refresh() {
    $("skyLabel").textContent = $("timeOfDay").value;
    for (const field of fields) {
      const min = +field.min;
      field.style.setProperty(
        "--pct",
        ((field.value - min) * 100) / ((+field.max || 100) - min) + "%",
      );
      field.nextElementSibling.textContent = field.value + "%";
    }
  }
  let stored = {};
  try {
    stored = JSON.parse(localStorage.metroControls) ?? {};
  } catch {}
  for (const field of fields) {
    if (field.id !== "res" && Number.isFinite(stored[field.id]))
      field.value = stored[field.id];
    field.addEventListener("input", refresh);
  }
  if (typeof stored.blink === "boolean") $("blink").checked = stored.blink;
  else
    $("blink").checked = !matchMedia("(prefers-reduced-motion: reduce)")
      .matches;
  function save() {
    for (const field of fields)
      if (field.id !== "res") stored[field.id] = +field.value;
    stored.blink = $("blink").checked;
    try {
      localStorage.metroControls = JSON.stringify(stored);
    } catch {}
  }
  root.addEventListener("change", () => {
    refresh();
    save();
  });
  refresh();
  let current = 0;
  function select(index) {
    current = index;
    const round = rounds[index];
    for (const [i, button] of [...$("roundList").children].entries())
      button.setAttribute("aria-pressed", i === index);
    $("ammoTag").textContent =
      (matchMedia("(pointer:coarse)").matches ? "⇆  " : "[B]  ") + round.name;
    $("mag").style.setProperty("--load", round.color);
    $("mag").setAttribute(
      "aria-label",
      "Switch ammo, " + round.name + " selected",
    );
    stored.round = index;
    save();
    onAmmo(round);
  }
  rounds.forEach(({ name, description, color }, i) => {
    const button = document.createElement("button");
    button.innerHTML =
      '<svg viewBox="0 0 24 44" aria-hidden="true"><path d="M6 40h12V15l-2-4H8l-2 4zM6 42h12" fill="none" stroke="' +
      color +
      '" stroke-width="2"/><path d="M8 9Q8 4 12 0Q16 4 16 9zM8 17h8v19H8z" fill="' +
      color +
      '"/></svg><span>' +
      name +
      "<small>" +
      description +
      "</small></span>";
    button.onclick = () => select(i);
    $("roundList").append(button);
  });
  select(
    Number.isInteger(stored.round) && rounds[stored.round] ? stored.round : 0,
  );
  const cycle = () => select((current + 1) % rounds.length);
  $("mag").onclick = cycle;
  return { cycle, close };
}
