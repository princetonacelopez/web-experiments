const $ = (id) => document.getElementById(id);
const canvas = $("canvas"), context = canvas.getContext("2d", { alpha: false });
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const KINDS = [["Sand", 1, "#e2b268"], ["Water", 2, "#2e7ece"], ["Stone", 3, "#70707a"], ["Wood", 4, "#7c4e30"], ["Fire", 5, "#ff7a1c"], ["Seeds", 6, "#469e4e"], ["Eraser", 0, ""]];
let sand = null, memory = null, image = null, width = 0, height = 0;
let what = 1, isPaused = calm.matches, frame = 0, last = 0, spent = 0, count = 0;
const hands = new Map(); // Every finger or pointer that is pouring

async function load() {
  const address = new URL("./sand.wasm", import.meta.url);
  // Compiled while it downloads. Some servers send the wrong file type, so there is a slower way too.
  const made = await WebAssembly.instantiateStreaming(fetch(address)).catch(async () => WebAssembly.instantiate(await (await fetch(address)).arrayBuffer()));
  sand = made.instance.exports;
  memory = sand.memory;
}

/** Three screen pixels for each grain, up to what the module has room for. */
function size() {
  const box = canvas.getBoundingClientRect();
  const w = Math.max(60, Math.min(400, Math.round(box.width / 3))), h = Math.max(60, Math.min(400, Math.round(box.height / 3)));
  if (w === width && h === height) return;
  const old = width ? new Uint8Array(memory.buffer, sand.cells(), width * height).slice() : null, before = [width, height];
  canvas.width = width = w;
  canvas.height = height = h;
  sand.start(w, h);
  // The picture lives inside the module’s own memory, so nothing is copied out to read it
  image = new ImageData(new Uint8ClampedArray(memory.buffer, sand.picture(), w * h * 4), w, h);
  if (old) {
    // Keep what was there, standing on the same floor
    for (let y = 1; y <= Math.min(h, before[1]); y++) for (let x = 0; x < Math.min(w, before[0]); x++) {
      const kind = old[(before[1] - y) * before[0] + x];
      if (kind && kind !== 5 && kind !== 8) sand.place(x, h - y, kind); // Fire and smoke are let go
    }
  } else scene();
  show();
}

/** Something to look at first: a bowl of water, a wooden shelf, a slope of sand and a few seeds. */
function scene() {
  const slab = (x0, y0, x1, y1, thick, kind) => {
    const long = Math.hypot((x1 - x0) * width, (y1 - y0) * height);
    for (let i = 0; i <= long; i++) sand.pour(Math.round((x0 + (x1 - x0) * i / long) * width), Math.round((y0 + (y1 - y0) * i / long) * height), thick, kind);
  };
  slab(0.56, 0.62, 0.62, 0.8, 2, 3);
  slab(0.62, 0.8, 0.86, 0.8, 2, 3);
  slab(0.86, 0.8, 0.92, 0.62, 2, 3);
  slab(0.1, 0.42, 0.36, 0.5, 2, 4);
  for (let i = 0; i < 9; i++) slab(0.63, 0.66 + i * 0.013, 0.85, 0.66 + i * 0.013, 2, 2);
  const cells = new Uint8Array(memory.buffer, sand.cells(), width * height);
  for (let x = 0; x < width; x++) {
    const top = height * (0.93 - 0.07 * Math.sin(x / width * 5 + 0.6) - 0.03 * Math.sin(x / width * 17));
    for (let y = Math.round(top); y < height; y++) if (!cells[y * width + x]) cells[y * width + x] = 1;
  }
  for (let n = 0; n < 9; n++) {
    const x = Math.round(width * (0.08 + 0.4 * n / 8));
    sand.pour(x, Math.round(height * 0.8), 2, 2);
    sand.pour(x, Math.round(height * 0.7), 2, 6);
    sand.pour(x, Math.round(height * 0.72), 3, 6);
  }
}
function show() {
  sand.paint();
  context.putImageData(image, 0, 0);
}
const pourAll = () => {
  for (const hand of hands.values()) {
    const steps = Math.max(1, Math.round(Math.hypot(hand.x - hand.fromX, hand.y - hand.fromY) / 2));
    for (let i = 1; i <= steps; i++) sand.pour(Math.round(hand.fromX + (hand.x - hand.fromX) * i / steps), Math.round(hand.fromY + (hand.y - hand.fromY) * i / steps), $("size").valueAsNumber, what);
    hand.fromX = hand.x;
    hand.fromY = hand.y;
  }
};
function tick(now) {
  frame = requestAnimationFrame(tick);
  // Sixty steps a second on every screen, and no catching up after a pause
  if (now - last < 15) return;
  last = now;
  pourAll();
  const began = performance.now();
  if (!isPaused) sand.step();
  sand.paint();
  spent += performance.now() - began;
  context.putImageData(image, 0, 0);
  if (++count === 30) {
    $("speed").textContent = isPaused ? "Paused. You can still pour." : `${(width * height).toLocaleString("en")} grains worked out in ${(spent / count).toFixed(1)} ms`;
    spent = count = 0;
  }
}

/* Pouring */
const spot = (event) => {
  const box = canvas.getBoundingClientRect();
  return { x: (event.clientX - box.x) / box.width * width, y: (event.clientY - box.y) / box.height * height };
};
canvas.addEventListener("pointerdown", (event) => {
  if (event.button) return;
  canvas.setPointerCapture(event.pointerId);
  const { x, y } = spot(event);
  hands.set(event.pointerId, { x, y, fromX: x, fromY: y });
});
canvas.addEventListener("pointermove", (event) => {
  const hand = hands.get(event.pointerId);
  if (hand) Object.assign(hand, spot(event));
});
for (const type of ["pointerup", "pointercancel"]) {
  canvas.addEventListener(type, (event) => {
    if (!hands.has(event.pointerId)) return;
    pourAll();
    hands.delete(event.pointerId);
  });
}
/* The same with keys. Space can be held while the arrows move. */
const hand = { x: 0.3, y: 0.2 }, ring = Object.assign(document.createElement("i"), { className: "ring", hidden: true });
canvas.after(ring);
const aim = () => {
  ring.hidden = false;
  ring.style.left = `${canvas.offsetLeft + hand.x * canvas.clientWidth}px`;
  ring.style.top = `${canvas.offsetTop + hand.y * canvas.clientHeight}px`;
  const held = hands.get("keys");
  if (held) Object.assign(held, { x: hand.x * width, y: hand.y * height });
};
canvas.addEventListener("keydown", (event) => {
  const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
  if (event.ctrlKey || event.metaKey || event.altKey || (!move && event.key !== " ")) return;
  event.preventDefault();
  if (move) {
    hand.x = Math.min(1, Math.max(0, hand.x + move[0] * 0.02));
    hand.y = Math.min(1, Math.max(0, hand.y + move[1] * 0.03));
  } else if (!hands.has("keys")) {
    const x = hand.x * width, y = hand.y * height;
    hands.set("keys", { x, y, fromX: x, fromY: y });
  }
  aim();
});
canvas.addEventListener("keyup", (event) => event.key === " " && hands.delete("keys"));
canvas.addEventListener("blur", () => {
  hands.delete("keys");
  ring.hidden = true;
});

for (const [i, [name, kind, colour]] of KINDS.entries()) {
  const item = document.createElement("label");
  item.innerHTML = `<input type="radio" name="kind" class="sr-only"><i></i>${name}`;
  item.firstChild.checked = !i;
  if (colour) item.children[1].style.background = colour;
  item.firstChild.addEventListener("change", () => what = kind);
  $("kinds").append(item);
}
const label = () => $("pause").textContent = isPaused ? "Play" : "Pause";
$("pause").addEventListener("click", () => {
  isPaused = !isPaused;
  label();
});
$("empty").addEventListener("click", () => {
  sand.start(width, height);
  show();
  $("said").textContent = "The box is empty";
});
label();
try {
  await load();
  new ResizeObserver(size).observe(canvas);
  size();
  frame = requestAnimationFrame(tick);
} catch {
  $("speed").textContent = "This browser couldn’t start the sand. It needs WebAssembly, which may be switched off here.";
  for (const id of ["pause", "empty"]) $(id).disabled = true;
}
