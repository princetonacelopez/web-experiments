const $ = (id) => document.getElementById(id);
const canvas = $("canvas");
const pen = canvas.getContext("2d");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const GRAVITY = 1500;
const STEP = 1 / 120;
let w = 0;
let h = 0;
let columns = 0;
let rows = 0;
let gap = 0;
let points = [];
let links = [];
let cells = [];
let hasWind = !reduced.matches;
$("wind").setAttribute("aria-pressed", String(hasWind));

/** A hanging cloth: points in a grid, held together by links that can break. */
function hang() {
  columns = w < 560 ? 24 : 40;
  gap = Math.min((w - 48) / columns, (h * 0.68) / 24);
  rows = Math.round(h * 0.68 / gap);
  const left = (w - columns * gap) / 2;
  points = [];
  links = [];
  cells = [];
  const at = (x, y) => points[y * (columns + 1) + x];
  for (let y = 0; y <= rows; y += 1) {
    for (let x = 0; x <= columns; x += 1) {
      const px = left + x * gap;
      const py = 28 + y * gap;
      // Pegs along the top, one in every four points
      points.push({ x: px, y: py, ox: px, oy: py, pinned: y === 0 && x % 4 === 0, held: false });
      if (x) links.push({ a: at(x - 1, y), b: at(x, y), rest: gap, cut: false });
      if (y) links.push({ a: at(x, y - 1), b: at(x, y), rest: gap, cut: false });
      if (x && y) {
        cells.push({ a: at(x - 1, y - 1), b: at(x, y - 1), c: at(x, y), d: at(x - 1, y), x: x - 1, y: y - 1 });
      }
    }
  }
  // A square of cloth disappears once two of its four sides are gone
  const known = new Map();
  const ids = new Map(points.map((point, i) => [point, i]));
  const key = (a, b) => ids.get(a) * points.length + ids.get(b);
  for (const link of links) known.set(key(link.a, link.b), link);
  for (const cell of cells) {
    cell.sides = [[cell.a, cell.b], [cell.b, cell.c], [cell.d, cell.c], [cell.a, cell.d]].map(([a, b]) => known.get(key(a, b)));
  }
  wake();
}

const tool = { x: 0, y: 0, px: 0, py: 0, isDown: false, held: [] };
const isCutting = () => $("cut").checked;

function grab() {
  tool.held = [];
  const reach = Math.max(gap * 2.4, 26);
  for (const point of points) {
    const far = Math.hypot(point.x - tool.x, point.y - tool.y);
    if (far < reach && !point.pinned) {
      point.held = true;
      tool.held.push({ point, dx: point.x - tool.x, dy: point.y - tool.y });
    }
  }
}
function drop() {
  for (const { point } of tool.held) point.held = false;
  tool.held = [];
}
/** Break every link crossed by the way from the last place to this one. */
function cutAlong() {
  const side = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const { px, py, x, y } = tool;
  for (const link of links) {
    if (link.cut) continue;
    const { a, b } = link;
    const crosses = side(px, py, x, y, a.x, a.y) * side(px, py, x, y, b.x, b.y) <= 0 &&
      side(a.x, a.y, b.x, b.y, px, py) * side(a.x, a.y, b.x, b.y, x, y) <= 0;
    if (crosses || Math.hypot((a.x + b.x) / 2 - x, (a.y + b.y) / 2 - y) < gap * 0.6) link.cut = true;
  }
  links = links.filter((link) => !link.cut);
}

let time = 0;
function simulate() {
  time += STEP;
  const wind = hasWind ? 260 * (Math.sin(time * 1.1) + 0.6 * Math.sin(time * 2.7)) : 0;
  for (const point of points) {
    if (point.pinned || point.held) continue;
    const vx = (point.x - point.ox) * 0.992;
    const vy = (point.y - point.oy) * 0.992;
    point.ox = point.x;
    point.oy = point.y;
    const gust = wind * (0.6 + 0.4 * Math.sin(point.y * 0.02 + time * 3 + point.x * 0.01));
    point.x += vx + gust * STEP * STEP;
    point.y += vy + GRAVITY * STEP * STEP;
  }
  for (const { point, dx, dy } of tool.held) {
    point.ox = point.x = tool.x + dx;
    point.oy = point.y = tool.y + dy;
  }
  let torn = false;
  for (let i = 0; i < 6; i += 1) {
    for (const link of links) {
      const { a, b, rest } = link;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const far = Math.hypot(dx, dy) || 0.001;
      if (far > rest * 4) {
        link.cut = torn = true;
        continue;
      }
      if (far < rest) continue; // Cloth folds, it doesn't push back
      const fix = (far - rest) / far;
      const aFixed = a.pinned || a.held;
      const bFixed = b.pinned || b.held;
      const share = aFixed || bFixed ? 1 : 0.5;
      if (!aFixed) {
        a.x += dx * fix * share;
        a.y += dy * fix * share;
      }
      if (!bFixed) {
        b.x -= dx * fix * share;
        b.y -= dy * fix * share;
      }
    }
  }
  if (torn) links = links.filter((link) => !link.cut);
}

const COLORS = [[250, 246, 236], [226, 128, 104], [194, 62, 40]];
function draw() {
  pen.clearRect(0, 0, w, h);
  // The line the cloth hangs from
  pen.strokeStyle = getComputedStyle(canvas).color;
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(0, 26);
  pen.lineTo(w, 26);
  pen.stroke();
  for (const { a, b, c, d, x, y, sides } of cells) {
    if (sides.filter((side) => side.cut).length > 1) continue;
    if (Math.min(a.y, b.y) > h) continue;
    // Gingham: two crossing sets of stripes. Folds are shaded by how far the
    // square leans to one side.
    const color = COLORS[(x >> 1) % 2 + (y >> 1) % 2];
    const lean = ((b.x - a.x) + (c.x - d.x)) / (2 * gap);
    const skew = ((d.x - a.x) + (c.x - b.x)) / (2 * gap);
    const light = Math.max(0.55, Math.min(1.08, 0.62 + 0.4 * lean + 0.32 * skew));
    pen.fillStyle = pen.strokeStyle = `rgb(${color.map((n) => Math.round(Math.min(255, n * light))).join(" ")})`;
    pen.lineWidth = 0.8;
    pen.beginPath();
    pen.moveTo(a.x, a.y);
    pen.lineTo(b.x, b.y);
    pen.lineTo(c.x, c.y);
    pen.lineTo(d.x, d.y);
    pen.closePath();
    pen.fill();
    pen.stroke();
  }
  pen.fillStyle = "#b98a4e";
  for (const point of points) if (point.pinned) pen.fillRect(point.x - 3, 16, 6, 22);
  if (cursor.isShown) {
    pen.strokeStyle = getComputedStyle(canvas).color;
    pen.lineWidth = 3;
    pen.beginPath();
    pen.arc(tool.x, tool.y, isCutting() ? 7 : 16, 0, 7);
    pen.stroke();
  }
}

let frame = 0;
let last = 0;
let debt = 0;
let quietAt = 0;
function wake() {
  quietAt = performance.now() + 5000;
  if (!frame) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
}
function tick(now) {
  debt += Math.min(0.05, Math.max(0, now - last) / 1000);
  last = now;
  for (; debt >= STEP; debt -= STEP) simulate();
  draw();
  frame = hasWind || tool.isDown || now < quietAt ? requestAnimationFrame(tick) : 0;
}

const follow = (event) => {
  const box = canvas.getBoundingClientRect();
  Object.assign(tool, { px: tool.x, py: tool.y, x: event.clientX - box.left, y: event.clientY - box.top });
};
canvas.addEventListener("pointerdown", (event) => {
  if (tool.isDown || event.button > 2) return;
  canvas.setPointerCapture(event.pointerId);
  cursor.isShown = false;
  follow(event);
  follow(event); // Twice, so there is no line from the last place
  tool.isDown = event.pointerId;
  tool.cuts = isCutting() || event.button === 2;
  if (tool.cuts) cutAlong();
  else grab();
  wake();
});
canvas.addEventListener("pointermove", (event) => {
  if (tool.isDown !== event.pointerId) return;
  follow(event);
  if (tool.cuts) cutAlong();
  wake();
});
for (const type of ["pointerup", "pointercancel"]) {
  canvas.addEventListener(type, (event) => {
    if (tool.isDown !== event.pointerId) return;
    tool.isDown = false;
    drop();
  });
}
canvas.addEventListener("contextmenu", (event) => event.preventDefault());

/* From the keyboard: move a ring, and hold Space to use the tool */
const cursor = { isShown: false };
canvas.addEventListener("focus", () => {
  if (!canvas.matches(":focus-visible")) return;
  Object.assign(tool, { x: w / 2, y: h / 2, px: w / 2, py: h / 2 });
  cursor.isShown = true;
  wake();
});
const letGo = () => {
  tool.isDown = false;
  drop();
};
canvas.addEventListener("blur", () => {
  cursor.isShown = false;
  letGo();
  wake();
});
canvas.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
  if (by) {
    Object.assign(tool, {
      px: tool.x, py: tool.y,
      x: Math.max(0, Math.min(w, tool.x + by[0] * 14)),
      y: Math.max(0, Math.min(h, tool.y + by[1] * 14)),
    });
    if (tool.isDown && isCutting()) cutAlong();
  } else if (event.key === " " || event.key === "Enter") {
    if (!event.repeat && !tool.isDown) {
      tool.isDown = "keys";
      Object.assign(tool, { px: tool.x, py: tool.y });
      if (isCutting()) cutAlong();
      else grab();
    }
  } else if (event.key.toLowerCase() === "x") {
    $(isCutting() ? "pull" : "cut").click();
  } else return;
  event.preventDefault();
  cursor.isShown = true;
  wake();
});
canvas.addEventListener("keyup", (event) => {
  if (event.key === " " || event.key === "Enter") letGo();
});

$("tools").addEventListener("change", () => ($("room").dataset.tool = isCutting() ? "cut" : "pull"));
$("new").addEventListener("click", hang);
$("wind").addEventListener("click", () => {
  hasWind = !hasWind;
  $("wind").setAttribute("aria-pressed", String(hasWind));
  $("wind").textContent = hasWind ? "Stop the wind" : "Start the wind";
  wake();
});
$("wind").textContent = hasWind ? "Stop the wind" : "Start the wind";
new ResizeObserver(() => {
  if (w === canvas.clientWidth) return;
  w = canvas.clientWidth;
  h = canvas.clientHeight;
  const dpr = Math.min(2, devicePixelRatio);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  pen.setTransform(dpr, 0, 0, dpr, 0, 0);
  hang();
}).observe(canvas);
new MutationObserver(wake).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
