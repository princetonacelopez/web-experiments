import { getAudio, sounds } from "./sounds.js";

const $ = (id) => document.getElementById(id);
const STEPS = 16;
const START = [
  "x...x...x...x...",
  "....x.......x..x",
  "x.x.x.x.x.x.x.xx",
  "............x...",
  "..x..x....x.....",
];
const pattern = START.map((row) => [...row].map((char) => char === "x"));

/* Grid */
const buttons = sounds.map((sound, track) => {
  const row = document.createElement("div");
  row.className = "row";
  row.setAttribute("role", "row");
  row.style.setProperty("--color", sound.color);

  const head = document.createElement("div");
  head.setAttribute("role", "rowheader");
  const name = document.createElement("button");
  name.type = "button";
  name.className = "button sound";
  name.textContent = sound.name;
  name.setAttribute("aria-label", `${sound.name}, play once`);
  name.addEventListener("click", () => sound.play(getAudio().currentTime));
  head.append(name);

  const steps = document.createElement("div");
  steps.className = "steps";
  steps.setAttribute("role", "presentation");
  const cells = pattern[track].map((_, step) => {
    const cell = document.createElement("div");
    cell.setAttribute("role", "gridcell");
    const button = document.createElement("button");
    button.type = "button";
    button.className = `step${Math.floor(step / 4) % 2 ? " is-odd" : ""}`;
    button.setAttribute("aria-label", `${sound.name}, step ${step + 1}`);
    button.dataset.track = track;
    button.dataset.step = step;
    button.tabIndex = track || step ? -1 : 0;
    cell.append(button);
    steps.append(cell);
    return button;
  });
  row.append(head, steps);
  $("grid").append(row);
  return cells;
});

function setStep(track, step, on) {
  pattern[track][step] = on;
  buttons[track][step].setAttribute("aria-pressed", String(on));
}
pattern.forEach((row, track) =>
  row.forEach((on, step) => setStep(track, step, on))
);

let tabStop = buttons[0][0];
function focusStep(button, move = true) {
  tabStop.tabIndex = -1;
  tabStop = button;
  tabStop.tabIndex = 0;
  if (move) tabStop.focus();
}

/* Click, or drag to paint. Keyboard clicks arrive with detail 0. */
let paint = null;
const stepUnder = (event) =>
  document.elementFromPoint(event.clientX, event.clientY)?.closest(".step");

function paintStep(button) {
  const { track, step } = button.dataset;
  if (pattern[track][step] === paint.on) return;
  setStep(track, step, paint.on);
  if (paint.on && !playing) sounds[track].play(getAudio().currentTime);
}

$("grid").addEventListener("pointerdown", (event) => {
  const button = event.target.closest(".step");
  if (!button || event.button !== 0 || paint) return;
  const { track, step } = button.dataset;
  paint = { id: event.pointerId, on: !pattern[track][step], undo: button };
  // Touch captures the pointer by itself; let moves report what is under it
  button.releasePointerCapture?.(event.pointerId);
  paintStep(button);
  focusStep(button, false);
});
addEventListener("pointermove", (event) => {
  if (event.pointerId !== paint?.id) return;
  const button = stepUnder(event);
  if (button) paintStep(button);
});
addEventListener("pointerup", (event) => {
  if (event.pointerId === paint?.id) paint = null;
});
addEventListener("pointercancel", (event) => {
  if (event.pointerId !== paint?.id) return;
  // The touch turned into a page scroll, so undo the first step
  const { track, step } = paint.undo.dataset;
  setStep(track, step, !paint.on);
  paint = null;
});
$("grid").addEventListener("click", (event) => {
  const button = event.target.closest(".step");
  if (!button || event.detail !== 0) return;
  const { track, step } = button.dataset;
  paint = { on: !pattern[track][step] };
  paintStep(button);
  paint = null;
});

$("grid").addEventListener("keydown", (event) => {
  const button = event.target.closest(".step");
  if (!button || event.ctrlKey || event.metaKey || event.altKey) return;
  const all = buttons.flat();
  const at = all.indexOf(button);
  // Narrow screens show eight steps to a line
  const line = getComputedStyle(button.closest(".steps")).gridTemplateColumns
    .split(" ").length;
  const target = {
    ArrowLeft: at % STEPS ? at - 1 : -1,
    ArrowRight: at % STEPS < STEPS - 1 ? at + 1 : -1,
    ArrowUp: at - line,
    ArrowDown: at + line,
    Home: at - (at % STEPS),
    End: at - (at % STEPS) + STEPS - 1,
  }[event.key];
  if (target === undefined) return;
  event.preventDefault();
  if (all[target]) focusStep(all[target]);
});

/* Playback: a timer wakes often and books notes slightly ahead of time */
let playing = false;
let timer = 0;
let frame = 0;
let nextStep = 0;
let nextTime = 0;
let queue = [];
let lit = -1;

const stepLength = () => 60 / Number($("tempo").value) / 4;

function schedule() {
  const audio = getAudio();
  // After a long pause in a hidden tab, carry on from now
  if (nextTime < audio.currentTime) nextTime = audio.currentTime + 0.02;
  while (nextTime < audio.currentTime + 0.12) {
    sounds.forEach((sound, track) => {
      if (pattern[track][nextStep]) sound.play(nextTime);
    });
    queue.push({ step: nextStep, time: nextTime });
    nextTime += stepLength();
    nextStep = (nextStep + 1) % STEPS;
  }
}

function light(step) {
  if (step === lit) return;
  for (const row of buttons) {
    row[lit]?.classList.remove("is-now");
    row[step]?.classList.add("is-now");
  }
  lit = step;
}

function draw() {
  const now = getAudio().currentTime;
  while (queue.length && queue[0].time <= now) light(queue.shift().step);
  frame = requestAnimationFrame(draw);
}

function toggle() {
  playing = !playing;
  $("play").textContent = playing ? "Stop" : "Play";
  if (playing) {
    nextStep = 0;
    nextTime = getAudio().currentTime + 0.05;
    queue = [];
    schedule();
    timer = setInterval(schedule, 25);
    draw();
  } else {
    clearInterval(timer);
    cancelAnimationFrame(frame);
    light(-1);
  }
}

$("play").addEventListener("click", toggle);
document.addEventListener("keydown", (event) => {
  if (
    event.key.toLowerCase() === "p" && !event.ctrlKey && !event.metaKey &&
    !event.altKey && !event.repeat
  ) toggle();
});

const showTempo = () => {
  $("tempo-value").textContent = `${$("tempo").value} bpm`;
};
$("tempo").addEventListener("input", showTempo);
showTempo();

let cleared = null;
$("clear").addEventListener("click", () => {
  const next = cleared ?? pattern.map((row) => row.map(() => false));
  cleared = cleared ? null : pattern.map((row) => [...row]);
  next.forEach((row, track) =>
    row.forEach((on, step) => setStep(track, step, on))
  );
  $("clear").textContent = cleared ? "Bring back" : "Clear";
});
// Drawing something new gives up the old pattern
$("grid").addEventListener("pointerdown", (event) => {
  if (!cleared || !event.target.closest(".step")) return;
  cleared = null;
  $("clear").textContent = "Clear";
});
