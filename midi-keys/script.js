import { nameChord, nameNote } from "./chords.js";
import { makePiano } from "./piano.js";
const $ = (id) => document.getElementById(id);
const roll = $("roll"), context = roll.getContext("2d"), board = $("keys");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const BLACK = new Set([1, 3, 6, 8, 10]);
const piano = makePiano();
let low = 48, high = 84, isWide = null;
const keys = new Map(); // note → its button
const held = new Map(); // note → how many things hold it down
const bars = []; // { note, from, to, force }

/* The board: three octaves, or a bit over one on a phone. Notes from MIDI outside it widen nothing and still sound. */
function build() {
  const wide = innerWidth > 720;
  if (wide === isWide) return;
  isWide = wide;
  [low, high] = wide ? [48, 84] : [60, 76];
  board.replaceChildren();
  keys.clear();
  const whites = [];
  for (let note = low; note <= high; note++) if (!BLACK.has(note % 12)) whites.push(note);
  board.style.setProperty("--count", whites.length);
  for (let note = low; note <= high; note++) {
    const isBlack = BLACK.has(note % 12), key = Object.assign(document.createElement("button"), { type: "button", className: isBlack ? "black" : "white", tabIndex: note === 60 ? 0 : -1 });
    key.dataset.note = note;
    key.setAttribute("aria-label", nameNote(note, true));
    // A black key sits over the line between its neighbours
    key.style.setProperty("--at", isBlack ? whites.indexOf(note - 1) + 1 : whites.indexOf(note));
    key.style.setProperty("--colour", colourOf(note));
    keys.set(note, key);
    board.append(key);
  }
}
const colourOf = (note) => `oklch(0.66 0.17 ${note % 12 * 30 + 20})`;
/** Middle and width of a key, as part of the board. */
function placeOf(note) {
  const count = Number(board.style.getPropertyValue("--count"));
  const whites = (n) => Math.floor(n / 12) * 7 + [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6][n % 12];
  const isBlack = BLACK.has(note % 12), at = whites(note) - whites(low);
  return [(isBlack ? at : at + 0.5) / count, (isBlack ? 0.56 : 0.86) / count];
}

/* Notes, from wherever they come */
let isPedal = false, timer = 0;
const ringing = new Set(); // Held up by the pedal
function press(note, force = 0.7) {
  held.set(note, (held.get(note) ?? 0) + 1);
  ringing.delete(note);
  piano.on(note, force);
  const open = bars.findLast((bar) => bar.note === note && !bar.to);
  if (open) open.to = performance.now();
  bars.push({ note, from: performance.now(), to: 0, force });
  keys.get(note)?.classList.add("is-down");
  name();
  start();
}
function lift(note) {
  const left = (held.get(note) ?? 0) - 1;
  if (left > 0) return void held.set(note, left);
  if (!held.delete(note)) return;
  if (isPedal) ringing.add(note);
  else piano.off(note);
  const bar = bars.findLast((item) => item.note === note && !item.to);
  if (bar) bar.to = performance.now();
  keys.get(note)?.classList.remove("is-down");
  name();
}
function pedal(down) {
  isPedal = down;
  if (down) return;
  for (const note of ringing) piano.off(note);
  ringing.clear();
}
const liftAll = () => {
  for (const note of [...held.keys()]) {
    held.set(note, 1);
    lift(note);
  }
  pedal(false);
};
function name() {
  const notes = [...held.keys()].sort((a, b) => a - b);
  clearTimeout(timer);
  // Fingers never land together, so wait a moment before naming a chord
  timer = setTimeout(() => {
    if (notes.length) $("chord").textContent = nameChord(notes);
  }, 40);
}

/* Ribbons that rise from the keys */
let frame = 0;
const RISE = 0.16; // pixels each millisecond
const start = () => frame ||= requestAnimationFrame(draw);
function draw() {
  const now = performance.now(), dpr = Math.min(2, devicePixelRatio), w = roll.clientWidth, h = roll.clientHeight;
  if (roll.width !== Math.round(w * dpr) || roll.height !== Math.round(h * dpr)) {
    roll.width = Math.round(w * dpr);
    roll.height = Math.round(h * dpr);
  }
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, w, h);
  for (let i = bars.length - 1; i >= 0; i--) if (bars[i].to && h - (now - bars[i].to) * RISE < -10) bars.splice(i, 1);
  for (const { note, from, to, force } of bars) {
    if (note < low || note > high) continue;
    const [middle, wide] = placeOf(note), top = calm.matches ? 0 : Math.max(-20, h - (now - from) * RISE), bottom = calm.matches || !to ? h + 8 : h - (now - to) * RISE;
    if (calm.matches && to) continue;
    const width = wide * w * (0.45 + force * 0.55);
    context.fillStyle = colourOf(note);
    context.globalAlpha = calm.matches ? 0.35 : 1;
    context.beginPath();
    context.roundRect(middle * w - width / 2, top, width, Math.max(6, bottom - top), 5);
    context.fill();
  }
  context.globalAlpha = 1;
  frame = bars.length && !(calm.matches && !held.size) ? requestAnimationFrame(draw) : 0;
  if (!frame && calm.matches) bars.length = 0;
}

/* Mouse and fingers slide from key to key */
const hands = new Map();
const under = (event) => Number(document.elementFromPoint(event.clientX, event.clientY)?.closest("#keys button")?.dataset.note) || null;
const forceOf = (event, note) => {
  // Lower on the key is louder, as on most touch pianos
  const box = keys.get(note).getBoundingClientRect();
  return Math.min(1, Math.max(0.3, 0.35 + (event.clientY - box.y) / box.height * 0.6));
};
board.addEventListener("pointerdown", (event) => {
  if (event.button) return;
  const note = under(event);
  if (!note) return;
  board.setPointerCapture(event.pointerId);
  hands.set(event.pointerId, note);
  press(note, forceOf(event, note));
});
board.addEventListener("pointermove", (event) => {
  if (!hands.has(event.pointerId)) return;
  const note = under(event), was = hands.get(event.pointerId);
  if (note === was) return;
  if (was) lift(was);
  hands.set(event.pointerId, note);
  if (note) press(note, forceOf(event, note));
});
for (const type of ["pointerup", "pointercancel"]) {
  board.addEventListener(type, (event) => {
    const note = hands.get(event.pointerId);
    hands.delete(event.pointerId);
    if (note) lift(note);
  });
}

/* Computer keyboard: by place, so it works on any layout */
const ROW = ["KeyA", "KeyW", "KeyS", "KeyE", "KeyD", "KeyF", "KeyT", "KeyG", "KeyY", "KeyH", "KeyU", "KeyJ", "KeyK", "KeyO", "KeyL"];
const typed = new Map();
addEventListener("keydown", (event) => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  const step = ROW.indexOf(event.code), focused = Number(document.activeElement?.dataset?.note);
  let note = step >= 0 ? 60 + step : null;
  if (focused && (event.key === "Enter" || event.key === " ")) note = focused;
  if (note) {
    event.preventDefault();
    if (typed.has(event.code)) return;
    typed.set(event.code, note);
    return press(note);
  }
  const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (by && focused && keys.has(focused + by)) {
    event.preventDefault();
    keys.get(focused).tabIndex = -1;
    keys.get(focused + by).tabIndex = 0;
    keys.get(focused + by).focus();
  }
});
addEventListener("keyup", (event) => {
  if (!typed.has(event.code)) return;
  lift(typed.get(event.code));
  typed.delete(event.code);
});
addEventListener("blur", () => {
  typed.clear();
  liftAll();
});
// Screen readers press a button without any pointer or key event
board.addEventListener("click", (event) => {
  const note = Number(event.target.dataset.note);
  if (event.detail || !note || held.has(note)) return;
  press(note);
  setTimeout(() => lift(note), 350);
});

/* MIDI */
function read({ data: [status, first, second] }) {
  const kind = status & 0xf0;
  if (kind === 0x90 && second) press(first, 0.2 + second / 127 * 0.8);
  else if (kind === 0x80 || kind === 0x90) lift(first);
  else if (kind === 0xb0 && first === 64) pedal(second >= 64);
  else if (kind === 0xb0 && (first === 120 || first === 123)) liftAll();
}
let access = null;
function devices() {
  const inputs = [...access.inputs.values()].filter((input) => input.state === "connected");
  for (const input of inputs) input.onmidimessage = read;
  const names = inputs.map((input) => input.name || "a keyboard with no name");
  $("connect").hidden = Boolean(names.length);
  $("said").textContent = names.length ? `Listening to ${new Intl.ListFormat("en").format(names)}. Play something.` : "Ready. Plug in a keyboard and it will be picked up by itself.";
}
$("connect").addEventListener("click", async () => {
  piano.wake();
  if (!navigator.requestMIDIAccess) return void ($("said").textContent = "This browser can’t talk to MIDI keyboards. The keys on screen still play.");
  $("said").textContent = "Your browser is asking about MIDI";
  try {
    access = await navigator.requestMIDIAccess(); // No system messages, which would need a stronger permission
    access.onstatechange = ({ port }) => {
      if (port.type !== "input") return;
      if (port.state === "disconnected") liftAll();
      devices();
    };
    devices();
  } catch (error) {
    $("said").textContent = error.name === "NotAllowedError" || error.name === "SecurityError" ? "MIDI is blocked for this page. The keys on screen still play." : "MIDI didn’t start on this device. The keys on screen still play.";
  }
});

/* A tune: the opening of Bach’s first prelude */
const BARS = [[60, 64, 67, 72, 76], [60, 62, 69, 74, 77], [59, 62, 67, 74, 77], [60, 64, 67, 72, 76], [60, 64, 69, 76, 81], [60, 62, 66, 69, 74], [59, 62, 67, 74, 79], [59, 60, 64, 67, 72]];
let waiting = [];
function stopTune() {
  waiting.forEach(clearTimeout);
  waiting = [];
  $("tune").textContent = "Play a tune";
  liftAll();
}
$("tune").addEventListener("click", () => {
  if (waiting.length) return stopTune();
  piano.wake();
  $("tune").textContent = "Stop the tune";
  const later = (time, job) => waiting.push(setTimeout(job, time));
  const beat = 165;
  let time = 60;
  for (const [a, b, c, d, e] of [...BARS, [60, 64, 67, 72, 76]]) {
    for (let half = 0; half < 2; half++) {
      [a, b, c, d, e, c, d, e].forEach((note, i) => {
        const long = i === 0 ? 7.6 : i === 1 ? 6.6 : 0.9;
        // Phones show fewer keys, so the tune is folded into the ones they have
        const fit = () => isWide ? note : note < low ? note + 12 : note > high ? note - 12 : note;
        let played;
        later(time + i * beat, () => press(played = fit(), i ? 0.45 + i % 3 * 0.05 : 0.65));
        later(time + (i + long) * beat, () => lift(played));
      });
      time += beat * 8;
    }
  }
  later(time + 300, stopTune);
});
build();
addEventListener("resize", build);
