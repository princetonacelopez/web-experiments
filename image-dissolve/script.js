import { createDissolve } from "./shader.js";

const places = [
  {
    file: "lena-delta",
    title: "Lena Delta, Russia",
    detail: "Landsat 7, 27 July 2000. False colour.",
    alt: "River delta branching into dark channels across green and pink tundra.",
  },
  {
    file: "erg-chech",
    title: "Erg Chech, Algeria",
    detail: "Satellite image, 13 April 2003. False colour.",
    alt: "Long parallel sand dunes glowing orange and gold.",
  },
  {
    file: "lop-nur",
    title: "Lop Nur, China",
    detail: "Satellite image, 17 May 2011.",
    alt: "Turquoise and green evaporation ponds set in brown desert.",
  },
];

const $ = (id) => document.getElementById(id);
const frame = $("frame");
const canvas = $("canvas");
const under = $("under");
const over = $("over");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const count = places.length;
const srcOf = (i) => `./images/${places[i].file}.webp`;

let from = 0;
let to = 1;
let direction = 1;
let progress = 0;
let dissolve = null;
let frameId = 0;

function draw() {
  if (dissolve) {
    dissolve.draw(from, to, progress, direction);
    return;
  }
  // No WebGL: a plain crossfade between two images
  if (under.getAttribute("src") !== srcOf(from)) under.src = srcOf(from);
  if (over.getAttribute("src") !== srcOf(to)) over.src = srcOf(to);
  over.style.opacity = progress;
}

const buttons = places.map((place, i) => {
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", place.title);
  const image = new Image(72, 48);
  image.src = srcOf(i);
  image.alt = "";
  button.append(image);
  button.addEventListener("click", () => show(i));
  return button;
});
$("places").append(...buttons);
$("places").addEventListener("keydown", (event) => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const next = (buttons.indexOf(document.activeElement) + step + count) % count;
  buttons[next].focus();
  show(next);
});

function label(i) {
  $("title").textContent = places[i].title;
  $("detail").textContent = places[i].detail;
  canvas.setAttribute("aria-label", places[i].alt);
  buttons.forEach((button, j) =>
    button.setAttribute("aria-pressed", String(i === j))
  );
}

/** Finish or undo the dissolve from wherever it is now. */
function settle(target) {
  cancelAnimationFrame(frameId);
  label(target ? to : from);
  const start = progress;
  const duration = 1100 * Math.abs(target - start);
  const began = performance.now();
  const step = (now) => {
    const t = duration && !reduced.matches
      ? Math.min(1, (now - began) / duration)
      : 1;
    const eased = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
    progress = start + (target - start) * eased;
    if (t === 1) {
      if (target) from = to;
      progress = 0;
    } else frameId = requestAnimationFrame(step);
    draw();
  };
  step(began);
}

function show(i) {
  // Mid-way through, land on the nearer picture before starting again
  cancelAnimationFrame(frameId);
  if (progress > 0.5) from = to;
  progress = 0;
  if (i === from) {
    label(i);
    draw();
    return;
  }
  to = i;
  direction = i > from ? 1 : -1;
  settle(1);
}

let drag = null;
frame.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || drag) return;
  cancelAnimationFrame(frameId);
  if (progress > 0.5) from = to;
  progress = 0;
  drag = { id: event.pointerId, x: event.clientX, lastX: event.clientX, speed: 0 };
  frame.setPointerCapture(event.pointerId);
  draw();
});

frame.addEventListener("pointermove", (event) => {
  if (event.pointerId !== drag?.id) return;
  const moved = event.clientX - drag.x;
  drag.speed = drag.speed * 0.6 + (event.clientX - drag.lastX) * 0.4;
  drag.lastX = event.clientX;
  direction = moved < 0 ? 1 : -1;
  to = (from + direction + count) % count;
  progress = Math.min(1, Math.abs(moved) / (frame.clientWidth * 0.75));
  draw();
});

function endDrag(event) {
  if (event.pointerId !== drag?.id) return;
  const flicked = Math.abs(drag.speed) > 6 &&
    Math.sign(-drag.speed) === direction;
  drag = null;
  settle(event.type === "pointerup" && (progress > 0.4 || flicked) ? 1 : 0);
}
frame.addEventListener("pointerup", endDrag);
frame.addEventListener("pointercancel", endDrag);

label(0);
over.style.opacity = 0;
new ResizeObserver(draw).observe(frame);

const textures = await Promise.all(places.map(async (_, i) => {
  const image = new Image();
  image.src = srcOf(i);
  await image.decode();
  return image;
}));
dissolve = createDissolve(canvas, textures);
if (dissolve) {
  canvas.addEventListener("webglcontextlost", () => {
    dissolve = null;
    canvas.hidden = true;
    draw();
  });
} else canvas.hidden = true;
draw();
