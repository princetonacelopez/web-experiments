import { fitCanvas, FULL_SCREEN, makeProgram } from "../shared/gl.js";

const $ = (id) => document.getElementById(id);
const canvas = $("water");
const under = $("under");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const MOST = 14;
let ripples = [];

$("form").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = $("name").value.trim();
  $("said").textContent = `See you on Sunday, ${name}. (Not really, this is a demo.)`;
  splash($("said"), 1.6);
});

const canDraw = "requestPaint" in canvas && "texElementSubImage2D" in (globalThis.WebGL2RenderingContext?.prototype ?? {});
const gl = canDraw && canvas.getContext("webgl2", { antialias: false });
if (gl) startWater();
else {
  // Children of a plain canvas are never shown, so move the form out of it
  canvas.before(under);
  canvas.hidden = true;
  under.parentElement.classList.add("is-plain");
  $("note").hidden = false;
}


const since = () => performance.now() / 1000;
function drop(x, y, force) {
  if (still.matches || !gl) return;
  ripples.push({ x, y, force, born: since() });
  if (ripples.length > MOST) ripples.shift();
}
function splash(el, force) {
  const box = el.getBoundingClientRect();
  const home = canvas.getBoundingClientRect();
  drop(box.x + box.width / 2 - home.x, box.y + box.height / 2 - home.y, force);
}

function startWater() {
  const { program, at } = makeProgram(gl, FULL_SCREEN, `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D page;
uniform vec2 size;
uniform float time, calm;
uniform vec4 ripples[${MOST}];
// Slope of the water at a point. Rings run outwards and die away.
vec2 slope(vec2 p) {
  vec2 s = vec2(cos(p.x * 0.017 + time * 0.9 + sin(p.y * 0.011 + time * 0.5) * 1.6), cos(p.y * 0.021 - time * 0.8 + sin(p.x * 0.013 - time * 0.4) * 1.7)) * 0.16 * calm;
  for (int i = 0; i < ${MOST}; i++) {
    vec4 r = ripples[i];
    if (r.w <= 0.0) continue;
    vec2 d = p - r.xy;
    float far = length(d) + 0.001;
    float front = far - r.z * 300.0;
    float ring = exp(-front * front / 1500.0) * exp(-r.z * 1.5) * smoothstep(0.0, 0.06, r.z);
    s += d / far * sin(front * 0.115) * ring * r.w;
  }
  return s;
}
void main() {
  vec2 p = vec2(uv.x, 1.0 - uv.y) * size;
  vec2 s = slope(p);
  vec4 c = texture(page, (p + s * 11.0) / size);
  // Red, green and blue bend by slightly different amounts
  c.r = texture(page, (p + s * 13.0) / size).r;
  c.b = texture(page, (p + s * 9.0) / size).b;
  vec3 deep = mix(vec3(0.05, 0.40, 0.47), vec3(0.16, 0.62, 0.66), uv.y + s.y * 0.35);
  vec3 net = vec3(0.0);
  vec2 q = p * 0.011 + s * 0.5;
  for (int i = 0; i < 3; i++) { q += vec2(sin(q.y * 1.7 + time * 0.35 * calm), cos(q.x * 1.5 - time * 0.3 * calm)) * 0.7; }
  float light = pow(1.0 - abs(sin(q.x + q.y)), 7.0);
  deep += light * vec3(0.16, 0.24, 0.22);
  vec3 seen = c.rgb + deep * (1.0 - c.a);
  float shine = dot(s, normalize(vec2(-0.6, -0.8)));
  seen += max(shine, 0.0) * 0.2 - max(-shine, 0.0) * 0.12 + light * c.a * 0.05;
  color = vec4(seen, 1.0);
}`);
  gl.useProgram(program);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  let texture = null;
  let isFresh = false;
  const list = new Float32Array(MOST * 4);

  function resize() {
    if (!fitCanvas(canvas) && texture) return;
    gl.deleteTexture(texture);
    texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, canvas.width, canvas.height);
    for (const [name, value] of [["MIN_FILTER", gl.LINEAR], ["MAG_FILTER", gl.LINEAR], ["WRAP_S", gl.CLAMP_TO_EDGE], ["WRAP_T", gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${name}`], value);
    gl.viewport(0, 0, canvas.width, canvas.height);
    isFresh = false;
    canvas.requestPaint();
  }
  // The browser says when anything in the form looks different, even a blinking caret
  canvas.addEventListener("paint", () => {
    if (!texture) return;
    gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, under, { width: canvas.width, height: canvas.height });
    // The form is drawn where it already lies, so clicks need no translation
    canvas.updateElementGeometry(under, { canvasTransform: new DOMMatrix() });
    isFresh = true;
    if (still.matches) draw();
  });
  function draw() {
    if (!isFresh) return;
    const now = since();
    ripples = ripples.filter((ripple) => now - ripple.born < 3.2);
    list.fill(0);
    ripples.forEach((ripple, i) => list.set([ripple.x, ripple.y, now - ripple.born, ripple.force], i * 4));
    gl.uniform2f(at("size"), canvas.clientWidth, canvas.clientHeight);
    gl.uniform1f(at("time"), still.matches ? 0 : now % 1000);
    gl.uniform1f(at("calm"), still.matches ? 0 : 1);
    gl.uniform4fv(at("ripples[0]"), list);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop() {
    if (still.matches || document.hidden) return;
    draw();
    requestAnimationFrame(loop);
  }
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener("visibilitychange", loop);
  still.addEventListener("change", () => {
    canvas.requestPaint();
    loop();
  });
  resize();
  loop();

  let last = { x: 0, y: 0 };
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || Math.hypot(event.clientX - last.x, event.clientY - last.y) < 46) return;
    last = { x: event.clientX, y: event.clientY };
    const home = canvas.getBoundingClientRect();
    drop(event.clientX - home.x, event.clientY - home.y, 0.45);
  });
  canvas.addEventListener("pointerdown", (event) => {
    const home = canvas.getBoundingClientRect();
    drop(event.clientX - home.x, event.clientY - home.y, 1.7);
  });
  // Typing makes a ripple near the caret
  const ruler = document.createElement("canvas").getContext("2d");
  $("form").addEventListener("input", (event) => {
    const el = event.target;
    if (el.type !== "text") return splash(el, 1.4);
    ruler.font = getComputedStyle(el).font;
    const box = el.getBoundingClientRect();
    const home = canvas.getBoundingClientRect();
    const across = Math.min(box.width - 14, 14 + ruler.measureText(el.value.slice(0, el.selectionStart)).width);
    drop(box.x - home.x + across, box.y - home.y + box.height / 2, 1.1);
  });
  $("form").addEventListener("focusin", (event) => event.target.matches(":focus-visible") && splash(event.target, 0.7));
}
