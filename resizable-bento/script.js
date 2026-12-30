import { photos } from "../shared/photos.js";

const bento = document.getElementById("bento");
const status = document.getElementById("status");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const picture = (id) => photos.find((photo) => photo.id === id);
const image = (id) => {
  const { src, alt, title } = picture(id);
  return `<img src="${src}" alt="${alt}" draggable="false"><span class="on-photo">${title}</span>`;
};

const tiles = [
  { name: "Clock", cols: 1, rows: 1, html: '<svg class="clock" viewBox="0 0 100 100" role="img" aria-label="Clock" id="clock"><circle cx="50" cy="50" r="48" fill="var(--fill)"/><g stroke="var(--ink)" stroke-linecap="round"><line id="hours" x1="50" y1="50" x2="50" y2="26" stroke-width="5"/><line id="minutes" x1="50" y1="50" x2="50" y2="13" stroke-width="3.5"/><line id="seconds" x1="50" y1="56" x2="50" y2="12" stroke="light-dark(#c8421c, #ff7a50)" stroke-width="1.5"/></g></svg>' },
  { name: "Photo", cols: 2, rows: 2, html: image("dunes") },
  { name: "Next boat", cols: 1, rows: 1, html: '<div class="inside"><h2>Next boat</h2><small>Ferry pier</small><small class="more-boats">Then noon, 2 pm and 4 pm</small><span class="big">9:40</span></div>' },
  { name: "Shopping", cols: 1, rows: 2, html: '<div class="inside"><h2>Shopping</h2><ul role="list"><li>Rice, 5 kg</li><li>Calamansi</li><li>Eggs</li><li>Dish soap</li><li>Light bulb, E27</li><li>Coffee</li></ul></div>' },
  { name: "Sleep", cols: 1, rows: 1, html: `<div class="inside"><h2>Sleep</h2><small>7 h 10 min on average</small><div class="bars" role="img" aria-label="Seven nights, longest on Saturday">${[62, 70, 55, 74, 66, 98, 84].map((v) => `<i style="--v: ${v}"></i>`).join("")}</div></div>` },
  { name: "Second photo", cols: 2, rows: 1, html: image("bahamas") },
];

const maxCols = () => getComputedStyle(bento).gridTemplateColumns.split(" ").length;
const MAX_ROWS = 3;

for (const tile of tiles) {
  const el = document.createElement("section");
  el.className = "tile";
  el.setAttribute("aria-label", tile.name);
  el.innerHTML = `${tile.html}<button type="button" class="grip"></button>`;
  tile.el = el;
  tile.grip = el.querySelector(".grip");
  bento.append(el);
  apply(tile);
  addResize(tile);
}

function apply(tile) {
  const cols = Math.min(tile.cols, maxCols());
  tile.el.style.setProperty("--cols", cols);
  tile.el.style.setProperty("--rows", tile.rows);
  tile.grip.setAttribute("aria-label", `Resize ${tile.name}. ${cols} wide, ${tile.rows} high. Use the arrow keys.`);
}

function resize(tile, cols, rows) {
  cols = Math.max(1, Math.min(maxCols(), cols));
  rows = Math.max(1, Math.min(MAX_ROWS, rows));
  if (cols === tile.cols && rows === tile.rows) return;
  // Where everything appears now, including halfway through a slide
  const before = tiles.map(({ el }) => el.getBoundingClientRect());
  for (const { el } of tiles) for (const animation of el.getAnimations()) animation.cancel();
  Object.assign(tile, { cols, rows });
  apply(tile);
  status.textContent = `${tile.name}: ${cols} wide, ${rows} high`;
  if (reduced.matches) return;
  tiles.forEach(({ el }, i) => {
    const now = el.getBoundingClientRect();
    const was = before[i];
    if (was.x === now.x && was.y === now.y && was.width === now.width && was.height === now.height) return;
    // Width and height are animated for real, so what is inside is never squashed
    el.animate({
      translate: [`${was.x - now.x}px ${was.y - now.y}px`, "0 0"],
      width: [`${was.width}px`, `${now.width}px`],
      height: [`${was.height}px`, `${now.height}px`],
    }, { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  });
}

function addResize(tile) {
  let held = null;
  tile.grip.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || held) return;
    const gap = Number.parseFloat(getComputedStyle(bento).columnGap);
    held = {
      id: event.pointerId, x: event.clientX, y: event.clientY + scrollY, cols: Math.min(tile.cols, maxCols()), rows: tile.rows,
      col: (bento.clientWidth + gap) / maxCols(), row: 148 + gap,
    };
    tile.grip.setPointerCapture(event.pointerId);
    tile.el.classList.add("is-held");
  });
  tile.grip.addEventListener("pointermove", (event) => {
    if (event.pointerId !== held?.id) return;
    resize(
      tile,
      held.cols + Math.round((event.clientX - held.x) / held.col),
      held.rows + Math.round((event.clientY + scrollY - held.y) / held.row),
    );
  });
  for (const type of ["pointerup", "pointercancel"]) {
    tile.grip.addEventListener(type, (event) => {
      if (event.pointerId !== held?.id) return;
      held = null;
      tile.el.classList.remove("is-held");
    });
  }
  tile.grip.addEventListener("keydown", (event) => {
    const by = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[event.key];
    if (!by) return;
    event.preventDefault();
    resize(tile, Math.min(tile.cols, maxCols()) + by[0], tile.rows + by[1]);
    tile.el.scrollIntoView({ block: "nearest" });
  });
}
addEventListener("resize", () => tiles.forEach(apply));

function tick() {
  const now = new Date();
  const turn = (id, degrees) => document.getElementById(id).setAttribute("transform", `rotate(${degrees} 50 50)`);
  turn("hours", now.getHours() * 30 + now.getMinutes() / 2);
  turn("minutes", now.getMinutes() * 6);
  turn("seconds", now.getSeconds() * 6);
  document.getElementById("clock").setAttribute("aria-label", `Clock, ${now.toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })}`);
}
tick();
setInterval(tick, 1000);
