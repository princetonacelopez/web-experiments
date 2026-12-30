const $ = (id) => document.getElementById(id);
const cards = [
  { id: "io", name: "Io", kind: "Moon of Jupiter", foil: "dots", facts: { "Known for": "More than 400 active volcanoes", Width: "3,640 km", "One orbit": "1.8 days", "Found in": "1610, by Galileo" } },
  { id: "enceladus", name: "Enceladus", kind: "Moon of Saturn", foil: "lines", facts: { "Known for": "Jets of water from under its ice", Width: "500 km", "One orbit": "1.4 days", "Found in": "1789, by William Herschel" } },
  { id: "titan", name: "Titan", kind: "Moon of Saturn", foil: "checks", facts: { "Known for": "Rivers and seas of liquid methane", Width: "5,150 km", "One orbit": "16 days", "Found in": "1655, by Christiaan Huygens" } },
];
const card = $("card");
const scene = $("scene");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let index = 0;
let isBack = false;

/* One spring for each value. The card follows with a little weight. */
const state = Object.fromEntries(["x", "y", "on", "turn"].map((name) => [name, { at: name === "x" || name === "y" ? 0.5 : 0, to: name === "x" || name === "y" ? 0.5 : 0, speed: 0 }]));
let frame = 0;
let last = 0;
function aim(goals) {
  for (const [name, to] of Object.entries(goals)) state[name].to = to;
  if (reduced.matches) {
    for (const value of Object.values(state)) Object.assign(value, { at: value.to, speed: 0 });
    return paint();
  }
  if (!frame) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
}
function tick(now) {
  const time = Math.min(0.05, Math.max(0, now - last) / 1000);
  last = now;
  let busy = false;
  for (const [name, value] of Object.entries(state)) {
    const [pull, drag] = name === "turn" ? [120, 17] : [170, 19];
    for (let t = time; t > 0; t -= 0.005) {
      const dt = Math.min(0.005, t);
      value.speed += (pull * (value.to - value.at) - drag * value.speed) * dt;
      value.at += value.speed * dt;
    }
    const unit = name === "turn" ? 180 : 1;
    if (Math.abs(value.to - value.at) / unit > 0.0005 || Math.abs(value.speed) / unit > 0.002) busy = true;
    else Object.assign(value, { at: value.to, speed: 0 });
  }
  paint();
  frame = busy ? requestAnimationFrame(tick) : 0;
}
function paint() {
  for (const name of ["x", "y", "on"]) card.style.setProperty(`--${name}`, state[name].at.toFixed(4));
  card.style.setProperty("--turn", `${state.turn.at.toFixed(2)}deg`);
}

function show() {
  const { id, name, kind, foil, facts } = cards[index];
  $("picture").src = new URL(`../card-to-detail/images/${id}.webp`, import.meta.url);
  $("name").textContent = $("back-name").textContent = name;
  $("kind").textContent = kind;
  $("number").textContent = `${index + 1} of ${cards.length}`;
  $("front").dataset.foil = foil;
  $("facts").innerHTML = Object.entries(facts).map(([key, value]) => `<div><dt>${key}</dt><dd>${value}</dd></div>`).join("");
  describe();
}
function describe() {
  $("back").inert = !isBack;
  $("front").inert = isBack;
  $("back").setAttribute("aria-hidden", String(!isBack));
  $("front").setAttribute("aria-hidden", String(isBack));
}
function turn() {
  isBack = !isBack;
  aim({ turn: state.turn.to + 180 });
  describe();
  const { name, kind, facts } = cards[index];
  $("status").textContent = isBack
    ? `Back of ${name}. ${Object.entries(facts).map(([key, value]) => `${key}: ${value}`).join(". ")}`
    : `Front of ${name}, ${kind}`;
}

/* The pointer. A tap or a click without moving turns the card over. */
let press = null;
const look = (event) => {
  const box = scene.getBoundingClientRect();
  const x = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width));
  const y = Math.max(0, Math.min(1, (event.clientY - box.top) / box.height));
  aim({ x, y, on: 1 });
};
const rest = () => aim({ x: 0.5, y: 0.5, on: 0 });
scene.addEventListener("pointermove", (event) => {
  if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 8) press.moved = true;
  look(event);
});
scene.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  press = { x: event.clientX, y: event.clientY, moved: false };
  scene.setPointerCapture(event.pointerId);
  look(event);
});
scene.addEventListener("pointerup", (event) => {
  if (press && !press.moved) turn();
  press = null;
  if (event.pointerType !== "mouse") rest();
});
scene.addEventListener("pointercancel", () => {
  press = null;
  rest();
});
scene.addEventListener("pointerleave", () => {
  if (!press) rest();
});

card.addEventListener("keydown", (event) => {
  const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
  if (by) {
    aim({
      x: Math.max(0, Math.min(1, state.x.to + by[0] * 0.15)),
      y: Math.max(0, Math.min(1, state.y.to + by[1] * 0.15)),
      on: 1,
    });
  } else if (event.key === "Enter" || event.key === " ") {
    if (!event.repeat) turn();
  } else if (event.key === "Escape") rest();
  else return;
  event.preventDefault();
});
card.addEventListener("blur", rest);
$("turn").addEventListener("click", turn);
$("next").addEventListener("click", () => {
  index = (index + 1) % cards.length;
  show();
  const { name, kind } = cards[index];
  $("status").textContent = `${name}, ${kind}`;
});

/* Tilting a phone. iOS asks first, so it needs a button. */
if ("DeviceOrientationEvent" in globalThis && matchMedia("(pointer: coarse)").matches) {
  $("tilt").hidden = false;
  let start = null;
  const onTilt = ({ beta, gamma }) => {
    if (beta === null || press) return;
    start ??= { beta, gamma };
    aim({
      x: Math.max(0, Math.min(1, 0.5 + (gamma - start.gamma) / 50)),
      y: Math.max(0, Math.min(1, 0.5 + (beta - start.beta) / 50)),
      on: 1,
    });
  };
  let isOn = false;
  $("tilt").addEventListener("click", async () => {
    if (isOn) removeEventListener("deviceorientation", onTilt);
    else {
      const answer = await DeviceOrientationEvent.requestPermission?.().catch(() => "denied");
      if (answer === "denied") {
        $("status").textContent = "The phone blocked access to its motion sensor";
        return;
      }
      start = null;
      addEventListener("deviceorientation", onTilt);
    }
    isOn = !isOn;
    $("tilt").setAttribute("aria-pressed", String(isOn));
    $("tilt").textContent = isOn ? "Stop following the phone" : "Follow the phone";
    if (!isOn) rest();
  });
}
show();
