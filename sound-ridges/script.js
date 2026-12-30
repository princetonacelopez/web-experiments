const $ = (id) => document.getElementById(id);
const canvas = $("canvas");
const pen = canvas.getContext("2d");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const POINTS = 110;
const ROWS = 44;
const LOW = 40; // Hertz
const HIGH = 10_000;
let w = 0;
let h = 0;
/* Newest first. Each row is one moment of sound. */
let rows = Array.from({ length: ROWS }, () => new Float32Array(POINTS));

let context = null;
let analyser = null;
let volume = null;
let source = null;
let stopSource = () => {};
let bins = null;

function setUp() {
  if (context) return context.resume();
  context = new AudioContext();
  analyser = new AnalyserNode(context, { fftSize: 4096, smoothingTimeConstant: 0.72, minDecibels: -92, maxDecibels: -22 });
  bins = new Uint8Array(analyser.frequencyBinCount);
  volume = new GainNode(context, { gain: $("volume").value / 100 });
  volume.connect(context.destination);
  return context.resume();
}

/** Read the spectrum on a scale of notes, where every octave is equally wide. */
function listen() {
  const row = new Float32Array(POINTS);
  if (!analyser || !source) return row;
  analyser.getByteFrequencyData(bins);
  const step = context.sampleRate / analyser.fftSize;
  for (let i = 0; i < POINTS; i += 1) {
    const from = LOW * (HIGH / LOW) ** (i / POINTS) / step;
    const to = LOW * (HIGH / LOW) ** ((i + 1) / POINTS) / step;
    let most = 0;
    if (to - from < 1) {
      const left = Math.floor(from);
      most = bins[left] + (bins[left + 1] - bins[left]) * (from - left);
    } else for (let bin = Math.floor(from); bin < to; bin += 1) most = Math.max(most, bins[bin]);
    // Fade out at both ends, so the ridges start and end flat
    const edge = Math.min(1, i / 8, (POINTS - 1 - i) / 8);
    row[i] = (most / 255) ** 1.7 * edge;
  }
  return row;
}

const probe = { at: -1 };
function draw() {
  const style = getComputedStyle(canvas);
  const paper = getComputedStyle(canvas.parentElement).backgroundColor;
  pen.clearRect(0, 0, w, h);
  pen.lineWidth = w < 500 ? 1.25 : 1.75;
  pen.lineJoin = "round";
  const side = w * 0.06;
  const top = h * 0.24;
  const gap = (h * 0.95 - top) / (ROWS - 1);
  const tall = h * 0.2;
  for (let r = ROWS - 1; r >= 0; r -= 1) {
    // Old rows sit at the back, which is at the top
    const y = top + (ROWS - 1 - r) * gap;
    const row = rows[r];
    pen.beginPath();
    pen.moveTo(side, y);
    for (let i = 0; i < POINTS; i += 1) pen.lineTo(side + (w - side * 2) * i / (POINTS - 1), y - row[i] * tall);
    pen.lineTo(w - side, y);
    pen.fillStyle = paper; // Hides the ridges behind this one
    pen.fill();
    pen.strokeStyle = style.color;
    pen.globalAlpha = 1 - r / ROWS * 0.75;
    pen.stroke();
    pen.globalAlpha = 1;
  }
  if (probe.at >= 0) {
    const x = side + (w - side * 2) * probe.at;
    pen.fillStyle = style.accentColor;
    pen.fillRect(x - 1, top - tall * 0.6, 2, h * 0.95 - top + tall * 0.6);
    const hertz = LOW * (HIGH / LOW) ** probe.at;
    const note = Math.round(69 + 12 * Math.log2(hertz / 440));
    const name = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"][note % 12] + (Math.floor(note / 12) - 1);
    $("read").textContent = `${hertz < 1000 ? `${Math.round(hertz)} Hz` : `${(hertz / 1000).toFixed(1)} kHz`}, about ${name}`;
  } else $("read").textContent = "";
}

let frame = 0;
let last = 0;
let quiet = 0;
function wake() {
  quiet = 0;
  if (!frame) frame = requestAnimationFrame(tick);
}
function tick(now) {
  // With reduced motion, only the front ridge changes, a few times a second
  if (now - last >= (reduced.matches ? 200 : 40)) {
    last = now;
    const row = listen();
    if (reduced.matches) rows[0] = row;
    else rows = [row, ...rows.slice(0, ROWS - 1)];
    quiet = source || row.some((n) => n > 0.01) ? 0 : quiet + 1;
    draw();
  }
  frame = quiet < ROWS + 2 ? requestAnimationFrame(tick) : 0;
}

/* The built-in tune: eight bars of plucked notes over a slow bass */
const CHORDS = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 55, 60, 64], [55, 59, 62, 67]];
const pitch = (note) => 440 * 2 ** ((note - 69) / 12);
function playTune() {
  const out = new GainNode(context, { gain: 0.9 });
  const pluck = (note, at, length, loud, type) => {
    const tone = new OscillatorNode(context, { type, frequency: pitch(note) });
    const shape = new GainNode(context, { gain: 0 });
    const soft = new BiquadFilterNode(context, { type: "lowpass", frequency: pitch(note) * 7 });
    shape.gain.setValueAtTime(0, at);
    shape.gain.linearRampToValueAtTime(loud, at + 0.012);
    shape.gain.exponentialRampToValueAtTime(0.0006, at + length);
    soft.frequency.exponentialRampToValueAtTime(pitch(note) * 1.5, at + length);
    tone.connect(soft).connect(shape).connect(out);
    tone.start(at);
    tone.stop(at + length + 0.05);
  };
  const BEAT = 0.26;
  let step = 0;
  let next = context.currentTime + 0.08;
  const plan = () => {
    while (next < context.currentTime + 0.35) {
      const chord = CHORDS[Math.floor(step / 8) % CHORDS.length];
      pluck(chord[[0, 2, 1, 3, 2, 1, 3, 2][step % 8]] + (step % 16 > 10 ? 12 : 0), next, 1.1, 0.2, "triangle");
      if (step % 8 === 0) pluck(chord[0] - 24, next, 2.1, 0.34, "sine");
      if (step % 4 === 2) pluck(chord[3] + 12, next, 0.7, 0.08, "sawtooth");
      step += 1;
      next += BEAT;
    }
  };
  plan();
  const timer = setInterval(plan, 120);
  return { node: out, stop: () => clearInterval(timer) };
}

function use(node, stop, name, isHeard = true) {
  source = node;
  stopSource = stop;
  node.connect(analyser);
  if (isHeard) node.connect(volume);
  $("message").textContent = name;
  $("stop").disabled = false;
  wake();
}
function stop() {
  stopSource();
  source?.disconnect();
  source = null;
  stopSource = () => {};
  $("stop").disabled = true;
  $("message").textContent = "";
}

$("tune").addEventListener("click", async () => {
  await setUp();
  stop();
  const tune = playTune();
  use(tune.node, tune.stop, "Playing the built-in tune");
});
$("file-button").addEventListener("click", () => $("file").click());
$("file").addEventListener("change", async () => {
  const file = $("file").files[0];
  $("file").value = "";
  if (file) await playFile(file);
});
async function playFile(file) {
  await setUp();
  stop();
  try {
    const node = new AudioBufferSourceNode(context, { buffer: await context.decodeAudioData(await file.arrayBuffer()), loop: true });
    node.start();
    use(node, () => node.stop(), `Playing ${file.name}`);
  } catch {
    $("message").textContent = `${file.name} isn’t audio this browser can play. Try an MP3 or WAV.`;
  }
}
addEventListener("dragover", (event) => event.preventDefault());
addEventListener("drop", (event) => {
  event.preventDefault();
  if (event.dataTransfer.files[0]) playFile(event.dataTransfer.files[0]);
});
$("mic").addEventListener("click", async () => {
  await setUp();
  stop();
  try {
    if (!navigator.mediaDevices) throw new DOMException("", "NotFoundError");
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } });
    // Never sent to the speakers, or it would howl
    use(new MediaStreamAudioSourceNode(context, { mediaStream: stream }), () => stream.getTracks().forEach((track) => track.stop()), "Listening to the microphone. Nothing is recorded.", false);
  } catch (error) {
    $("message").textContent = error.name === "NotAllowedError"
      ? "The microphone is blocked. Allow it in the browser’s site settings, or play the tune."
      : "No microphone found. You can still play the tune or a file.";
  }
});
$("stop").addEventListener("click", () => {
  stop();
  $("tune").focus();
});
$("volume").addEventListener("input", () => volume?.gain.setTargetAtTime($("volume").value / 100, context.currentTime, 0.02));

const point = (event) => {
  const box = canvas.getBoundingClientRect();
  probe.at = Math.max(0, Math.min(1, ((event.clientX - box.left) / box.width - 0.06) / 0.88));
  if (!frame) draw();
};
const leave = () => {
  probe.at = -1;
  if (!frame) draw();
};
canvas.addEventListener("pointermove", point);
canvas.addEventListener("pointerdown", point);
// After a tap the line stays, since there is no pointer left to follow
canvas.addEventListener("pointerleave", (event) => event.pointerType === "mouse" && leave());
canvas.addEventListener("blur", leave);
canvas.addEventListener("keydown", (event) => {
  const by = { ArrowLeft: -1 / 48, ArrowRight: 1 / 48 }[event.key];
  if (!by) return;
  event.preventDefault();
  probe.at = Math.max(0, Math.min(1, (probe.at < 0 ? 0.434 : probe.at) + by));
  draw();
  canvas.setAttribute("aria-valuetext", $("read").textContent);
  canvas.setAttribute("aria-valuenow", Math.round(probe.at * 100));
});
new ResizeObserver(() => {
  w = canvas.clientWidth;
  h = canvas.clientHeight;
  const dpr = Math.min(2, devicePixelRatio);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  pen.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}).observe(canvas);
new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
// A quiet landscape to start with, instead of flat lines
rows = rows.map((_, r) => Float32Array.from({ length: POINTS }, (_, i) => {
  const hill = Math.exp(-(((i - 46 - 9 * Math.sin(r / 6)) / 9) ** 2)) * (0.5 + 0.3 * Math.sin(r / 3.1)) + Math.exp(-(((i - 70 - 5 * Math.cos(r / 4)) / 6) ** 2)) * 0.4;
  return hill * (0.75 + 0.25 * Math.sin(i * 1.7 + r * 2.3));
}));
