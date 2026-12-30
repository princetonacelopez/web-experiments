import { stills } from "../shared/pexels.js";

const $ = (id) => document.getElementById(id);
const [wall, box, view, photo] = ["wall", "box", "view", "photo"].map($);
const still = matchMedia("(prefers-reduced-motion: reduce)");
let current = 0;
let scale = 1;
let x = 0;
let y = 0;

stills.forEach((item, i) => {
  const li = document.createElement("li");
  li.className = item.width > item.height ? "is-wide" : "";
  li.innerHTML = `<button type="button"><img src="${item.src}" alt="${item.alt}" width="${item.width}" height="${item.height}" ${i > 7 ? 'loading="lazy"' : ""}></button>`;
  li.firstChild.addEventListener("click", () => open(i));
  wall.append(li);
});
const thumb = () => wall.children[current].querySelector("img");

/** Runs a change with the photo flying from one place to the other. */
async function fly(from, change, to) {
  if (still.matches || !document.startViewTransition) {
    await change();
    return;
  }
  from.style.viewTransitionName = "photo";
  const move = document.startViewTransition(async () => {
    from.style.viewTransitionName = "";
    await change();
    to().style.viewTransitionName = "photo";
  });
  // A second quick press skips the first flight, which is fine
  await move.finished.catch(() => {});
  to().style.viewTransitionName = "";
}
async function show(i) {
  current = (i + stills.length) % stills.length;
  const item = stills[current];
  Object.assign(photo, { src: item.src, alt: item.alt, width: item.width, height: item.height });
  $("title").textContent = item.title;
  $("count").textContent = `${current + 1} of ${stills.length}`;
  $("status").textContent = `${item.alt} Photo ${current + 1} of ${stills.length}`;
  place(1, 0, 0);
  await photo.decode().catch(() => {});
}
function open(i) {
  current = i;
  fly(thumb(), async () => {
    box.showModal();
    await show(i);
  }, () => photo);
}
function close() {
  // Bring the matching thumbnail into sight first, in case the photo changed
  thumb().scrollIntoView({ block: "nearest", behavior: "instant" });
  fly(photo, () => {
    box.close();
    box.style.removeProperty("--dark");
    thumb().parentElement.focus({ preventScroll: true });
  }, thumb);
}

/* Zoom and position */
function place(nextScale, nextX, nextY) {
  scale = Math.min(5, Math.max(1, nextScale));
  const reachX = Math.max(0, (photo.offsetWidth * scale - view.clientWidth) / 2);
  const reachY = Math.max(0, (photo.offsetHeight * scale - view.clientHeight) / 2);
  x = scale === 1 ? nextX : Math.min(reachX, Math.max(-reachX, nextX));
  y = scale === 1 ? nextY : Math.min(reachY, Math.max(-reachY, nextY));
  photo.style.translate = `${x}px ${y}px`;
  photo.style.scale = scale;
  view.classList.toggle("is-near", scale > 1);
  $("zoom").textContent = scale > 1 ? "Zoom out" : "Zoom in";
  $("zoom").ariaPressed = String(scale > 1);
}
/** Zooms while the point under the pointer stays where it is. */
function zoomAt(next, clientX, clientY) {
  const rect = view.getBoundingClientRect();
  const px = clientX - rect.x - rect.width / 2;
  const py = clientY - rect.y - rect.height / 2;
  const to = Math.min(5, Math.max(1, next));
  place(to, px - ((px - x) * to) / scale, py - ((py - y) * to) / scale);
}
function settle(from, to = { translate: "0px 0px", scale }) {
  if (still.matches) return;
  photo.animate([from, to], { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
}
function toggle(clientX, clientY) {
  const from = { translate: `${x}px ${y}px`, scale };
  const rect = view.getBoundingClientRect();
  if (scale > 1) place(1, 0, 0);
  else zoomAt(2.5, clientX ?? rect.x + rect.width / 2, clientY ?? rect.y + rect.height / 2);
  settle(from, { translate: `${x}px ${y}px`, scale });
}

/* One finger moves, two fingers zoom */
const fingers = new Map();
let start = null;
const middle = () => {
  const list = [...fingers.values()];
  return { x: list.reduce((sum, p) => sum + p.x, 0) / list.length, y: list.reduce((sum, p) => sum + p.y, 0) / list.length, gap: list.length > 1 ? Math.hypot(list[0].x - list[1].x, list[0].y - list[1].y) : 0 };
};
function grip() {
  start = fingers.size ? { ...middle(), px: x, py: y, scale, time: performance.now(), moved: start?.moved ?? false } : null;
}
view.addEventListener("pointerdown", (event) => {
  if (event.button) return;
  view.setPointerCapture(event.pointerId);
  if (!fingers.size) start = null;
  fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  grip();
});
view.addEventListener("pointermove", (event) => {
  if (!fingers.has(event.pointerId)) return;
  fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  const now = middle();
  const dx = now.x - start.x;
  const dy = now.y - start.y;
  if (Math.hypot(dx, dy) > 6 || fingers.size > 1) start.moved = true;
  if (fingers.size > 1) {
    x = start.px + dx;
    y = start.py + dy;
    zoomAt(scale * (now.gap / (start.last ?? start.gap)), now.x, now.y);
    start.last = now.gap;
  } else if (scale > 1) place(scale, start.px + dx, start.py + dy);
  else if (start.moved) {
    // Sideways goes to the next photo, down puts it away
    start.axis ??= Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    place(1, start.axis === "x" ? dx : 0, start.axis === "y" ? Math.max(0, dy) : 0);
    if (start.axis === "y") box.style.setProperty("--dark", Math.max(0.3, 1 - Math.max(0, dy) / 500));
  }
});
for (const type of ["pointerup", "pointercancel"]) {
  view.addEventListener(type, (event) => {
    if (!fingers.delete(event.pointerId) || !start) return;
    if (fingers.size) return grip();
    const { moved, axis, time } = start;
    start = null;
    if (type === "pointerup" && !moved) return toggle(event.clientX, event.clientY);
    if (scale > 1) return;
    const speed = Math.max(Math.abs(x), y) / (performance.now() - time);
    const far = Math.max(Math.abs(x), y);
    if (axis === "y" && (far > 140 || (far > 30 && speed > 0.6))) return close();
    if (axis === "x" && (far > view.clientWidth * 0.25 || (far > 30 && speed > 0.5))) return turn(x < 0 ? 1 : -1, x);
    const from = { translate: `${x}px ${y}px`, scale };
    place(1, 0, 0);
    box.style.removeProperty("--dark");
    settle(from);
  });
}
view.addEventListener("wheel", (event) => {
  event.preventDefault();
  zoomAt(scale * Math.exp(-event.deltaY * (event.ctrlKey ? 0.012 : 0.003)), event.clientX, event.clientY);
}, { passive: false });

let isTurning = false;
async function turn(step, from = 0) {
  if (isTurning) return;
  isTurning = true;
  const width = view.clientWidth;
  if (!still.matches) await photo.animate({ translate: [`${from}px 0`, `${-step * width * 0.6}px 0`], opacity: [1, 0] }, { duration: 160, easing: "ease-in", fill: "forwards" }).finished;
  await show(current + step);
  photo.getAnimations().forEach((animation) => animation.cancel());
  if (!still.matches) photo.animate({ translate: [`${step * width * 0.35}px 0`, "0 0"], opacity: [0, 1] }, { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  isTurning = false;
}
$("next").addEventListener("click", () => turn(1));
$("back").addEventListener("click", () => turn(-1));
$("zoom").addEventListener("click", () => toggle());
$("close").addEventListener("click", close);
box.addEventListener("cancel", (event) => {
  event.preventDefault();
  close();
});
box.addEventListener("keydown", (event) => {
  const step = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[event.key];
  if (step) {
    event.preventDefault();
    if (scale > 1) place(scale, x - step[0] * 80, y - step[1] * 80);
    else if (step[0]) turn(step[0]);
  } else if (event.key === "+" || event.key === "=") place(scale * 1.4, x, y);
  else if (event.key === "-") place(scale / 1.4, x, y);
});
addEventListener("resize", () => box.open && place(scale, x, y));
