import { fitCanvas, makeProgram } from "../shared/gl.js";
import { lookFrom, makeLantern, perspective, times } from "./lantern.js";
const $ = (id) => document.getElementById(id);
const canvas = $("canvas");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const NIGHT = [0.03, 0.035, 0.085];
const PAPERS = [["#ff3d3d", "#ffd23e"], ["#ff8a1f", "#fff0c2"], ["#2fb56b", "#ffe14a"], ["#3b7bff", "#a8f0ff"], ["#e0409a", "#ffc2dd"], ["#8a4dff", "#ffb84d"]];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/* Where they hang: the same field every time */
let seed = 11;
const chance = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const lanterns = [];
for (let tries = 0; lanterns.length < 72 && tries < 9000; tries++) {
  const around = chance() * Math.PI * 2, far = 4.5 + chance() ** 1.1 * 13, size = 0.55 + chance() * 0.55;
  const at = [Math.sin(around) * far, 1.9 + chance() * (1.6 + far * 0.34), -Math.cos(around) * far];
  if (lanterns.some((other) => Math.hypot(...at.map((v, i) => v - other.at[i])) < 2.3)) continue;
  // Each one roughly faces the middle, where you stand
  lanterns.push({ at, size, turn: -around + (chance() - 0.5) * 0.9, paper: PAPERS[Math.floor(chance() * PAPERS.length)].map(rgb), phase: chance() * 6.28, isOn: false, lit: 0 });
}
const near = lanterns.map((a) => lanterns.map((b, i) => [Math.hypot(...a.at.map((v, n) => v - b.at[n])), i]).filter(([far, i]) => far < 8 && lanterns[i] !== a).sort((x, y) => x[0] - y[0]).slice(0, 4).map(([, i]) => i));

const count = () => {
  const lit = lanterns.filter((item) => item.isOn).length;
  $("count").textContent = `${lit} of ${lanterns.length} lit`;
  $("out").disabled = !lit;
};
let round = 0;
function light(i, mine = round) {
  if (mine !== round || lanterns[i].isOn) return;
  lanterns[i].isOn = true;
  count();
  wake();
  // The light is passed on to the ones hanging close by
  near[i].forEach((n, k) => setTimeout(() => light(n, mine), calm.matches ? 0 : 420 + k * 130));
}
function touch(i) {
  if (i < 0) return false;
  if (lanterns[i].isOn) {
    lanterns[i].isOn = false;
    count();
    wake();
    $("said").textContent = "One lantern put out";
  } else {
    light(i);
    $("said").textContent = "Lit. The light is spreading to the lanterns close by";
  }
  return true;
}
$("out").addEventListener("click", () => {
  round++; // Stops any light still on its way
  for (const item of lanterns) item.isOn = false;
  count();
  wake();
  $("said").textContent = "All the lanterns are out";
});

/** The lantern closest to a line of sight, or -1. */
function along(from, way, world = 1) {
  let best = -1, least = Infinity;
  for (const [i, { at, size }] of lanterns.entries()) {
    const to = at.map((v, n) => v * world - from[n]), far = to.reduce((sum, v, n) => sum + v * way[n], 0);
    if (far < 0) continue;
    const off = Math.hypot(...to.map((v, n) => v - way[n] * far)) / (size * world);
    if (off < 1.25 && far < least) [best, least] = [i, far];
  }
  return best;
}

/* Drawing */
const HEAD = `#version 300 es
precision highp float;
uniform mat4 camera;
uniform vec3 eye;
uniform float time, flip, world;
layout(location=3) in vec4 spot;   // where, and how big
layout(location=4) in vec4 swing;  // which way it faces, its own rhythm, how lit it is
layout(location=5) in vec3 paperA;
layout(location=6) in vec3 paperB;
vec3 set(vec3 p) {
  p.y *= flip;
  // Water is never quite still, so the reflection wavers
  if (flip < 0.0) p.x += sin(p.y * 5.0 + time * 1.3 + p.z) * 0.05;
  return p;
}`;
const LANTERN = [`${HEAD}
layout(location=0) in vec3 corner;
layout(location=1) in vec3 facing;
layout(location=2) in float part;
out vec3 colour;
void main() {
  float turn = swing.x + sin(time * 0.5 + swing.y) * 0.22, lit = swing.z;
  mat2 around = mat2(cos(turn), -sin(turn), sin(turn), cos(turn));
  vec3 p = corner * spot.w, n = facing;
  p.xz = around * p.xz;
  n.xz = around * n.xz;
  p.x += sin(time * 0.7 + swing.y) * 0.06 * (1.0 - clamp(p.y / 8.0, 0.0, 1.0));
  p = (p + spot.xyz) * world;
  vec3 paper = part < 0.5 ? paperA : part < 1.5 ? paperB : part < 2.5 ? paperB : part < 3.5 ? paperA : vec3(0.1, 0.1, 0.14);
  float shape = 0.55 + 0.45 * abs(dot(normalize(n), normalize(eye - p)));
  // Paper glows from inside: brightest near the lamp in the middle
  float lamp = part < 1.5 ? exp(-dot(corner, corner) * 1.5) : 0.0;
  vec3 dark = paper * shape * vec3(0.24, 0.25, 0.36);
  vec3 bright = paper * (0.55 + 0.6 * shape) + vec3(1.0, 0.82, 0.5) * lamp * 0.7;
  colour = part > 3.5 ? paper * 0.6 : mix(dark, bright, lit * (part > 1.5 ? 0.75 : 1.0));
  float haze = exp(-distance(eye, p) / world * 0.035);
  colour = mix(vec3(${NIGHT}), colour, haze);
  if (flip < 0.0) colour *= 0.5;
  gl_Position = camera * vec4(set(p), 1.0);
}`, `#version 300 es
precision highp float;
in vec3 colour;
out vec4 paint;
void main() { paint = vec4(colour, 1.0); }`];
const GLOW = [`${HEAD}
uniform vec3 right, up;
out vec2 at;
out vec3 colour;
void main() {
  at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vec3 middle = set(spot.xyz * world);
  float haze = exp(-distance(eye, spot.xyz * world) / world * 0.05);
  colour = mix(paperA, paperB, 0.4) * swing.z * haze * (flip < 0.0 ? 0.16 : 0.42);
  gl_Position = camera * vec4(middle + (right * at.x + up * at.y) * spot.w * 3.0 * world, 1.0);
}`, `#version 300 es
precision highp float;
in vec2 at;
in vec3 colour;
out vec4 paint;
void main() {
  float r = length(at), soft = pow(max(0.0, 1.0 - r), 2.4);
  paint = vec4(colour * soft, 0.0);
}`];
const PLAIN = [`#version 300 es
precision highp float;
uniform mat4 camera;
layout(location=0) in vec4 corner; // and how bright
out float strong;
void main() {
  strong = corner.w;
  gl_PointSize = 1.0 + corner.w * 2.0;
  gl_Position = camera * vec4(corner.xyz, 1.0);
}`, `#version 300 es
precision highp float;
uniform vec4 tint;
in float strong;
out vec4 paint;
void main() { paint = tint * strong; }`];

const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
let kit = null;
function build() {
  const lantern = makeProgram(gl, ...LANTERN), glow = makeProgram(gl, ...GLOW), plain = makeProgram(gl, ...PLAIN);
  const shape = makeLantern(), corners = shape.length / 7;
  const each = new Float32Array(lanterns.length * 14), eachBuffer = gl.createBuffer();
  lanterns.forEach(({ at, size, turn, phase, paper }, i) => each.set([...at, size, turn, phase, 0, 0, ...paper[0], ...paper[1]], i * 14));
  gl.bindBuffer(gl.ARRAY_BUFFER, eachBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, each, gl.DYNAMIC_DRAW);
  const instances = () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, eachBuffer);
    for (const [where, long, from] of [[3, 4, 0], [4, 4, 4], [5, 3, 8], [6, 3, 11]]) {
      gl.enableVertexAttribArray(where);
      gl.vertexAttribPointer(where, long, gl.FLOAT, false, 56, from * 4);
      gl.vertexAttribDivisor(where, 1);
    }
  };
  const lanternArray = gl.createVertexArray();
  gl.bindVertexArray(lanternArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, shape, gl.STATIC_DRAW);
  for (const [where, long, from] of [[0, 3, 0], [1, 3, 3], [2, 1, 6]]) {
    gl.enableVertexAttribArray(where);
    gl.vertexAttribPointer(where, long, gl.FLOAT, false, 28, from * 4);
  }
  instances();
  const glowArray = gl.createVertexArray();
  gl.bindVertexArray(glowArray);
  instances();
  const fill = (data, use) => {
    const array = gl.createVertexArray(), buffer = gl.createBuffer();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), use);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    return { array, buffer };
  };
  const sky = [];
  for (let i = 0; i < 700; i++) {
    const a = chance() * 6.283, y = chance() * 0.98 + 0.02, r = Math.sqrt(1 - y * y);
    sky.push(Math.sin(a) * r * 60, y * 60, Math.cos(a) * r * 60, 0.15 + chance() ** 4 * 0.85);
  }
  const water = [[-70, -70], [70, -70], [-70, 70], [70, 70]].flatMap(([x, z]) => [x, 0, z, 1]);
  gl.bindVertexArray(null);
  return { lantern, glow, plain, corners, each, eachBuffer, lanternArray, glowArray, sky: fill(sky, gl.STATIC_DRAW), water: fill(water, gl.STATIC_DRAW), beam: fill(new Array(8).fill(0), gl.DYNAMIC_DRAW) };
}

/** One eye’s view. world shrinks the field to fit a room. */
function draw(camera, eye, right, up, { world = 1, isRoom = false, beams = [] } = {}) {
  const { lantern, glow, plain } = kit, now = calm.matches ? 0 : clock;
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const set = ({ program, at }, flip) => {
    gl.useProgram(program);
    gl.uniformMatrix4fv(at("camera"), false, camera);
    gl.uniform3fv(at("eye"), eye);
    gl.uniform1f(at("time"), now);
    gl.uniform1f(at("flip"), flip);
    gl.uniform1f(at("world"), world);
  };
  const field = (flip) => {
    set(lantern, flip);
    gl.bindVertexArray(kit.lanternArray);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, kit.corners, lanterns.length);
    set(glow, flip);
    gl.uniform3fv(glow.at("right"), right);
    gl.uniform3fv(glow.at("up"), up);
    gl.depthMask(false);
    gl.bindVertexArray(kit.glowArray);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lanterns.length);
    gl.depthMask(true);
  };
  const flat = (tint, { array }, mode, corners) => {
    gl.useProgram(plain.program);
    gl.uniformMatrix4fv(plain.at("camera"), false, camera);
    gl.uniform4fv(plain.at("tint"), tint);
    gl.bindVertexArray(array);
    gl.drawArrays(mode, 0, corners);
  };
  if (!isRoom) {
    flat([0.8, 0.85, 1, 0], kit.sky, gl.POINTS, 700);
    // The field upside down under the water, then a dark film over it
    field(-1);
    flat([...NIGHT.map((v) => v * 0.55), 0.55], kit.water, gl.TRIANGLE_STRIP, 4);
  }
  field(1);
  for (const [from, to] of beams) {
    gl.bindBuffer(gl.ARRAY_BUFFER, kit.beam.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([...from, 0.8, ...to, 0]));
    flat([1, 1, 1, 1], kit.beam, gl.LINES, 2);
  }
}

let clock = 0, before = 0;
/** Moves time on, and eases each lamp up or down. Returns true while anything still changes. */
function advance(now) {
  const gone = Math.min(0.05, Math.max(0, (now - before) / 1000));
  before = now;
  clock += gone;
  let isBusy = false;
  lanterns.forEach((item, i) => {
    const to = item.isOn ? 1 : 0, left = to - item.lit;
    item.lit = calm.matches || Math.abs(left) < 0.004 ? to : item.lit + left * (1 - Math.exp(-gone * 5));
    isBusy ||= item.lit !== to;
    // A lamp breathes a little once it is lit
    kit.each[i * 14 + 6] = item.lit * (calm.matches ? 1 : 0.93 + 0.07 * Math.sin(clock * 2.1 + item.phase * 3));
  });
  gl.bindBuffer(gl.ARRAY_BUFFER, kit.eachBuffer);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, kit.each);
  return isBusy || !calm.matches;
}

/* On the page: stand in the middle and look around */
const EYE = [0, 1.6, 0];
let yaw = 0, pitch = 0.16, toYaw = 0, toPitch = 0.16, fov = 1.05, frame = 0, session = null, isSeen = true;
const rays = () => {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  return { right: [cy, 0, sy], up: [sy * sp, cp, -cy * sp], ahead: [sy * cp, sp, -cy * cp] };
};
function paint(now) {
  frame = 0;
  if (session || !kit || !isSeen) return;
  const isBusy = advance(now), ease = calm.matches ? 1 : 0.22;
  yaw += (toYaw - yaw) * ease;
  pitch += (toPitch - pitch) * ease;
  fitCanvas(canvas);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(...NIGHT, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const { right, up } = rays(), aspect = canvas.width / canvas.height;
  draw(times(perspective(aspect < 1 ? fov * 1.25 : fov, aspect, 0.1, 120), lookFrom(EYE, yaw, pitch)), EYE, right, up);
  if (isBusy || Math.abs(toYaw - yaw) + Math.abs(toPitch - pitch) > 0.0005) wake();
}
const wake = () => frame ||= session ? 0 : requestAnimationFrame(paint);
function look(dx, dy) {
  toYaw += dx;
  toPitch = Math.min(1.35, Math.max(-0.9, toPitch + dy));
  wake();
}
const pickAt = (x, y) => {
  const aspect = canvas.clientWidth / canvas.clientHeight, half = Math.tan((aspect < 1 ? fov * 1.25 : fov) / 2), { right, up, ahead } = rays();
  const way = ahead.map((v, i) => v + right[i] * x * half * aspect + up[i] * y * half), long = Math.hypot(...way);
  return along(EYE, way.map((v) => v / long));
};
const hands = new Map();
let apart = 0;
canvas.addEventListener("pointerdown", (event) => {
  if (event.button) return;
  canvas.setPointerCapture(event.pointerId);
  hands.set(event.pointerId, { x: event.clientX, y: event.clientY, far: 0 });
  apart = 0;
});
canvas.addEventListener("pointermove", (event) => {
  const hand = hands.get(event.pointerId);
  if (!hand) return;
  const dx = event.clientX - hand.x, dy = event.clientY - hand.y;
  hand.far += Math.hypot(dx, dy);
  hand.x = event.clientX;
  hand.y = event.clientY;
  if (hands.size === 1) return look(-dx / canvas.clientHeight * fov, dy / canvas.clientHeight * fov);
  const [a, b] = [...hands.values()], now = Math.hypot(a.x - b.x, a.y - b.y);
  if (apart) zoom(apart / now);
  apart = now;
});
canvas.addEventListener("pointerup", (event) => {
  const hand = hands.get(event.pointerId);
  if (hands.size === 1 && hand?.far < 6) {
    const box = canvas.getBoundingClientRect();
    touch(pickAt((event.clientX - box.x) / box.width * 2 - 1, 1 - (event.clientY - box.y) / box.height * 2));
  }
  hands.delete(event.pointerId);
});
canvas.addEventListener("pointercancel", (event) => hands.delete(event.pointerId));
const zoom = (by) => {
  fov = Math.min(1.35, Math.max(0.35, fov * by));
  wake();
};
canvas.addEventListener("wheel", (event) => {
  const to = fov * Math.exp(event.deltaY * (event.deltaMode ? 33 : 1) * 0.001);
  if ((to > 1.35 && fov >= 1.35) || (to < 0.35 && fov <= 0.35)) return; // At either end the page may scroll again
  event.preventDefault();
  zoom(to / fov);
}, { passive: false });
canvas.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const move = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[event.key];
  if (move) look(...move);
  else if (event.key === "+" || event.key === "=") zoom(0.85);
  else if (event.key === "-") zoom(1.18);
  else if (event.key === "Enter" || event.key === " ") {
    if (!touch(pickAt(0, 0))) $("said").textContent = "No lantern in the middle. Look around a little";
  } else return;
  event.preventDefault();
});

/* In a headset, or through a phone’s camera */
async function enter(mode) {
  const isRoom = mode === "immersive-ar", world = isRoom ? 0.3 : 1;
  try {
    await gl.makeXRCompatible();
    session = await navigator.xr.requestSession(mode, { optionalFeatures: ["local-floor"] });
  } catch {
    session = null;
    $("said").textContent = isRoom ? "The camera view didn’t start." : "The headset didn’t start.";
    return wake();
  }
  const mine = session;
  cancelAnimationFrame(frame);
  frame = 0;
  mine.addEventListener("end", () => {
    session = null;
    before = performance.now();
    $("said").textContent = "";
    wake();
  });
  try {
    mine.updateRenderState({ baseLayer: new XRWebGLLayer(mine, gl), depthNear: 0.05, depthFar: 120 });
    let space = await mine.requestReferenceSpace("local-floor").catch(() => null);
    if (!space) {
      // No floor known: start from the head and move down by a person’s height
      space = (await mine.requestReferenceSpace("local")).getOffsetReferenceSpace(new XRRigidTransform({ y: -1.5 }));
    }
    const lineOf = (pose) => {
      const m = pose.transform.matrix;
      return [[m[12], m[13], m[14]], [-m[8], -m[9], -m[10]]];
    };
    mine.addEventListener("select", ({ frame: at, inputSource }) => {
      const pose = at.getPose(inputSource.targetRaySpace, space);
      if (pose && touch(along(...lineOf(pose), world))) inputSource.gamepad?.hapticActuators?.[0]?.pulse?.(0.5, 60);
    });
    const tick = (now, at) => {
      mine.requestAnimationFrame(tick);
      const pose = at.getViewerPose(space);
      if (!pose) return;
      advance(now);
      const layer = mine.renderState.baseLayer, isClear = mine.environmentBlendMode !== "opaque";
      gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer);
      gl.clearColor(...(isClear ? [0, 0, 0, 0] : [...NIGHT, 1]));
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const beams = [...mine.inputSources].filter((source) => source.targetRayMode === "tracked-pointer").flatMap((source) => {
        const hand = at.getPose(source.targetRaySpace, space);
        if (!hand) return [];
        const [from, way] = lineOf(hand);
        return [[from, from.map((v, i) => v + way[i] * 4)]];
      });
      for (const view of pose.views) {
        const { x, y, width, height } = layer.getViewport(view), m = view.transform.matrix;
        gl.viewport(x, y, width, height);
        draw(times(view.projectionMatrix, view.transform.inverse.matrix), [m[12], m[13], m[14]], [m[0], m[1], m[2]], [m[4], m[5], m[6]], { world, isRoom: isClear, beams });
      }
    };
    mine.requestAnimationFrame(tick);
  } catch {
    mine.end();
    $("said").textContent = "The view didn’t start.";
  }
}
async function offer() {
  for (const [id, mode] of [["vr", "immersive-vr"], ["ar", "immersive-ar"]]) $(id).hidden = !(await navigator.xr?.isSessionSupported(mode).catch(() => false));
}
$("vr").addEventListener("click", () => enter("immersive-vr"));
$("ar").addEventListener("click", () => enter("immersive-ar"));

if (gl) {
  kit = build();
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    kit = null;
  });
  canvas.addEventListener("webglcontextrestored", () => {
    kit = build();
    wake();
  });
  offer();
  navigator.xr?.addEventListener("devicechange", offer);
  // Three close ones are lit already, so there is something to see and copy
  for (const i of [...lanterns.keys()].filter((n) => lanterns[n].at[2] < -3 && Math.abs(lanterns[n].at[0]) < 8).slice(0, 3)) lanterns[i].isOn = true;
  count();
  new ResizeObserver(wake).observe(canvas);
  new IntersectionObserver(([entry]) => {
    isSeen = entry.isIntersecting;
    before = performance.now();
    if (isSeen) wake();
  }).observe(canvas);
} else {
  $("said").textContent = "This browser couldn’t start 3D drawing, so the lanterns can’t be shown.";
  $("out").hidden = true;
}
