import { photos } from "../shared/photos.js";

const $ = (id) => document.getElementById(id);
const board = $("board");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 640px)");
const SHOW = ["carina", "dunes", "bahamas", "andromeda", "io"].map((id) => photos.find((photo) => photo.id === id));
let cols = 0;
let rows = 0;
let tiles = [];
let current = 0;
let start = { x: 0, y: 0 };

function build() {
  [cols, rows] = narrow.matches ? [8, 10] : [12, 8];
  board.querySelectorAll(".tile").forEach((tile) => tile.remove());
  tiles = Array.from({ length: cols * rows }, (_, i) => {
    const el = document.createElement("span");
    el.className = "tile";
    const [x, y] = [i % cols, Math.floor(i / cols)];
    el.style.cssText = `--x: ${x}; --y: ${y}`;
    el.append(document.createElement("i"), document.createElement("i"));
    el.firstChild.style.backgroundImage = `url("${SHOW[current].src}")`;
    board.append(el);
    return { el, x, y, move: null };
  });
  choose({ x: Math.floor(cols / 2), y: Math.floor(rows / 2) });
  say();
}
function choose({ x, y }) {
  start = { x: Math.min(cols - 1, Math.max(0, x)), y: Math.min(rows - 1, Math.max(0, y)) };
  tiles.forEach((tile) => tile.el.classList.toggle("is-start", tile.x === start.x && tile.y === start.y));
}
const say = () => ($("name").textContent = `Change the photo. Now showing ${SHOW[current].title}.`);

/** How many steps each tile waits. The whole effect is this one function. */
const ORDER = {
  press: ({ x, y }) => Math.hypot(x - start.x, y - start.y),
  rows: ({ x, y }) => y * 1.6 + x * 0.35,
  edges: ({ x, y }) => Math.min(x, y, cols - 1 - x, rows - 1 - y) * 1.8,
  random: () => Math.random() * 11,
};
function change() {
  current = (current + 1) % SHOW.length;
  const src = `url("${SHOW[current].src}")`;
  const wait = ORDER[document.querySelector("[name=order]:checked").value];
  const gap = Number($("gap").value);
  for (const tile of tiles) {
    const [front, back] = tile.el.children;
    // A tile caught half way finishes first, so quick presses never show a wrong side
    tile.move?.finish();
    if (still.matches) {
      front.style.backgroundImage = src;
      continue;
    }
    const delay = wait(tile) * gap;
    back.style.backgroundImage = src;
    const move = tile.el.animate(
      { transform: ["rotateX(0deg)", "rotateX(90deg) scale(0.86)", "rotateX(180deg)"] },
      { duration: 560, delay, easing: "cubic-bezier(0.45, 0, 0.2, 1)", fill: "both" },
    );
    tile.move = move;
    move.onfinish = () => {
      front.style.backgroundImage = src;
      move.cancel();
      if (tile.move === move) tile.move = null;
    };
  }
  say();
}
board.addEventListener("click", (event) => {
  // A key press has no position, so it starts from the chosen tile
  if (event.detail) {
    const rect = board.getBoundingClientRect();
    choose({ x: Math.floor(((event.clientX - rect.x) / rect.width) * cols), y: Math.floor(((event.clientY - rect.y) / rect.height) * rows) });
  }
  change();
});
board.addEventListener("keydown", (event) => {
  const step = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[event.key];
  if (!step) return;
  event.preventDefault();
  choose({ x: start.x + step[0], y: start.y + step[1] });
});
const label = () => ($("gap-now").textContent = `${$("gap").value} ms`);
$("gap").addEventListener("input", label);
for (const input of document.querySelectorAll("[name=order]")) input.addEventListener("change", change);
narrow.addEventListener("change", build);
// Loaded ahead, so no tile ever turns to an empty side
Promise.all(SHOW.map(({ src }) => Object.assign(new Image(), { src }).decode().catch(() => {})));
label();
build();
