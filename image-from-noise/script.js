import { photos } from "../shared/photos.js";
import { fitCanvas, FULL_SCREEN, makeProgram, NOISE } from "../shared/gl.js";

const $ = (id) => document.getElementById(id);
const STEPS = 30;
const TIME = 5200;
const still = matchMedia("(prefers-reduced-motion: reduce)");
const picks = ["erg-chech", "etna", "carina", "bahamas", "lena-delta", "aurora", "crab", "lop-nur"].map((id) => photos.find((photo) => photo.id === id));
let photo = picks[0];
let frame = 0;
let seed = 3;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D photo;
uniform vec2 crop;
uniform float t, time, seed;
${NOISE}
vec3 look(vec2 p, float blur) {
  return textureLod(photo, (vec2(p.x, 1.0 - p.y) - 0.5) * crop + 0.5, blur).rgb;
}
void main() {
  if (t >= 1.0) { color = vec4(look(uv, 0.0), 1.0); return; }
  // Blocks halve in size four times on the way to the photo
  float wide = pow(2.0, 3.0 + floor(t * 4.6));
  vec2 cell = floor(uv * wide);
  // Each block has its own moment, spread by slow noise so they settle in patches
  float turn = noise(cell / wide * 5.0 + seed) * 0.7 + hash(cell + seed) * 0.3;
  float local = clamp(t * 1.55 - turn * 0.55, 0.0, 1.0);
  vec2 middle = (cell + 0.5) / wide;
  vec3 block = look(middle, 9.0 - log2(wide));
  vec3 sharp = look(uv, 6.0 * (1.0 - local));
  vec3 rand = vec3(hash(cell + seed + floor(time * 7.0)), hash(cell * 1.7 + seed + floor(time * 7.0 + 0.33)), hash(cell * 2.3 + seed + floor(time * 7.0 + 0.66)));
  vec3 cloud = 0.5 + 0.5 * cos(6.2831 * (noise(uv * 2.5 + time * 0.25 + seed) + vec3(0.0, 0.18, 0.4)));
  vec3 start = mix(cloud, rand, 0.45);
  vec3 c = mix(start, block, smoothstep(0.02, 0.55, local));
  c = mix(c, sharp, smoothstep(0.5, 0.95, local));
  float grain = hash(floor(uv * 260.0) + fract(time) * 91.0) - 0.5;
  color = vec4(c + grain * 0.42 * (1.0 - local) * (1.0 - local), 1.0);
}`;

const gl = $("view").getContext("webgl2", { antialias: false });
let shader = null;
if (gl) {
  shader = makeProgram(gl, FULL_SCREEN, FRAGMENT);
  gl.useProgram(shader.program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
} else {
  // Without WebGL the photo itself blurs in
  $("view").hidden = true;
  $("plain").hidden = false;
}

let ready = Promise.resolve();
function load() {
  const wanted = photo;
  const image = new Image();
  image.src = photo.src;
  ready = image.decode().then(() => {
    if (wanted !== photo) return;
    if (!gl) return ($("plain").src = photo.src);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const ratio = image.width / image.height;
    gl.uniform2f(shader.at("crop"), Math.min(1, 1 / ratio), Math.min(1, ratio));
    draw();
  });
}

let t = 0;
function draw(time = 1) {
  if (!gl) {
    $("plain").style.filter = `blur(${(1 - t) * 40}px)`;
    return;
  }
  fitCanvas($("view"));
  gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
  gl.uniform1f(shader.at("t"), t);
  gl.uniform1f(shader.at("time"), time);
  gl.uniform1f(shader.at("seed"), seed);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function setStep(value, fromSlider) {
  t = value;
  const step = Math.floor(t * STEPS);
  if (!fromSlider) $("step").value = step;
  $("said").textContent = `${step} of ${STEPS}`;
  $("step").setAttribute("aria-valuetext", `${step} of ${STEPS}`);
  const label = t >= 1 ? photo.alt : t > 0 ? `${photo.title}, partly formed` : "Noise";
  $("view").setAttribute("aria-label", label);
  $("plain").alt = label;
}
function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
  $("start").textContent = "Start";
}
async function start() {
  stop();
  await ready;
  seed = Math.random() * 50;
  $("start").textContent = "Stop";
  const from = performance.now();
  const tick = (now) => {
    const passed = still.matches ? 1 : Math.min(1, Math.max(0, now - from) / TIME);
    setStep(passed);
    draw(now / 1000);
    if (passed < 1) frame = requestAnimationFrame(tick);
    else {
      stop();
      $("status").textContent = `Done. ${photo.alt}`;
    }
  };
  frame = requestAnimationFrame(tick);
}
$("start").addEventListener("click", () => (frame ? stop() : start()));
$("step").addEventListener("input", () => {
  stop();
  setStep(Number($("step").value) / STEPS, true);
  draw(1 + t * 3);
});
for (const item of picks) {
  const label = document.createElement("label");
  label.innerHTML = `<input type="radio" name="photo" value="${item.id}"><img src="${item.src}" alt="" loading="lazy">`;
  const input = label.firstChild;
  input.ariaLabel = item.title;
  input.checked = item === photo;
  input.addEventListener("change", () => {
    photo = item;
    load();
    start();
  });
  $("picks").append(label);
}
new ResizeObserver(() => frame || draw()).observe($("view"));
load();
ready.then(start);
