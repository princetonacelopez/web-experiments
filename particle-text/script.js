const $ = (id) => document.getElementById(id);
const field = $("field");
const spot = $("spot");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const hand = { x: -9999, y: -9999, radius: 80, strength: 0, vx: 0, vy: 0 };

/** Points spread evenly over the letters, in CSS pixels. */
function readShape(text, count, w, h) {
  const canvas = new OffscreenCanvas(Math.round(w), Math.round(h));
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  let size = h * 0.62;
  const font = () => (pen.font = `800 ${size}px "Plus Jakarta Sans", sans-serif`);
  font();
  size *= Math.min(1, (w - 48) / pen.measureText(text).width);
  font();
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText(text, w / 2, h / 2);
  const { data } = pen.getImageData(0, 0, canvas.width, canvas.height);
  const inside = [];
  for (let i = 3; i < data.length; i += 4) if (data[i] > 128) inside.push(i >> 2);
  const points = new Float32Array(count * 2);
  for (let i = 0; i < count; i += 1) {
    const at = inside.length ? inside[Math.floor(i / count * inside.length)] : Math.floor(Math.random() * canvas.width * canvas.height);
    points[i * 2] = at % canvas.width + Math.random();
    points[i * 2 + 1] = Math.floor(at / canvas.width) + Math.random();
  }
  // Shuffle, so a new word is built from everywhere at once
  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    for (const k of [0, 1]) [points[i * 2 + k], points[j * 2 + k]] = [points[j * 2 + k], points[i * 2 + k]];
  }
  return points;
}
const inkColor = () => {
  const [r, g, b] = getComputedStyle(field).color.match(/[\d.]+/g).map(Number);
  return [r / 255, g / 255, b / 255];
};

async function makeGpu() {
  const adapter = await navigator.gpu?.requestAdapter();
  if (!adapter) return null;
  const device = await adapter.requestDevice();
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgpu");
  if (!context) return null;
  const COUNT = 100_000;
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: "premultiplied" });
  const code = `
    struct Settings { size: vec2f, hand: vec2f, push: vec2f, strength: f32, dt: f32, color: vec4f, dot: f32, snap: f32, radius: f32 };
    struct Grain { at: vec2f, speed: vec2f };
    @group(0) @binding(0) var<uniform> s: Settings;
    @group(0) @binding(1) var<storage, read_write> grains: array<Grain>;
    @group(0) @binding(2) var<storage, read> homes: array<vec2f>;
    @compute @workgroup_size(64) fn update(@builtin(global_invocation_id) id: vec3u) {
      if (id.x >= arrayLength(&grains)) { return; }
      var g = grains[id.x];
      let home = homes[id.x];
      if (s.snap > 0.5) { g.at = home; g.speed = vec2f(0); grains[id.x] = g; return; }
      let own = fract(sin(f32(id.x) * 12.9898) * 43758.5453);
      g.speed += (home - g.at) * (16.0 + own * 26.0) * s.dt;
      let away = g.at - s.hand;
      let far = length(away);
      if (far < s.radius) {
        let near = (1.0 - far / s.radius) * s.strength;
        g.speed += (away / max(far, 1.0) * 5200.0 * (0.5 + own) + s.push * 9.0) * near * s.dt;
      }
      g.speed *= exp(-(4.0 + own * 2.0) * s.dt);
      g.at += g.speed * s.dt;
      grains[id.x] = g;
    }`;
  const drawCode = `
    struct Settings { size: vec2f, hand: vec2f, push: vec2f, strength: f32, dt: f32, color: vec4f, dot: f32, snap: f32, radius: f32 };
    struct Grain { at: vec2f, speed: vec2f };
    @group(0) @binding(0) var<uniform> s: Settings;
    @group(0) @binding(1) var<storage, read> grains: array<Grain>;
    @vertex fn vertex(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> @builtin(position) vec4f {
      let corner = vec2f(f32(v & 1u), f32(v >> 1u)) - 0.5;
      let at = (grains[i].at + corner * s.dot) / s.size;
      return vec4f(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0);
    }
    @fragment fn fragment() -> @location(0) vec4f { return s.color; }`;
  const compute = await device.createComputePipelineAsync({ layout: "auto", compute: { module: device.createShaderModule({ code }), entryPoint: "update" } });
  const module = device.createShaderModule({ code: drawCode });
  const blend = { srcFactor: "one", dstFactor: "one-minus-src-alpha" };
  const render = await device.createRenderPipelineAsync({
    layout: "auto",
    vertex: { module, entryPoint: "vertex" },
    fragment: { module, entryPoint: "fragment", targets: [{ format, blend: { color: blend, alpha: blend } }] },
    primitive: { topology: "triangle-strip" },
  });
  const settings = device.createBuffer({ size: 64, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const grains = device.createBuffer({ size: COUNT * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
  const homes = device.createBuffer({ size: COUNT * 8, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
  const bind = (pipeline, ...buffers) =>
    device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: buffers.map((buffer, binding) => ({ binding, resource: { buffer } })) });
  const computeGroup = bind(compute, settings, grains, homes);
  const renderGroup = bind(render, settings, grains);
  let snap = 0;
  return {
    canvas, count: COUNT, name: "on the graphics chip",
    lost: device.lost,
    setHomes(points, isFirst) {
      device.queue.writeBuffer(homes, 0, points);
      if (isFirst || reduced.matches) snap = 1;
    },
    draw(dt, w, h, color) {
      const alpha = 0.55;
      device.queue.writeBuffer(settings, 0, new Float32Array([w, h, hand.x, hand.y, hand.vx, hand.vy, hand.strength, dt, ...color.map((c) => c * alpha), alpha, 1.3, snap, hand.radius, 0]));
      snap = 0;
      const encoder = device.createCommandEncoder();
      const work = encoder.beginComputePass();
      work.setPipeline(compute);
      work.setBindGroup(0, computeGroup);
      work.dispatchWorkgroups(Math.ceil(COUNT / 64));
      work.end();
      const pass = encoder.beginRenderPass({ colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: "clear", storeOp: "store", clearValue: [0, 0, 0, 0] }] });
      pass.setPipeline(render);
      pass.setBindGroup(0, renderGroup);
      pass.draw(4, COUNT);
      pass.end();
      device.queue.submit([encoder.finish()]);
    },
  };
}

/** The same rules on the main processor, with fewer particles. */
function makeCpu() {
  const COUNT = 30_000;
  const canvas = document.createElement("canvas");
  const pen = canvas.getContext("2d");
  const at = new Float32Array(COUNT * 2);
  const speed = new Float32Array(COUNT * 2);
  let homes = new Float32Array(COUNT * 2);
  return {
    canvas, count: COUNT, name: "on the main processor, since this browser has no WebGPU",
    setHomes(points, isFirst) {
      homes = points;
      if (isFirst || reduced.matches) {
        at.set(points);
        speed.fill(0);
      }
    },
    draw(dt, w, h, color) {
      const image = pen.createImageData(canvas.width, canvas.height);
      const pixels = new Uint32Array(image.data.buffer);
      const [r, g, b] = color.map((c) => Math.round(c * 255));
      const value = (255 << 24 | b << 16 | g << 8 | r) >>> 0;
      const scale = canvas.width / w;
      const size = Math.max(1, Math.round(1.3 * scale));
      for (let i = 0; i < COUNT; i += 1) {
        const x = i * 2;
        const y = x + 1;
        const own = i % 97 / 97;
        speed[x] += (homes[x] - at[x]) * (16 + own * 26) * dt;
        speed[y] += (homes[y] - at[y]) * (16 + own * 26) * dt;
        const dx = at[x] - hand.x;
        const dy = at[y] - hand.y;
        const far = Math.hypot(dx, dy);
        if (far < hand.radius) {
          const push = (1 - far / hand.radius) * hand.strength * dt;
          speed[x] += (dx / Math.max(far, 1) * 5200 * (0.5 + own) + hand.vx * 9) * push;
          speed[y] += (dy / Math.max(far, 1) * 5200 * (0.5 + own) + hand.vy * 9) * push;
        }
        const slow = Math.exp(-(4 + own * 2) * dt);
        at[x] += (speed[x] *= slow) * dt;
        at[y] += (speed[y] *= slow) * dt;
        const px = Math.round(at[x] * scale);
        const py = Math.round(at[y] * scale);
        if (px < 0 || py < 0 || px >= canvas.width - size || py >= canvas.height - size) continue;
        for (let a = 0; a < size; a += 1) for (let c = 0; c < size; c += 1) pixels[(py + a) * canvas.width + px + c] = value;
      }
      pen.putImageData(image, 0, 0);
    },
  };
}

await document.fonts.load('800 100px "Plus Jakarta Sans"');
let engine = null;
let isFirst = true;
let color = inkColor();
function use(next) {
  engine?.canvas.remove();
  engine = next;
  isFirst = true;
  const { canvas } = engine;
  canvas.id = "canvas";
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "application");
  field.prepend(canvas);
  $("count").textContent = `${engine.count.toLocaleString("en")} particles, ${engine.name}`;
  listen(canvas);
  sizer.disconnect();
  sizer.observe(field);
}
const sizer = new ResizeObserver(() => {
  const dpr = Math.min(2, devicePixelRatio);
  engine.canvas.width = field.clientWidth * dpr;
  engine.canvas.height = field.clientHeight * dpr;
  // About as wide as a letter, on any screen
  hand.radius = Math.max(28, Math.min(80, field.clientWidth * 0.085));
  spot.style.setProperty("--size", `${hand.radius * 2}px`);
  spell();
});
function spell() {
  const text = $("word").value.trim() || "Hello";
  engine.setHomes(readShape(text, engine.count, field.clientWidth, field.clientHeight), isFirst);
  engine.canvas.setAttribute("aria-label", `The word ${text} made of particles. Arrow keys push them around.`);
  isFirst = false;
  wake();
}

let frame = 0;
let last = 0;
let quietAt = 0;
function wake() {
  quietAt = performance.now() + 4000;
  if (!frame) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
}
function tick(now) {
  const dt = Math.min(1 / 30, Math.max(0.001, (now - last) / 1000));
  last = now;
  engine.draw(dt, field.clientWidth, field.clientHeight, color);
  hand.vx *= 0.8;
  hand.vy *= 0.8;
  if (!hand.isHeld) hand.strength *= Math.exp(-5 * dt);
  frame = now < quietAt ? requestAnimationFrame(tick) : 0;
}

function listen(canvas) {
  const move = (event) => {
    const box = canvas.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    if (hand.isHeld) {
      hand.vx = (x - hand.x) * 30;
      hand.vy = (y - hand.y) * 30;
    }
    Object.assign(hand, { x, y, strength: event.buttons && event.pointerType === "mouse" ? 2.2 : 1, isHeld: true });
    wake();
  };
  const leave = () => (hand.isHeld = false);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    move(event);
  });
  canvas.addEventListener("pointerup", (event) => {
    if (event.pointerType !== "mouse") leave();
    else move(event);
  });
  canvas.addEventListener("pointercancel", leave);
  canvas.addEventListener("pointerleave", leave);
  canvas.addEventListener("focus", () => {
    if (!canvas.matches(":focus-visible")) return;
    Object.assign(hand, { x: canvas.clientWidth * 0.5, y: canvas.clientHeight * 0.5 });
    showSpot(true);
  });
  canvas.addEventListener("blur", () => showSpot(false));
  canvas.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], " ": [0, 0] }[event.key];
    if (!by) return;
    event.preventDefault();
    hand.x = Math.max(0, Math.min(canvas.clientWidth, hand.x + by[0] * 22));
    hand.y = Math.max(0, Math.min(canvas.clientHeight, hand.y + by[1] * 22));
    Object.assign(hand, { vx: by[0] * 400, vy: by[1] * 400, strength: 1.4, isHeld: false });
    showSpot(true);
    wake();
  });
}
function showSpot(isShown) {
  spot.hidden = !isShown;
  spot.style.transform = `translate(${hand.x}px, ${hand.y}px)`;
}

let timer = 0;
$("word").addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(spell, 200);
});
const recolor = () => {
  color = inkColor();
  if (engine) wake();
};
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", recolor);
new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

const gpu = await makeGpu().catch((error) => void console.warn("WebGPU is not usable here:", error.message));
use(gpu ?? makeCpu());
gpu?.lost.then(({ message }) => {
  console.warn("WebGPU stopped:", message);
  use(makeCpu());
});
