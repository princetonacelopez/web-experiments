const $ = (id) => document.getElementById(id);
const canvas = $("canvas"), context = canvas.getContext("2d", { alpha: false });
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const HOME = { x: -0.65, y: 0, span: 3 }; // span: how much of the plane fits the shorter side
const DEEPEST = 3e-13; // Below this, ordinary numbers run out of digits
const PLACES = [
  ["Whole", HOME],
  ["Seahorses", { x: -0.743643887037151, y: 0.131825904205330, span: 2.4e-4 }],
  ["Spiral", { x: -0.7746806106269039, y: -0.1374168856037867, span: 5e-7 }],
  ["Lightning", { x: -0.170337, y: -1.06506, span: 0.012 }],
];

/* Workers: one strip each, and the next strip as soon as they finish */
const count = Math.min(8, Math.max(2, (navigator.hardwareConcurrency || 4) - 1));
const workers = Array.from({ length: count }, () => {
  const worker = new Worker(new URL("./worker.js", import.meta.url));
  worker.onmessage = ({ data }) => {
    worker.busy = false;
    if (data.job === job?.id) {
      job.context.putImageData(new ImageData(data.pixels, data.width), 0, data.from);
      job.left -= data.rows;
      if (!job.left) finish();
    }
    feed();
  };
  worker.onerror = () => $("work").textContent = "This browser couldn’t start its workers";
  return worker;
});
let job = null, jobs = 0;
let view = { ...HOME }, shown = null; // shown: the last finished picture and where it was taken
let still = 0, flight = 0;

const size = () => [canvas.width, canvas.height];
const stepOf = (at) => at.span / Math.min(...size());

function start(coarse) {
  const [w, h] = size();
  const width = Math.ceil(w / coarse), height = Math.ceil(h / coarse), step = stepOf(view) * coarse;
  const surface = document.createElement("canvas");
  surface.width = width;
  surface.height = height;
  const strips = [];
  for (let from = 0; from < height; from += 16) strips.push(from);
  // From the middle out, where people look first
  strips.sort((a, b) => Math.abs(b - height / 2) - Math.abs(a - height / 2));
  job = {
    id: ++jobs, coarse, view: { ...view }, surface, context: surface.getContext("2d"), strips, left: height, began: performance.now(),
    data: { x: view.x - w / 2 * stepOf(view), y: view.y - h / 2 * stepOf(view), step, width, limit: Math.round(220 + 150 * Math.max(0, Math.log10(HOME.span / view.span)) ** 1.5) },
    height,
  };
  feed();
}
function feed() {
  for (const worker of workers) {
    if (worker.busy || !job?.strips.length) continue;
    const from = job.strips.pop();
    worker.busy = true;
    worker.postMessage({ job: job.id, ...job.data, from, rows: Math.min(16, job.height - from) });
  }
}
function finish() {
  shown = job;
  if (job.coarse === 1) $("work").textContent = `${Math.round(performance.now() - job.began)} ms on ${count} threads`;
  job = null;
  draw();
  next();
}
const same = (a, b) => a.x === b.x && a.y === b.y && a.span === b.span;

/** Quick rough pictures while moving, one sharp picture at rest. */
function next() {
  const moving = performance.now() < still;
  if (moving) {
    if (!job && !(shown && same(shown.view, view))) start(3);
  } else if (!(shown?.coarse === 1 && same(shown.view, view)) && !(job?.coarse === 1 && same(job.view, view))) start(1);
}

function draw() {
  const [w, h] = size();
  context.fillStyle = "#05060f";
  context.fillRect(0, 0, w, h);
  if (!shown) return;
  // The last picture is moved and scaled to where it belongs until a newer one is ready
  const zoom = shown.view.span / view.span, step = stepOf(view);
  const x = w / 2 + (shown.view.x - view.x) / step - w / 2 * zoom, y = h / 2 + (shown.view.y - view.y) / step - h / 2 * zoom;
  context.imageSmoothingEnabled = shown.coarse > 1 || zoom !== 1;
  context.drawImage(shown.surface, x, y, shown.surface.width * shown.coarse * zoom, shown.surface.height * shown.coarse * zoom);
}

let timer = 0;
function changed() {
  view.span = Math.min(6, Math.max(DEEPEST, view.span));
  view.x = Math.min(2, Math.max(-2.6, view.x));
  view.y = Math.min(1.8, Math.max(-1.8, view.y));
  still = performance.now() + 140;
  const times = HOME.span / view.span;
  $("depth").textContent = `×${times < 10 ? times.toFixed(1).replace(".0", "") : times < 1e6 ? Math.round(times).toLocaleString("en") : `${(times / (times < 1e9 ? 1e6 : times < 1e12 ? 1e9 : 1e12)).toFixed(1)} ${times < 1e9 ? "million" : times < 1e12 ? "billion" : "trillion"}`}`;
  draw();
  next();
  clearTimeout(timer);
  timer = setTimeout(() => {
    next();
    const hash = `#${view.x},${view.y},${view.span}`;
    history.replaceState(null, "", same(view, HOME) ? location.pathname : hash);
  }, 160);
}

/** Zoom around a point on the canvas, which stays under the pointer. */
function zoomAt(factor, px = canvas.clientWidth / 2, py = canvas.clientHeight / 2) {
  const ratio = canvas.width / canvas.clientWidth;
  const dx = px * ratio - canvas.width / 2, dy = py * ratio - canvas.height / 2;
  const before = stepOf(view);
  view.span = Math.min(6, Math.max(DEEPEST, view.span * factor));
  const by = before - stepOf(view);
  view.x += dx * by;
  view.y += dy * by;
  changed();
}
const pan = (dx, dy) => {
  const step = stepOf(view) * canvas.width / canvas.clientWidth;
  view.x -= dx * step;
  view.y -= dy * step;
  changed();
};

let rest = null; // What is left of a small move, so quick presses add up
const settle = (change, time = 260) => {
  cancelAnimationFrame(flight);
  rest?.();
  if (calm.matches) return change(1);
  let done = 0;
  rest = () => {
    rest = null;
    change(1 - done);
  };
  const began = performance.now();
  const tick = (now) => {
    const t = Math.min(1, Math.max(0, (now - began) / time)), eased = 1 - (1 - t) ** 3;
    change(eased - done);
    done = eased;
    if (t < 1) flight = requestAnimationFrame(tick);
    else rest = null;
  };
  flight = requestAnimationFrame(tick);
};
/** Hands on the picture end whatever it was doing. */
const stop = () => {
  cancelAnimationFrame(flight);
  rest = null;
};
const zoomBy = (factor, x, y) => settle((part) => zoomAt(factor ** part, x, y));

/** Fly: the depth changes evenly, and the target slides to the middle as it grows. */
function fly(name, to) {
  stop();
  $("said").textContent = `${name}, magnified ${Math.round(HOME.span / to.span).toLocaleString("en")} times`;
  const from = { ...view };
  const depth = Math.log(to.span / from.span);
  if (calm.matches || same(from, to)) {
    view = { ...to };
    return changed();
  }
  const time = 1200 + Math.abs(depth) * 260, began = performance.now();
  const tick = (now) => {
    const t = Math.min(1, Math.max(0, (now - began) / time)), eased = t * t * (3 - 2 * t);
    const span = from.span * Math.exp(depth * eased);
    // The distance left shrinks with the picture, so the target never leaves the screen
    const left = Math.abs(depth) < 0.01 ? 1 - eased : (span - to.span) / (from.span - to.span);
    view = t === 1 ? { ...to } : { x: to.x + (from.x - to.x) * left, y: to.y + (from.y - to.y) * left, span };
    changed();
    if (t < 1) flight = requestAnimationFrame(tick);
  };
  flight = requestAnimationFrame(tick);
}
for (const [name, to] of PLACES) {
  const button = Object.assign(document.createElement("button"), { type: "button", textContent: name });
  button.addEventListener("click", () => fly(name, to));
  $("places").append(button);
}
$("in").addEventListener("click", () => zoomBy(0.4));
$("out").addEventListener("click", () => zoomBy(2.5));

/* Mouse, wheel and fingers */
const fingers = new Map();
const middle = () => {
  const points = [...fingers.values()];
  const x = points.reduce((sum, p) => sum + p[0], 0) / points.length, y = points.reduce((sum, p) => sum + p[1], 0) / points.length;
  return { x, y, apart: points.length > 1 ? Math.hypot(points[0][0] - points[1][0], points[0][1] - points[1][1]) : 0 };
};
const inside = (event) => {
  const box = canvas.getBoundingClientRect();
  return [event.clientX - box.x, event.clientY - box.y];
};
canvas.addEventListener("pointerdown", (event) => {
  if (event.button) return;
  stop();
  canvas.setPointerCapture(event.pointerId);
  fingers.set(event.pointerId, inside(event));
});
canvas.addEventListener("pointermove", (event) => {
  if (!fingers.has(event.pointerId)) return;
  const before = middle();
  fingers.set(event.pointerId, inside(event));
  const now = middle();
  pan(now.x - before.x, now.y - before.y);
  if (before.apart && now.apart) zoomAt(before.apart / now.apart, now.x, now.y);
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, (event) => fingers.delete(event.pointerId));
canvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  stop();
  zoomAt(Math.exp(Math.max(-120, Math.min(120, event.deltaY * (event.deltaMode ? 33 : 1))) * (event.ctrlKey ? 0.012 : 0.004)), ...inside(event));
}, { passive: false });
canvas.addEventListener("dblclick", (event) => zoomBy(event.shiftKey ? 3 : 1 / 3, ...inside(event)));
canvas.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const move = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
  if (move) settle((part) => pan(move[0] * 80 * part, move[1] * 80 * part), 180);
  else if (event.key === "+" || event.key === "=") zoomBy(0.5);
  else if (event.key === "-") zoomBy(2);
  else if (event.key === "0") fly("Whole", HOME);
  else return;
  event.preventDefault();
});

new ResizeObserver(() => {
  const ratio = Math.min(devicePixelRatio, 2);
  const width = Math.round(canvas.clientWidth * ratio), height = Math.round(canvas.clientHeight * ratio);
  if (width === canvas.width && height === canvas.height) return;
  canvas.width = width;
  canvas.height = height;
  shown = job = null;
  draw();
  next();
}).observe(canvas);
const shared = location.hash.slice(1).split(",").map(Number);
if (shared.length === 3 && shared.every(Number.isFinite) && shared[2] > 0) view = { x: shared[0], y: shared[1], span: shared[2] };
changed();
