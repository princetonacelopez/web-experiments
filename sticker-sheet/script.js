import { stickers } from "./art.js";

const $ = (id) => document.getElementById(id);
const desk = $("desk"), lid = $("lid"), sheet = $("sheet");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const KEY = "sticker-sheet";
const saved = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
})();
desk.style.position = "relative";
let top = 1, last = null;

const all = stickers.map(({ name, art }) => {
  const slot = document.createElement("div");
  slot.className = "slot";
  slot.style.setProperty("--art", art);
  sheet.append(slot);
  const element = document.createElement("button");
  element.type = "button";
  element.className = "sticker";
  element.style.setProperty("--art", art);
  element.innerHTML = '<span class="front"><b><i></i></b></span><span class="flap"><b><i></i></b></span>';
  desk.append(element);
  const item = {
    name, slot, element,
    on: saved[name] ?? null, // Place on the lid, as fractions of its size
    x: 0, y: 0, turn: saved[name]?.turn ?? 0, sway: 0, lean: -38,
    peel: 0, lift: 0, to: { peel: 0, lift: 0 }, speed: { peel: 0, lift: 0 },
    glide: null, held: false,
  };
  if (item.on) element.style.setProperty("--z", ++top);
  listen(item);
  return item;
});

/* Where things are */
const boxIn = (element) => {
  const a = element.getBoundingClientRect(), b = desk.getBoundingClientRect();
  return { x: a.x - b.x, y: a.y - b.y, w: a.width, h: a.height };
};
function homeOf(item) {
  const box = boxIn(item.on ? lid : item.slot);
  return item.on ? [box.x + item.on.x * box.w, box.y + item.on.y * box.h] : [box.x + box.w / 2, box.y + box.h / 2];
}
function paint(item) {
  const { style } = item.element, size = item.element.offsetWidth;
  // The square reaches past the picture, so the fold starts at the picture's edge
  const fold = item.peel <= 0.001 ? 0 : size * (0.17 + item.peel * 0.95);
  style.setProperty("--x", item.x);
  style.setProperty("--y", item.y);
  style.setProperty("--turn", item.turn + item.sway);
  style.setProperty("--lean", item.lean);
  style.setProperty("--lift", item.lift);
  style.setProperty("--fold", fold);
  style.setProperty("--mid", size * 0.71 - fold);
}
function label(item) {
  item.element.ariaLabel = `${item.name} sticker, ${item.on ? "on the laptop" : "on the sheet"}`;
}
function layout() {
  for (const item of all) {
    if (item.held) continue;
    item.glide = null;
    [item.x, item.y] = homeOf(item);
    paint(item);
    label(item);
  }
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(all.filter((item) => item.on).map((item) => [item.name, { ...item.on, turn: item.turn }]))));
  } catch {
    // They stay until the page closes
  }
}

/* One loop moves whatever is still moving */
let frame = 0, before = 0;
const wake = () => frame ||= requestAnimationFrame((now) => {
  before = now;
  tick(now);
});
function tick(now) {
  const step = Math.min(0.032, (now - before) / 1000) || 0.008;
  before = now;
  let isMoving = false;
  for (const item of all) {
    let changed = item.held;
    for (const key of ["peel", "lift"]) {
      const gap = item.to[key] - item[key];
      if (Math.abs(gap) < 0.002 && Math.abs(item.speed[key]) < 0.01) {
        if (item[key] !== item.to[key]) item[key] = item.to[key], changed = true;
        continue;
      }
      item.speed[key] += (gap * 190 - item.speed[key] * 24) * step;
      item[key] = Math.max(0, item[key] + item.speed[key] * step);
      changed = true;
    }
    if (item.sway) {
      item.sway *= Math.exp(-step * 9);
      if (Math.abs(item.sway) < 0.05) item.sway = 0;
      changed = true;
    }
    if (item.glide) {
      const [x, y] = homeOf(item);
      const part = calm.matches ? 1 : 1 - Math.exp(-step * 13);
      item.x += (x - item.x) * part;
      item.y += (y - item.y) * part;
      item.turn += (item.glide.turn - item.turn) * part;
      if (Math.hypot(x - item.x, y - item.y) < 0.4) {
        [item.x, item.y] = [x, y];
        item.turn = item.glide.turn;
        item.glide = null;
        press(item);
      }
      changed = true;
    }
    if (changed) paint(item), isMoving = true;
  }
  frame = isMoving ? requestAnimationFrame(tick) : 0;
}
const aim = (item, peel, lift) => {
  item.to = { peel: calm.matches ? 0 : peel, lift };
  if (calm.matches) item.lift = lift;
  wake();
};
const press = (item) => aim(item, 0, 0);

function pickUp(item) {
  item.held = true;
  item.glide = null;
  last = item;
  item.element.classList.add("is-held");
  // It comes off in one pull, then hangs from the fingers with a curled corner
  aim(item, 0.78, 1);
  setTimeout(() => item.held && aim(item, 0.34, 1), 190);
}
function drop(item) {
  item.held = false;
  item.element.classList.remove("is-held");
  const box = boxIn(lid);
  const x = (item.x - box.x) / box.w, y = (item.y - box.y) / box.h;
  if (x > 0 && x < 1 && y > 0 && y < 1) {
    const isNew = !item.on;
    item.on = { x, y };
    item.element.style.setProperty("--z", ++top);
    press(item);
    $("said").textContent = isNew ? `${item.name} stuck on the laptop` : `${item.name} moved`;
  } else goHome(item);
  label(item);
  save();
}
function goHome(item) {
  item.on = null;
  item.glide = { turn: 0 };
  aim(item, 0.34, 1);
  label(item);
  $("said").textContent = `${item.name} back on the sheet`;
}
function turn(item, by) {
  item.turn += by;
  paint(item);
  if (item.on) save();
}

function listen(item) {
  const { element } = item;
  const fingers = new Map();
  let grip = [0, 0], twist = 0;
  const angle = () => {
    const [a, b] = [...fingers.values()];
    return Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
  };
  element.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    const desk0 = desk.getBoundingClientRect();
    fingers.set(event.pointerId, [event.clientX, event.clientY]);
    element.setPointerCapture(event.pointerId);
    if (fingers.size === 2) return twist = angle();
    if (fingers.size > 1) return;
    grip = [event.clientX - desk0.x - item.x, event.clientY - desk0.y - item.y];
    pickUp(item);
  });
  element.addEventListener("pointermove", (event) => {
    if (!fingers.has(event.pointerId)) {
      // A corner lifts under the pointer to say it can be peeled
      if (event.pointerType === "mouse" && !item.glide && item.to.peel !== 0.26) aim(item, 0.26, 0);
      return;
    }
    fingers.set(event.pointerId, [event.clientX, event.clientY]);
    if (fingers.size === 2) {
      const now = angle();
      item.turn += now - twist;
      twist = now;
    } else if (event.pointerId === fingers.keys().next().value) {
      const desk0 = desk.getBoundingClientRect();
      const x = event.clientX - desk0.x - grip[0], y = event.clientY - desk0.y - grip[1];
      // It swings a little behind the hand
      if (!calm.matches) item.sway = Math.max(-22, Math.min(22, item.sway + (x - item.x) * 0.22));
      item.x = Math.max(0, Math.min(desk0.width, x));
      item.y = Math.max(0, Math.min(desk0.height, y));
    }
    wake();
  });
  element.addEventListener("pointerleave", () => !item.held && !item.glide && press(item));
  for (const type of ["pointerup", "pointercancel"]) {
    element.addEventListener(type, (event) => {
      fingers.delete(event.pointerId);
      if (!fingers.size && item.held) drop(item);
    });
  }
  element.addEventListener("wheel", (event) => {
    if (!item.on && !item.held) return;
    event.preventDefault();
    turn(item, event.deltaY > 0 ? 6 : -6);
  }, { passive: false });
  element.addEventListener("focus", () => last = item);
  element.addEventListener("click", (event) => {
    if (event.detail) return; // Only for the keyboard and screen readers
    if (item.on) goHome(item);
    else {
      const used = all.filter((other) => other.on).length;
      item.on = { x: 0.2 + used % 4 * 0.2, y: used % 8 < 4 ? 0.32 : 0.68 };
      item.element.style.setProperty("--z", ++top);
      item.glide = { turn: [-8, 6, -4, 10][used % 4] };
      aim(item, 0.3, 1);
      $("said").textContent = `${item.name} stuck on the laptop. Arrow keys move it.`;
    }
    label(item);
    setTimeout(save, 900);
  });
  element.addEventListener("keydown", (event) => {
    if (!item.on) return;
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (move) {
      const by = event.shiftKey ? 0.06 : 0.015;
      item.on.x = Math.max(0.02, Math.min(0.98, item.on.x + move[0] * by));
      item.on.y = Math.max(0.02, Math.min(0.98, item.on.y + move[1] * by * 1.5));
      if (!item.glide) [item.x, item.y] = homeOf(item);
      paint(item);
    } else if (event.key === "[" || event.key === "]") turn(item, event.key === "]" ? 8 : -8);
    else if (event.key === "Delete" || event.key === "Backspace") goHome(item);
    else return;
    event.preventDefault();
    save();
  });
}

$("turn").addEventListener("click", () => {
  const item = last?.on ? last : all.filter((other) => other.on).at(-1);
  if (item) turn(item, 15);
  $("said").textContent = item ? `${item.name} turned` : "Stick something on first";
});
$("back").addEventListener("click", () => {
  for (const item of all) if (item.on) goHome(item);
  save();
  $("said").textContent = "All stickers are on the sheet";
});
new ResizeObserver(layout).observe(desk);
document.fonts?.ready.then(layout);
layout();
