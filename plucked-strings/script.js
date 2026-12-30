import { PluckedString } from "./string.js";
const $ = (id) => document.getElementById(id);
const canvas = $("strings"), context = canvas.getContext("2d");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
// Eight strings, low to high, as MIDI note numbers
const CHORDS = {
  "C": [48, 52, 55, 60, 64, 67, 72, 76], "Am": [45, 52, 57, 60, 64, 69, 72, 76], "F": [41, 48, 53, 57, 60, 65, 69, 72],
  "G": [43, 47, 50, 55, 59, 62, 67, 71], "Em": [40, 47, 52, 55, 59, 64, 67, 71], "Dm": [38, 45, 50, 57, 62, 65, 69, 74],
};
const COLOURS = ["#c2412d", "#d97a1f", "#c99a12", "#5d9a3c", "#1f9a8a", "#2c7fd0", "#6b62d6", "#b1509f"];
const NAMES = ["C", "C sharp", "D", "E flat", "E", "F", "F sharp", "G", "G sharp", "A", "B flat", "B"];
const strings = COLOURS.map((colour) => ({ colour, swing: 0, level: 0, phase: 0, where: 0.5, pull: null }));
let chord = "C", audio = null, node = null, ready = null, isPlain = false;

/* Sound starts with the first pluck, which is when browsers allow it */
function wake() {
  if (ready) {
    if (audio?.state !== "running") audio?.resume();
    return ready;
  }
  ready = (async () => {
    audio = new AudioContext({ latencyHint: "interactive" });
    const room = audio.createGain();
    room.gain.value = 0.9;
    room.connect(audio.destination);
    // A short, soft echo from a made-up wooden room
    const echo = audio.createConvolver(), wood = audio.createBuffer(2, audio.sampleRate * 1.4, audio.sampleRate);
    for (const side of [0, 1]) {
      const data = wood.getChannelData(side);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 4;
    }
    echo.buffer = wood;
    const wet = audio.createGain();
    wet.gain.value = 0.12;
    room.connect(echo).connect(wet).connect(audio.destination);
    audio.out = room;
    try {
      await audio.audioWorklet.addModule(new URL("./worklet.js", import.meta.url));
      node = new AudioWorkletNode(audio, "plucked-strings", { numberOfInputs: 0, outputChannelCount: [2] });
      node.parameters.get("ring").value = $("ring").valueAsNumber;
      node.port.onmessage = ({ data }) => data.forEach((level, i) => strings[i].level = level);
      node.connect(room);
    } catch {
      isPlain = true; // No sound thread: each pluck is worked out ahead instead
    }
    await audio.resume();
  })();
  return ready;
}
async function pluck(i, force = 0.6, where = 0.3) {
  const string = strings[i], pitch = 440 * 2 ** ((CHORDS[chord][i] - 69) / 12);
  string.swing = Math.max(string.swing, Math.sqrt(force));
  string.level = force;
  string.where = where;
  string.phase = 0;
  start();
  await wake();
  const tone = $("tone").valueAsNumber;
  if (!isPlain) return node.port.postMessage([i, pitch, force, where, tone]);
  const buffer = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate), made = new PluckedString(audio.sampleRate);
  made.pluck(pitch, force * 0.5, where, tone);
  made.add(buffer.getChannelData(0), $("ring").valueAsNumber);
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(audio.out);
  source.start();
  string.source?.stop();
  string.source = source;
}
let strumming = [];
function strum() {
  strumming.forEach(clearTimeout);
  strumming = strings.map((_, i) => setTimeout(() => pluck(i, 0.5 + Math.random() * 0.15, 0.25 + Math.random() * 0.1), i * 42));
}

/* Drawing */
const sides = () => ({ left: canvas.clientWidth * 0.05, right: canvas.clientWidth * 0.95 });
const heightOf = (i) => canvas.clientHeight * (i + 0.75) / 8.5;
let frame = 0, before = 0;
function start() {
  if (!frame) {
    before = performance.now();
    frame = requestAnimationFrame(draw);
  }
}
function draw(now) {
  const gone = Math.min(50, now - before) / 1000;
  before = now;
  const dpr = Math.min(2, devicePixelRatio), w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, w, h);
  const { left, right } = sides(), room = h / 8.5;
  let isMoving = false;
  for (const [i, string] of strings.entries()) {
    const y = heightOf(i), thick = 5.5 - i * 0.5;
    // The picture follows the sound, but settles softly
    if (node) string.swing += (Math.min(1, Math.sqrt(string.level)) - string.swing) * Math.min(1, gone * 14);
    else string.swing *= Math.exp(-gone * 2.4);
    if (string.swing < 0.004) string.swing = 0;
    string.phase += gone * (30 + i * 5);
    const wide = calm.matches ? 0 : string.swing * room * 0.42;
    isMoving ||= string.swing > 0 || Boolean(string.pull);
    context.strokeStyle = context.fillStyle = string.colour;
    context.lineCap = "round";
    if (string.pull) {
      context.lineWidth = thick;
      context.beginPath();
      context.moveTo(left, y);
      context.lineTo(string.pull.x, string.pull.y);
      context.lineTo(right, y);
      context.stroke();
      continue;
    }
    const shape = (side) => {
      for (let n = 0; n <= 60; n++) {
        const t = side > 0 ? n / 60 : 1 - n / 60;
        // The first bend, plus a little of the second depending on where it was plucked
        const bend = Math.sin(Math.PI * t) + (0.5 - string.where) * 0.9 * Math.sin(2 * Math.PI * t);
        context.lineTo(left + (right - left) * t, y + side * bend * wide);
      }
    };
    if (wide > 0.6) {
      // Too fast to see, so the eye gets a blurred shape with the string somewhere inside it
      context.globalAlpha = 0.16;
      context.beginPath();
      shape(1);
      shape(-1);
      context.fill();
      context.globalAlpha = 1;
    }
    context.lineWidth = calm.matches ? thick + string.swing * 6 : thick;
    context.beginPath();
    const now_ = Math.sin(string.phase);
    for (let n = 0; n <= 60; n++) {
      const t = n / 60, bend = Math.sin(Math.PI * t) + (0.5 - string.where) * 0.9 * Math.sin(2 * Math.PI * t);
      context.lineTo(left + (right - left) * t, y + bend * wide * now_);
    }
    context.stroke();
  }
  frame = isMoving ? requestAnimationFrame(draw) : 0;
}

/* Hands: press a string to pull it and let go, or run across them all */
const hands = new Map();
const spot = (event) => {
  const box = canvas.getBoundingClientRect();
  return { x: event.clientX - box.x, y: event.clientY - box.y };
};
const along = (x) => {
  const { left, right } = sides();
  return Math.min(0.96, Math.max(0.04, (x - left) / (right - left)));
};
canvas.addEventListener("pointerdown", (event) => {
  if (event.button) return;
  wake();
  canvas.setPointerCapture(event.pointerId);
  const at = spot(event), hand = { ...at, string: null, time: event.timeStamp };
  const i = strings.findIndex((_, n) => Math.abs(heightOf(n) - at.y) < canvas.clientHeight / 17);
  if (i >= 0 && !strings[i].pull) {
    hand.string = i;
    strings[i].pull = at;
    start();
  }
  hands.set(event.pointerId, hand);
});
const release = (hand) => {
  const string = strings[hand.string];
  if (!string?.pull) return;
  const far = Math.abs(string.pull.y - heightOf(hand.string));
  string.pull = null;
  pluck(hand.string, Math.min(1, 0.35 + far / 60), along(hand.x));
  hand.string = null;
};
canvas.addEventListener("pointermove", (event) => {
  const hand = hands.get(event.pointerId);
  // A mouse plays by brushing past, with no button held
  if (!hand && event.pointerType !== "mouse") return;
  const now = spot(event), was = hand ?? canvas.brush;
  const fast = was ? Math.hypot(now.x - was.x, now.y - was.y) / Math.max(4, event.timeStamp - was.time) : 0;
  if (hand && hand.string !== null) {
    const y = heightOf(hand.string);
    if (Math.abs(now.y - y) > canvas.clientHeight / 8.5 * 0.72) {
      strings[hand.string].pull = { x: now.x, y: hand.y };
      release(hand); // Pulled too far, so it slips off the finger
    } else {
      strings[hand.string].pull = now;
      start();
    }
  } else if (was && (hand || audio?.state === "running")) {
    for (const i of strings.keys()) {
      const y = heightOf(i);
      if ((was.y - y) * (now.y - y) < 0) pluck(i, Math.min(0.9, 0.25 + fast * 0.25), along(now.x));
    }
  }
  const next = { ...now, time: event.timeStamp };
  if (hand) Object.assign(hand, next);
  else canvas.brush = next;
});
canvas.addEventListener("pointerleave", () => canvas.brush = null);
for (const type of ["pointerup", "pointercancel"]) {
  canvas.addEventListener(type, (event) => {
    const hand = hands.get(event.pointerId);
    hands.delete(event.pointerId);
    if (hand && hand.string !== null) release(hand);
  });
}
canvas.addEventListener("keydown", (event) => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  const i = Number(event.key) - 1;
  if (event.key === " ") strum();
  else if (strings[i]) pluck(i);
  else return;
  event.preventDefault();
});

for (const name of Object.keys(CHORDS)) {
  const item = document.createElement("label");
  item.innerHTML = `<input type="radio" name="chord" class="sr-only">${name}`;
  item.firstChild.checked = name === chord;
  item.firstChild.addEventListener("change", () => {
    chord = name;
    $("said").textContent = `${name}: ${[...new Set(CHORDS[name].map((note) => NAMES[note % 12]))].join(", ")}`;
    strum();
  });
  $("chords").append(item);
}
$("strum").addEventListener("click", strum);
$("ring").addEventListener("input", () => node && (node.parameters.get("ring").value = $("ring").valueAsNumber));
new ResizeObserver(start).observe(canvas);
