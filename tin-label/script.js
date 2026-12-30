import { fitCanvas, makeProgram } from "../shared/gl.js";

const $ = (id) => document.getElementById(id);
const canvas = $("tin");
const label = $("label");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const INKS = [["Red", "#c8321f"], ["Green", "#1c6b4a"], ["Blue", "#23489e"]];
const RADIUS = 150;
const HEIGHT = 272;
const AROUND = 942;
const TILT = 0.17;
let turn = -18 * (Math.PI / 180);
let goal = turn;
let speed = 0;

INKS.forEach(([name, tone], i) => {
  const item = document.createElement("label");
  item.innerHTML = `<input type="radio" name="ink" aria-label="${name}"><i style="--tone: ${tone}"></i>`;
  item.firstChild.checked = i === 0;
  item.firstChild.addEventListener("change", () => label.style.setProperty("--tone", tone));
  $("inks").append(item);
});

const canDraw = "requestPaint" in canvas && "texElementSubImage2D" in (globalThis.WebGL2RenderingContext?.prototype ?? {});
const gl = canDraw && canvas.getContext("webgl2", { antialias: true, alpha: true });
if (gl) start();
else {
  // Children of a plain canvas are never shown, so move the label out of it
  canvas.before(label);
  canvas.hidden = true;
  label.parentElement.classList.add("is-flat");
  $("note").hidden = false;
}

function start() {
  // Sizes are in CSS pixels from the middle of the canvas, seen from slightly above
  const { program, at } = makeProgram(gl, `#version 300 es
layout(location = 0) in vec4 point; // x: angle, y: height from -1 to 1, z: distance from the axis, w: part
uniform vec2 size;
uniform float turn, zoom;
out vec2 face;
out vec3 normal;
flat out int part;
void main() {
  part = int(point.w);
  vec3 p = vec3(sin(point.x) * point.z, point.y * ${HEIGHT / 2}.0, cos(point.x) * point.z);
  normal = part == 1 || part == 3 ? vec3(0.0, 1.0, 0.0) : vec3(sin(point.x), 0.0, cos(point.x));
  face = part == 0 ? vec2((point.x - turn) / 6.2831853 + 0.5, 0.5 - point.y * 0.5) : p.xz / ${RADIUS}.0;
  float c = ${Math.cos(TILT)}, s = ${Math.sin(TILT)};
  vec3 seen = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
  gl_Position = vec4(seen.xy * zoom * 2.0 / size, -seen.z / 400.0, 1.0);
}`, `#version 300 es
precision highp float;
in vec2 face;
in vec3 normal;
flat in int part;
out vec4 color;
uniform sampler2D page;
void main() {
  if (part == 4) {
    float d = length(face) / 1.55;
    color = vec4(0.0, 0.0, 0.0, 0.34 * smoothstep(1.0, 0.55, d));
    return;
  }
  vec3 n = normalize(normal);
  if (part == 0) {
    vec3 c = texture(page, vec2(fract(face.x), face.y)).rgb;
    float side = n.x;
    float light = 0.60 + 0.46 * max(0.0, dot(n, normalize(vec3(-0.45, 0.0, 0.9))));
    light += 0.20 * exp(-pow((side + 0.52) * 7.0, 2.0)) - 0.16 * smoothstep(0.55, 1.0, abs(side));
    color = vec4(c * light, 1.0);
    return;
  }
  // Bare metal: rim, lid and the rings pressed into it
  float shade;
  if (part == 2) shade = 0.62 + 0.3 * sin(n.x * 9.0 + 1.0) * (1.0 - abs(n.x));
  else {
    float r = length(face);
    float ring = smoothstep(0.02, 0.0, abs(r - 0.84)) + smoothstep(0.014, 0.0, abs(r - 0.70)) * 0.7;
    shade = 0.80 + 0.12 * cos(atan(face.y, face.x) * 2.0 + 0.8) - ring * 0.24;
    vec2 tab = face - vec2(0.0, 0.32);
    float pull = length(tab * vec2(1.0, 0.8)) - 0.2;
    shade += smoothstep(0.02, 0.0, abs(pull + 0.03) - 0.05) * 0.14 - smoothstep(0.02, 0.0, abs(pull - 0.045)) * 0.22;
  }
  color = vec4(vec3(shade) * vec3(1.0, 0.985, 0.95), 1.0);
}`);
  gl.useProgram(program);

  const STEPS = 128;
  const points = [];
  const strip = (part, low, high, near, far) => {
    const from = points.length / 4;
    for (let i = 0; i <= STEPS; i++) {
      const angle = (i / STEPS) * Math.PI * 2 - Math.PI;
      points.push(angle, low, near, part, angle, high, far, part);
    }
    return [from, points.length / 4 - from];
  };
  const parts = [strip(4, -1.06, -1.06, 0, RADIUS * 1.55), strip(0, -1, 1, RADIUS, RADIUS), strip(2, -1.07, -1, RADIUS + 5, RADIUS + 5), strip(2, 1, 1.07, RADIUS + 5, RADIUS + 5), strip(1, 1.05, 1.05, 0, RADIUS + 5)];
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  const detail = 2;
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, AROUND * detail, HEIGHT * detail);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  let isFresh = false;
  canvas.addEventListener("paint", () => {
    gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, label, { width: AROUND * detail, height: HEIGHT * detail });
    isFresh = true;
    draw();
  });

  function draw() {
    if (!isFresh) return;
    fitCanvas(canvas);
    const { clientWidth: w, clientHeight: h } = canvas;
    const zoom = Math.min(1.12, w / 350);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(at("size"), w, h);
    gl.uniform1f(at("turn"), turn);
    gl.uniform1f(at("zoom"), zoom);
    for (const [from, count] of parts) gl.drawArrays(gl.TRIANGLE_STRIP, from, count);
    place(w, h, zoom);
  }
  /** Tells the browser where the part of the label that faces you is on screen. */
  function place(w, h, zoom) {
    const middle = AROUND / 2 - turn * RADIUS;
    // At the front the label is as wide as it is flat, so one shift lines it up
    const x = w / 2 - middle * zoom;
    const y = h / 2 + RADIUS * Math.sin(TILT) * zoom - (HEIGHT / 2) * Math.cos(TILT) * zoom;
    canvas.updateElementGeometry(label, {
      canvasTransform: new DOMMatrix([zoom, 0, 0, zoom * Math.cos(TILT), x, y]),
      canvasClip: { x: middle - RADIUS * 0.9, y: 0, width: RADIUS * 1.8, height: HEIGHT },
    });
  }
  new ResizeObserver(() => canvas.requestPaint()).observe(canvas);
  canvas.requestPaint();

  let frame = 0;
  let last = 0;
  function tick(now) {
    const passed = Math.min(0.04, (now - last) / 1000);
    last = now;
    if (!held) {
      goal += speed * passed;
      speed *= Math.exp(-passed * 3.2);
    }
    turn += (goal - turn) * (still.matches ? 1 : 1 - Math.exp(-passed * 18));
    if (goal > Math.PI) [goal, turn] = [goal - 2 * Math.PI, turn - 2 * Math.PI];
    if (goal < -Math.PI) [goal, turn] = [goal + 2 * Math.PI, turn + 2 * Math.PI];
    draw();
    $("turn").value = Math.round((goal * 180) / Math.PI);
    frame = held || Math.abs(speed) > 0.02 || Math.abs(goal - turn) > 0.0005 ? requestAnimationFrame(tick) : 0;
  }
  const wake = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  let held = null;
  canvas.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    held = { id: event.pointerId, x: event.clientX, began: event.clientX, time: event.timeStamp, moved: false };
    speed = 0;
  });
  addEventListener("pointermove", (event) => {
    if (held?.id !== event.pointerId) return;
    // A small wobble is still a click on the label
    if (!held.moved) {
      if (Math.abs(event.clientX - held.began) < 6) return;
      held.moved = true;
      canvas.classList.add("is-held");
      getSelection().removeAllRanges();
      document.activeElement?.blur?.();
      canvas.setPointerCapture(event.pointerId);
    }
    const by = (event.clientX - held.x) / RADIUS;
    speed = speed * 0.6 + (by / Math.max(0.004, (event.timeStamp - held.time) / 1000)) * 0.4;
    goal += by;
    held.x = event.clientX;
    held.time = event.timeStamp;
    wake();
  });
  for (const type of ["pointerup", "pointercancel"]) {
    addEventListener(type, (event) => {
      if (held?.id !== event.pointerId) return;
      if (!held.moved || event.timeStamp - held.time > 80 || still.matches) speed = 0;
      held = null;
      canvas.classList.remove("is-held");
      wake();
    });
  }
  $("turn").addEventListener("input", () => {
    speed = 0;
    goal = ($("turn").value * Math.PI) / 180;
    wake();
  });
  // Bring a field round to the front when it gets focus from the keyboard
  label.addEventListener("focusin", () => {
    if (held || Math.abs(goal) < 0.5) return;
    speed = 0;
    goal = 0;
    wake();
  });
}
