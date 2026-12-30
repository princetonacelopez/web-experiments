import { stills } from "../shared/pexels.js";

const holder = document.getElementById("rows");
const button = document.getElementById("pause");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const ROWS = [
  { words: ["Bibingka", "Puto bumbong", "Taho"], photo: "market", way: -1 },
  { words: ["Turon", "Banana cue", "Halo-halo"], photo: "palms", way: 1 },
  { words: ["Kutsinta", "Ginataan", "Suman"], photo: "sunset", way: -1 },
];
document.getElementById("words").textContent = ROWS.flatMap(({ words }) => words).join(", ");

for (const row of ROWS) {
  const el = document.createElement("div");
  el.className = "row";
  el.ariaHidden = "true";
  const { src } = stills.find(({ id }) => id === row.photo);
  const set = `<span>${row.words.map((word) => `<b>${word}</b>`).join("")}<img src="${src}" alt="" draggable="false"></span>`;
  el.innerHTML = set.repeat(4);
  holder.append(el);
  Object.assign(row, { el, at: 0, throwing: 0 });
  drag(row);
}
holder.append(button);

const BASE = 0.045; // Pixels each millisecond when nobody is scrolling
let isPaused = still.matches;
let speed = 0; // How fast the page is scrolling, smoothed
let lastTop = scrollY;
let last = 0;
let isSeen = true;
let frameId = 0;

function tick(now) {
  const passed = Math.min(50, now - last);
  last = now;
  const moved = scrollY - lastTop;
  lastTop = scrollY;
  speed += (moved / Math.max(1, passed) - speed) * 0.12;
  for (const row of ROWS) {
    const width = row.el.firstChild.offsetWidth;
    // Scrolling back up turns the rows around as well
    const flow = isPaused ? 0 : BASE * (speed < -0.05 ? -1 : 1) + speed * 0.55;
    if (!row.isHeld) row.at += (flow * row.way + row.throwing) * passed;
    row.throwing *= 0.995 ** passed;
    row.at = ((row.at % width) - width) % width;
    const lean = isPaused ? 0 : Math.max(-12, Math.min(12, speed * -3.4 * row.way));
    row.el.style.transform = `translate3d(${row.at}px, 0, 0) skewX(${lean.toFixed(2)}deg)`;
  }
  const isIdle = isPaused && !ROWS.some((row) => row.isHeld || Math.abs(row.throwing) > 0.01);
  frameId = isSeen && !isIdle ? requestAnimationFrame(tick) : 0;
}
function wake() {
  if (frameId) return;
  last = performance.now();
  lastTop = scrollY;
  frameId = requestAnimationFrame(tick);
}
function drag(row) {
  let x = 0;
  let time = 0;
  row.el.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    row.el.setPointerCapture(event.pointerId);
    x = event.clientX;
    time = event.timeStamp;
    row.isHeld = true;
    row.throwing = 0;
    row.el.classList.add("is-held");
    wake();
  });
  row.el.addEventListener("pointermove", (event) => {
    if (!row.isHeld) return;
    const dx = event.clientX - x;
    row.at += dx;
    row.throwing = row.throwing * 0.5 + (dx / Math.max(1, event.timeStamp - time)) * 0.5;
    x = event.clientX;
    time = event.timeStamp;
  });
  for (const type of ["pointerup", "pointercancel"]) {
    row.el.addEventListener(type, () => {
      row.isHeld = false;
      if (still.matches) row.throwing = 0;
      row.el.classList.remove("is-held");
    });
  }
}
function setPaused(next) {
  isPaused = next;
  button.textContent = isPaused ? "Play" : "Pause";
  wake();
}
button.addEventListener("click", () => setPaused(!isPaused));
new IntersectionObserver(([entry]) => {
  isSeen = entry.isIntersecting;
  if (isSeen) wake();
}).observe(holder);
setPaused(isPaused);
