import { FULL_SCREEN, fitCanvas, makeProgram } from "../shared/gl.js";

const $ = (id) => document.getElementById(id);
const field = $("field");
const canvas = $("canvas");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const MOST = 8;
const SETS = [
  ["#0b3954", "#087e8b", "#bfd7ea", "#ff5a5f", "#f7c59f"],
  ["#2d1e2f", "#a4303f", "#f2b880", "#fff4ec", "#4f6d7a"],
  ["#073b3a", "#0b6e4f", "#08a045", "#f4e04d", "#f9f7f3"],
  ["#231651", "#4dccbd", "#2374ab", "#ff8484", "#d6fff6"],
];
let points = [[0.12, 0.16], [0.42, 0.78], [0.82, 0.2], [0.88, 0.82], [0.5, 0.36]].map(([x, y], i) => ({ x, y, colour: SETS[0][i] }));
let chosen = points[3];
let set = 0;

const gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true });
const paint = gl && makeProgram(gl, FULL_SCREEN, `#version 300 es
precision highp float;
uniform vec2 size;
uniform vec3 spot[${MOST}];
uniform vec3 lab[${MOST}];
uniform int count;
uniform float sharp, grain, shape;
out vec4 colour;
float noise(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 at = vec2(gl_FragCoord.x / size.x, 1.0 - gl_FragCoord.y / size.y);
  vec3 sum = vec3(0.0);
  float all = 0.0;
  for (int i = 0; i < count; i++) {
    vec2 away = (at - spot[i].xy) * vec2(shape, 1.0);
    // Every point pulls on every pixel, and the pull fades with distance
    float pull = 1.0 / pow(dot(away, away) + 0.0025, sharp);
    sum += lab[i] * pull;
    all += pull;
  }
  // Mixed in OKLab, so blue and yellow pass through green instead of grey
  vec3 c = sum / all;
  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  vec3 rgb = vec3(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);
  rgb = clamp(rgb, 0.0, 1.0);
  rgb = mix(rgb * 12.92, 1.055 * pow(rgb, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, rgb));
  // A little noise also hides the bands that smooth colour shows on some screens
  rgb += (noise(gl_FragCoord.xy) - 0.5) * (grain * 0.22 + 0.006);
  colour = vec4(rgb, 1.0);
}`);
function toLab(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const value = parseInt(hex.slice(i, i + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
let queued = 0;
const draw = () => (queued ||= requestAnimationFrame(() => {
  queued = 0;
  render();
}));
function render() {
  for (const point of points) {
    point.el.style.setProperty("--x", point.x);
    point.el.style.setProperty("--y", point.y);
    point.el.style.setProperty("--own", point.colour);
  }
  $("soft-now").textContent = `${$("soft").value}%`;
  $("grain-now").textContent = `${$("grain").value}%`;
  if (!gl) {
    field.style.background = `${points.slice(1).map(({ x, y, colour }) => `radial-gradient(circle at ${x * 100}% ${y * 100}%, ${colour}, transparent 55%)`).join(", ")}, ${points[0].colour}`;
    return;
  }
  fitCanvas(canvas, 2);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.useProgram(paint.program);
  gl.uniform2f(paint.at("size"), canvas.width, canvas.height);
  gl.uniform1f(paint.at("shape"), canvas.width / canvas.height);
  gl.uniform1i(paint.at("count"), points.length);
  gl.uniform1f(paint.at("sharp"), 3.2 - $("soft").value * 0.024);
  gl.uniform1f(paint.at("grain"), $("grain").value / 100);
  const spots = new Float32Array(MOST * 3);
  const labs = new Float32Array(MOST * 3);
  points.forEach(({ x, y, colour }, i) => {
    spots.set([x, y, 0], i * 3);
    labs.set(toLab(colour), i * 3);
  });
  gl.uniform3fv(paint.at("spot[0]"), spots);
  gl.uniform3fv(paint.at("lab[0]"), labs);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function choose(point) {
  chosen = point;
  $("colour").value = point.colour;
  points.forEach((item, i) => {
    item.el.ariaPressed = String(item === point);
    item.el.ariaLabel = `Point ${i + 1}, ${item.colour}, ${Math.round(item.x * 100)}% across, ${Math.round(item.y * 100)}% down`;
  });
  $("add").disabled = points.length === MOST;
  $("remove").disabled = points.length <= 2;
}
function mount(point) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = "point";
  point.el = el;
  let offset = null;
  const move = (x, y) => {
    point.x = Math.min(1, Math.max(0, x));
    point.y = Math.min(1, Math.max(0, y));
    draw();
  };
  el.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    el.setPointerCapture(event.pointerId);
    const rect = field.getBoundingClientRect();
    offset = [event.clientX - rect.x - point.x * rect.width, event.clientY - rect.y - point.y * rect.height];
    choose(point);
  });
  el.addEventListener("pointermove", (event) => {
    if (!offset) return;
    const rect = field.getBoundingClientRect();
    move((event.clientX - rect.x - offset[0]) / rect.width, (event.clientY - rect.y - offset[1]) / rect.height);
  });
  for (const type of ["pointerup", "pointercancel"]) {
    el.addEventListener(type, () => {
      offset = null;
      choose(point);
    });
  }
  el.addEventListener("focus", () => choose(point));
  el.addEventListener("keydown", (event) => {
    const step = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[event.key];
    if (step) {
      event.preventDefault();
      const size = event.shiftKey ? 0.1 : 0.02;
      move(point.x + step[0] * size, point.y + step[1] * size);
      choose(point);
    } else if ((event.key === "Delete" || event.key === "Backspace") && !$("remove").disabled) $("remove").click();
  });
  field.append(el);
}
$("colour").addEventListener("input", () => {
  chosen.colour = $("colour").value;
  choose(chosen);
  draw();
});
$("soft").addEventListener("input", draw);
$("grain").addEventListener("input", draw);
$("add").addEventListener("click", () => {
  // The new point goes to the emptiest of a few random places
  const far = ([x, y]) => Math.min(...points.map((point) => Math.hypot(point.x - x, point.y - y)));
  const [x, y] = Array.from({ length: 24 }, () => [0.1 + Math.random() * 0.8, 0.1 + Math.random() * 0.8]).sort((a, b) => far(b) - far(a))[0];
  const point = { x, y, colour: SETS[(set + 1) % SETS.length][points.length % 5] };
  points.push(point);
  mount(point);
  choose(point);
  draw();
  $("status").textContent = `${points.length} points`;
});
$("remove").addEventListener("click", () => {
  const index = points.indexOf(chosen);
  chosen.el.remove();
  points.splice(index, 1);
  choose(points[Math.min(index, points.length - 1)]);
  chosen.el.focus();
  draw();
  $("status").textContent = `${points.length} points`;
});
const mix = (a, b, t) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("")}`;
let run = 0;
$("shuffle").addEventListener("click", () => {
  set = (set + 1) % SETS.length;
  const own = ++run;
  const goals = points.map((point, i) => ({ point, from: { ...point }, x: 0.06 + Math.random() * 0.88, y: 0.06 + Math.random() * 0.88, colour: SETS[set][i % 5] }));
  const begin = performance.now();
  const step = (now) => {
    if (own !== run) return;
    const time = still.matches ? 1 : Math.min(1, Math.max(0, now - begin) / 1100);
    const eased = 1 - (1 - time) ** 4;
    for (const { point, from, x, y, colour } of goals) Object.assign(point, { x: from.x + (x - from.x) * eased, y: from.y + (y - from.y) * eased, colour: mix(from.colour, colour, eased) });
    render();
    if (time < 1) requestAnimationFrame(step);
    else choose(chosen);
  };
  requestAnimationFrame(step);
});
field.addEventListener("pointerdown", () => (run += 1), true);
$("save").hidden = !gl;
$("save").addEventListener("click", () => {
  render();
  canvas.toBlob((blob) => {
    const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "gradient.png" });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
});
points.forEach(mount);
choose(chosen);
new ResizeObserver(draw).observe(field);
