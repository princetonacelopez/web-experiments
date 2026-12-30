import { settleTime, springAt, toLinear } from "./spring.js";

const $ = (id) => document.getElementById(id);
const puck = $("puck");
const track = $("track");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

const SETTINGS = [
  { key: "stiffness", label: "Stiffness", min: 20, max: 500, step: 5 },
  { key: "damping", label: "Damping", min: 2, max: 50, step: 1 },
  { key: "mass", label: "Mass", min: 0.5, max: 4, step: 0.1 },
];
const PRESETS = {
  Bouncy: { stiffness: 220, damping: 9, mass: 1 },
  Snappy: { stiffness: 420, damping: 30, mass: 1 },
  Heavy: { stiffness: 140, damping: 18, mass: 3 },
  Gentle: { stiffness: 90, damping: 19, mass: 1 },
};
const spring = { ...PRESETS.Bouncy };
let easing = "";
let duration = 0;

for (const { key, label, ...range } of SETTINGS) {
  const row = document.createElement("div");
  row.className = "setting";
  row.innerHTML =
    `<label for="${key}">${label}</label><output id="${key}-value" for="${key}"></output><input type="range" id="${key}">`;
  $("sliders").append(row);
  Object.assign($(key), range);
  $(key).addEventListener("input", () => {
    spring[key] = Number($(key).value);
    update();
  });
  $(key).addEventListener("change", () => send());
}

for (const [name, preset] of Object.entries(PRESETS)) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "button";
  button.textContent = name;
  button.addEventListener("click", () => {
    Object.assign(spring, preset);
    update();
    send();
  });
  $("presets").append(button);
}

function update() {
  duration = settleTime(spring);
  easing = toLinear(spring, duration);
  for (const { key } of SETTINGS) {
    $(key).value = spring[key];
    $(`${key}-value`).textContent = spring[key];
  }
  for (const button of $("presets").children) {
    const preset = PRESETS[button.textContent];
    button.setAttribute(
      "aria-pressed",
      String(SETTINGS.every(({ key }) => preset[key] === spring[key])),
    );
  }
  // The graph covers a fixed two seconds, so springs can be compared
  $("curve").setAttribute(
    "d",
    "M" + Array.from({ length: 301 }, (_, i) =>
      `${i * 2},${(230 - springAt(i / 150, spring) * 105).toFixed(1)}`).join("L"),
  );
  $("css").textContent =
    `transition: translate ${duration}s\n  ${easing};`;
}

/* The puck */
let end = 0;
let x = 0;
let motion = null;
const reach = () => track.clientWidth * 0.44 - puck.offsetWidth;

function place(value) {
  x = value;
  puck.style.translate = `${x}px 0`;
}

function whereNow() {
  return Number.parseFloat(getComputedStyle(puck).translate) || 0;
}

function send(to = 1 - end) {
  const from = motion ? whereNow() : x;
  motion?.cancel();
  motion = null;
  end = to;
  place(end * reach());
  if (reduced.matches) return;
  motion = puck.animate(
    { translate: [`${from}px 0`, `${x}px 0`] },
    { duration: duration * 1000, easing },
  );
  const mine = motion;
  motion.finished.then(() => {
    if (motion === mine) motion = null;
  }, () => {});
}

let drag = null;
let justDragged = false;
puck.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || drag) return;
  const from = motion ? whereNow() : x;
  motion?.cancel();
  motion = null;
  place(from);
  justDragged = false;
  drag = { id: event.pointerId, x: event.clientX, from, speed: 0, last: event.clientX };
  puck.setPointerCapture(event.pointerId);
});
puck.addEventListener("pointermove", (event) => {
  if (event.pointerId !== drag?.id) return;
  const moved = event.clientX - drag.x;
  if (Math.abs(moved) > 4) justDragged = true;
  drag.speed = drag.speed * 0.6 + (event.clientX - drag.last) * 0.4;
  drag.last = event.clientX;
  // Past either end the puck gets harder to pull
  const raw = drag.from + moved;
  const max = reach();
  const over = raw < 0 ? raw : raw > max ? raw - max : 0;
  place(raw - over + over * 0.25);
});
const release = (event) => {
  if (event.pointerId !== drag?.id) return;
  const { speed } = drag;
  drag = null;
  if (!justDragged) return; // A plain press is handled as a click
  send(Math.abs(speed) > 4 ? Number(speed > 0) : Number(x > reach() / 2));
};
puck.addEventListener("pointerup", release);
puck.addEventListener("pointercancel", release);
puck.addEventListener("click", (event) => {
  event.stopPropagation();
  if (!justDragged || event.detail === 0) send();
  justDragged = false;
});
track.addEventListener("click", () => send());
addEventListener("resize", () => place(end * reach()));

/* Copy */
let copyTimer = 0;
$("copy").addEventListener("click", async () => {
  let copied = true;
  try {
    await navigator.clipboard.writeText($("css").textContent);
  } catch {
    copied = false;
    getSelection().selectAllChildren($("css"));
  }
  $("copy").textContent = copied ? "Copied" : "Selected";
  $("status").textContent = copied
    ? "CSS copied"
    : "Copying is blocked here. The CSS is selected, so you can copy it yourself.";
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => ($("copy").textContent = "Copy CSS"), 2000);
});

update();
