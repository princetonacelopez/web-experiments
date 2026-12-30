import { fitCanvas, FULL_SCREEN, makeProgram, NOISE } from "../shared/gl.js";

const $ = (id) => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)");
const QUIET = 0.018;
let context = null;
let analyser = null;
let state = "idle";
let session = null;

/* The shape */
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform float time, level, busy;
${NOISE}
float cloud(vec2 p) { return noise(p) * 0.74 + noise(p * 2.1 + 7.3) * 0.26; }
void main() {
  vec2 p = uv * 2.0 - 1.0;
  float r = length(p);
  vec2 way = p / max(r, 0.001);
  // The outline swells with the sound and is never quite round
  float edge = 0.60 + level * 0.2 + (noise(way * 1.6 + time * 0.5) - 0.5) * (0.07 + level * 0.32) + sin(time * 1.3) * 0.008;
  float inside = 1.0 - smoothstep(edge - 0.012, edge + 0.012, r);
  float depth = sqrt(max(0.0, 1.0 - (r / edge) * (r / edge)));
  vec2 q = p * (0.95 - depth * 0.3) / edge;
  float turn = busy * time * 1.6;
  q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * q;
  vec2 flow = vec2(cloud(q + vec2(time * 0.16, 3.0)), cloud(q + vec2(9.0, -time * 0.13)));
  float a = cloud(q * 1.1 + flow * (1.6 + level) + time * 0.06);
  float b = cloud(q * 1.2 - flow * 1.5 + vec2(4.0, time * 0.1));
  vec3 c = mix(vec3(0.98, 0.42, 0.18), vec3(0.95, 0.36, 0.56), smoothstep(0.3, 0.68, a));
  c = mix(c, vec3(0.20, 0.36, 0.86), smoothstep(0.42, 0.86, b) * 0.9);
  c = mix(c, vec3(1.0, 0.86, 0.66), smoothstep(0.56, 0.86, a * 0.6 + (p.y + 0.6) * 0.28 + level * 0.2));
  c *= 0.86 + 0.2 * depth;
  color = vec4(c, 1.0) * inside;
}`;
const gl = $("view").getContext("webgl2", { alpha: true });
let shader = null;
if (gl) {
  shader = makeProgram(gl, FULL_SCREEN, FRAGMENT);
  gl.useProgram(shader.program);
} else {
  $("view").hidden = true;
  $("orb").classList.add("is-plain");
}

let level = 0;
let busy = 0;
let clock = 0;
let last = 0;
const samples = new Float32Array(1024);
function loudness() {
  if (!analyser || (state !== "listening" && state !== "speaking")) return 0;
  analyser.getFloatTimeDomainData(samples);
  return Math.sqrt(samples.reduce((sum, n) => sum + n * n, 0) / samples.length);
}
function draw(now) {
  const passed = Math.min(0.05, (now - last) / 1000);
  last = now;
  const loud = loudness();
  const goal = Math.min(1, loud * 5);
  // Rises fast and falls slowly, like a meter
  level += (goal - level) * (goal > level ? 0.35 : 0.1);
  busy += ((state === "thinking" ? 1 : 0) - busy) * 0.08;
  clock += passed * (still.matches ? 0.12 : 1 + level * 1.6);
  if (gl) {
    fitCanvas($("view"));
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform1f(shader.at("time"), clock);
    gl.uniform1f(shader.at("level"), still.matches ? level * 0.35 : level);
    gl.uniform1f(shader.at("busy"), still.matches ? 0 : busy);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  } else $("orb").style.setProperty("--level", level.toFixed(3));
  session?.listen?.(loud, now);
  if (!document.hidden) requestAnimationFrame(draw);
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop("Press the shape and say something");
  else requestAnimationFrame(draw);
});
requestAnimationFrame(draw);

/* Listening and answering */
function set(next, text) {
  state = next;
  $("said").textContent = text;
  $("orb").ariaLabel = { idle: "Start talking", listening: "Stop and hear it back" }[next] ?? "Stop";
}
async function wake() {
  context ??= new AudioContext();
  await context.resume();
  analyser ??= new AnalyserNode(context, { fftSize: 1024 });
}
function stop(text) {
  session?.end();
  session = null;
  set("idle", text);
}
async function listen() {
  const own = session = { end() {} };
  set("starting", "Asking for the microphone");
  let stream;
  try {
    if (!navigator.mediaDevices || !globalThis.MediaRecorder) throw new DOMException("", "NotFoundError");
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    await wake();
  } catch (error) {
    if (session === own) {
      stop(error.name === "NotAllowedError"
        ? "The microphone is blocked. Allow it in the site settings, or play the example."
        : "No microphone found. You can still play the example.");
    }
    return;
  }
  const release = () => stream.getTracks().forEach((track) => track.stop());
  if (session !== own) return release();
  const input = new MediaStreamAudioSourceNode(context, { mediaStream: stream });
  input.connect(analyser);
  const recorder = new MediaRecorder(stream);
  const parts = [];
  recorder.addEventListener("dataavailable", ({ data }) => parts.push(data));
  recorder.addEventListener("stop", async () => {
    release();
    input.disconnect();
    if (session !== own) return;
    own.listen = null;
    try {
      const sound = await context.decodeAudioData(await new Blob(parts, { type: recorder.mimeType }).arrayBuffer());
      await new Promise((resolve) => setTimeout(resolve, 900));
      if (session === own) speak(sound, 1.35, "Repeating you");
    } catch {
      if (session === own) stop("That was too short. Try a few words.");
    }
  });
  const began = performance.now();
  let heard = 0;
  own.end = () => recorder.state === "recording" && recorder.stop();
  own.answer = () => {
    set("thinking", "One moment");
    recorder.stop();
  };
  // Answer after a second of quiet, once something has been said
  own.listen = (loud, now) => {
    if (loud > QUIET) heard = now;
    if (heard ? now - heard > 1100 || now - began > 20_000 : false) own.answer();
    else if (!heard && now - began > 8000) stop("I didn’t hear anything. Press and try again.");
  };
  recorder.start();
  set("listening", "Listening. Stop talking and I’ll repeat it.");
}
function speak(sound, rate, text) {
  const own = session = {};
  const source = new AudioBufferSourceNode(context, { buffer: sound, playbackRate: rate });
  source.connect(analyser);
  source.connect(context.destination);
  own.end = () => {
    source.onended = null;
    source.stop();
    source.disconnect();
  };
  source.onended = () => {
    source.disconnect();
    if (session === own) {
      session = null;
      set("idle", "Press the shape and say something else");
    }
  };
  set("speaking", text);
  source.start();
}
$("orb").addEventListener("click", () => {
  if (state === "idle") listen();
  else if (state === "listening") session.answer();
  else stop("Stopped. Press to talk again.");
});

/** A hummed line with vowel shapes, so there is something to watch without a microphone. */
async function hum() {
  const room = new OfflineAudioContext(1, 24_000 * 4.6, 24_000);
  const out = new GainNode(room, { gain: 0.9 });
  out.connect(room.destination);
  let at = 0.1;
  for (const [pitch, length, first, second] of [[196, 0.28, 700, 1200], [220, 0.22, 400, 2000], [262, 0.42, 500, 900], [233, 0.2, 700, 1200], [196, 0.55, 350, 2200], [175, 0.24, 600, 1000], [196, 0.24, 450, 1900], [220, 0.3, 700, 1200], [147, 0.75, 500, 850]]) {
    const voice = new OscillatorNode(room, { type: "sawtooth", frequency: pitch });
    voice.frequency.linearRampToValueAtTime(pitch * 0.94, at + length);
    const shape = new GainNode(room, { gain: 0 });
    shape.gain.setValueAtTime(0, at);
    shape.gain.linearRampToValueAtTime(0.5, at + 0.05);
    shape.gain.setTargetAtTime(0, at + length * 0.7, length * 0.14);
    for (const frequency of [first, second]) {
      const band = new BiquadFilterNode(room, { type: "bandpass", frequency, Q: 6 });
      voice.connect(band).connect(shape);
    }
    shape.connect(out);
    voice.start(at);
    voice.stop(at + length * 1.6);
    at += length + 0.12;
  }
  return room.startRendering();
}
$("example").addEventListener("click", async () => {
  if (state !== "idle") stop("");
  await wake();
  speak(await hum(), 1, "Playing an example");
});
