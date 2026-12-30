const $ = (id) => document.getElementById(id);
const BARS = 64;
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
const ICON = {
  play: '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 2.200v11.600L13.500 8Z"/></svg>',
  pause: '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.500 2.500h3v11h-3Zm6 0h3v11h-3Z"/></svg>',
};
let context = null;
const audio = new Audio();
const notes = [];
let current = null;
let removed = null;

function paintBars(canvas, bars, done = 1) {
  const { clientWidth: w, clientHeight: h } = canvas;
  if (!w) return;
  const dpr = devicePixelRatio;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const pen = canvas.getContext("2d");
  pen.scale(dpr, dpr);
  pen.fillStyle = getComputedStyle(canvas).color;
  const gap = w / bars.length;
  bars.forEach((bar, i) => {
    const tall = Math.max(2, bar * h);
    pen.globalAlpha = i / bars.length < done ? 1 : 0.3;
    pen.beginPath();
    pen.roundRect(i * gap + gap * 0.2, (h - tall) / 2, Math.max(1, gap * 0.6), tall, gap);
    pen.fill();
  });
}

/** Loudness of a recording in a fixed number of steps. */
function measure(buffer) {
  const data = buffer.getChannelData(0);
  const size = Math.floor(data.length / BARS);
  const bars = Array.from({ length: BARS }, (_, i) => {
    let sum = 0;
    for (let j = i * size; j < (i + 1) * size; j += 8) sum += data[j] ** 2;
    return Math.sqrt(sum / (size / 8));
  });
  const most = Math.max(0.02, ...bars);
  return bars.map((bar) => (bar / most) ** 0.8);
}

function addNote(note, index = 0) {
  notes.splice(index, 0, note);
  if (!note.el) build(note);
  $("list").insertBefore(note.el, $("list").children[index] ?? null);
  $("none").hidden = true;
  paint(note);
}
function build(note) {
  const el = document.createElement("li");
  el.className = "note";
  el.innerHTML = `
    <button type="button" class="button play" aria-label="Play ${note.name}">${ICON.play}</button>
    <header><strong>${note.name}</strong><small></small></header>
    <div class="scrub"><canvas aria-hidden="true"></canvas><input type="range" min="0" max="${note.length.toFixed(2)}" step="0.1" value="0" aria-label="Position in ${note.name}"></div>
    <button type="button" class="button delete" aria-label="Delete ${note.name}">Delete</button>`;
  note.el = el;
  note.at = 0;
  const slider = el.querySelector("input");
  el.querySelector(".play").addEventListener("click", () => toggle(note));
  el.querySelector(".delete").addEventListener("click", () => remove(note));
  slider.addEventListener("input", () => {
    note.at = Number(slider.value);
    if (current === note) audio.currentTime = note.at;
    paint(note);
  });
  new ResizeObserver(() => paint(note)).observe(el);
}
function paint(note) {
  const slider = note.el.querySelector("input");
  slider.value = note.at;
  slider.setAttribute("aria-valuetext", `${clock(note.at)} of ${clock(note.length)}`);
  note.el.querySelector("small").textContent = note.at ? `${clock(note.at)} / ${clock(note.length)}` : clock(note.length);
  paintBars(note.el.querySelector("canvas"), note.bars, note.at ? note.at / note.length : 1);
}

async function toggle(note) {
  if (current === note && !audio.paused) return audio.pause();
  if (current !== note) {
    audio.pause();
    if (current) showState(current, false);
    current = note;
    audio.src = note.url;
  }
  audio.currentTime = note.at >= note.length - 0.05 ? 0 : note.at;
  try {
    await audio.play();
  } catch (error) {
    if (error.name !== "AbortError") $("message").textContent = "The browser couldn’t play this note";
  }
}
function showState(note, isPlaying) {
  const button = note.el.querySelector(".play");
  button.innerHTML = isPlaying ? ICON.pause : ICON.play;
  button.setAttribute("aria-label", `${isPlaying ? "Pause" : "Play"} ${note.name}`);
}
audio.addEventListener("play", () => {
  showState(current, true);
  requestAnimationFrame(follow);
});
audio.addEventListener("pause", () => showState(current, false));
audio.addEventListener("ended", () => {
  current.at = 0;
  paint(current);
});
function follow() {
  if (audio.paused) return;
  current.at = audio.currentTime;
  paint(current);
  requestAnimationFrame(follow);
}

function remove(note) {
  const index = notes.indexOf(note);
  if (current === note) audio.pause();
  notes.splice(index, 1);
  note.el.remove();
  if (removed) URL.revokeObjectURL(removed.note.url);
  removed = { note, index };
  $("gone").textContent = `${note.name} deleted`;
  $("undo").hidden = false;
  $("none").hidden = notes.length > 0;
  $("back").focus();
}
$("back").addEventListener("click", () => {
  const { note, index } = removed;
  removed = null;
  $("undo").hidden = true;
  addNote(note, index);
  note.el.querySelector(".play").focus();
});

/* Recording */
let recording = null;
let count = 0;
async function start() {
  $("message").textContent = "";
  $("record").disabled = true;
  try {
    if (!navigator.mediaDevices || !globalThis.MediaRecorder) throw new DOMException("", "NotFoundError");
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    context ??= new AudioContext();
    await context.resume();
    const analyser = new AnalyserNode(context, { fftSize: 1024 });
    const input = new MediaStreamAudioSourceNode(context, { mediaStream: stream });
    input.connect(analyser);
    // Safari records MP4 and the others WebM. The browser picks what it can also play.
    const recorder = new MediaRecorder(stream);
    const parts = [];
    recorder.addEventListener("dataavailable", ({ data }) => parts.push(data));
    recorder.addEventListener("stop", () => finish(new Blob(parts, { type: recorder.mimeType })));
    recording = { stream, analyser, input, recorder, began: performance.now(), bars: Array(BARS).fill(0) };
    recorder.start();
    $("record").textContent = "Stop";
    $("record").setAttribute("aria-pressed", "true");
    meter();
  } catch (error) {
    $("message").textContent = error.name === "NotAllowedError"
      ? "The microphone is blocked. Allow it in the browser’s site settings, then try again."
      : "No microphone found. You can still play the example.";
  }
  $("record").disabled = false;
}
function stop() {
  recording.recorder.stop();
  recording.stream.getTracks().forEach((track) => track.stop());
  recording.input.disconnect();
  $("record").textContent = "Record";
  $("record").setAttribute("aria-pressed", "false");
}
async function finish(blob) {
  recording = null;
  $("time").textContent = "0:00";
  paintBars($("meter"), Array(BARS).fill(0));
  try {
    // MediaRecorder leaves the length out of the file, so take it from the sound itself
    const buffer = await context.decodeAudioData(await blob.arrayBuffer());
    count += 1;
    addNote({ name: `Note ${count}`, url: URL.createObjectURL(blob), length: buffer.duration, bars: measure(buffer) });
    $("status").textContent = `Note ${count} saved, ${clock(buffer.duration)}`;
  } catch {
    $("message").textContent = "That was too short to keep. Hold on a little longer next time.";
  }
}
let lastBar = 0;
function meter(now = performance.now()) {
  if (!recording) return;
  const { analyser, bars, began } = recording;
  if (now - lastBar > 60) {
    lastBar = now;
    const wave = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(wave);
    bars.push(Math.min(1, Math.sqrt(wave.reduce((sum, n) => sum + n * n, 0) / wave.length) * 4));
    bars.shift();
    paintBars($("meter"), bars);
    $("time").textContent = clock((now - began) / 1000);
    if (now - began > 300_000) return stop(); // Five minutes is plenty
  }
  requestAnimationFrame(meter);
}
$("record").addEventListener("click", () => (recording ? stop() : start()));

/* An example, so there is something to play before you record. A doorbell. */
async function makeExample() {
  const rate = 22_050;
  const length = 4.5;
  const room = new OfflineAudioContext(1, rate * length, rate);
  for (const [note, at] of [[659, 0], [523, 0.55], [587, 1.1], [392, 1.65], [392, 2.4], [587, 2.7], [659, 3], [523, 3.3]]) {
    for (const [times, loud] of [[1, 0.35], [2.76, 0.09], [5.4, 0.04]]) {
      const tone = new OscillatorNode(room, { frequency: note * times });
      const shape = new GainNode(room, { gain: 0 });
      shape.gain.setValueAtTime(loud, at);
      shape.gain.exponentialRampToValueAtTime(0.0005, at + 1.2);
      tone.connect(shape).connect(room.destination);
      tone.start(at);
    }
  }
  const buffer = await room.startRendering();
  const data = buffer.getChannelData(0);
  // A WAV file is a short header and then the samples
  const view = new DataView(new ArrayBuffer(44 + data.length * 2));
  const text = (at, string) => [...string].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + data.length * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, data.length * 2, true);
  data.forEach((sample, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 32_767, true));
  addNote({ name: "Doorbell, an example", url: URL.createObjectURL(new Blob([view], { type: "audio/wav" })), length, bars: measure(buffer) });
}
new ResizeObserver(() => {
  if (!recording) paintBars($("meter"), Array(BARS).fill(0));
}).observe($("meter"));
new MutationObserver(() => {
  notes.forEach(paint);
  if (!recording) paintBars($("meter"), Array(BARS).fill(0));
}).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
makeExample();
