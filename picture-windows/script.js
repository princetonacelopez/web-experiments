import { pick } from "../shared/pexels.js";
const $ = (id) => document.getElementById(id);
const map = $("map");
const PHOTOS = pick("surf", "rocks", "orchid", "dandelion");
const panes = new Map(); // id → { view, box, node, photo } with view null for a pane that lives only on the map
let photo = PHOTOS[0], count = 0, details = null, scale = 1, area = null;

/* The desktop: every screen when allowed, otherwise the one this page is on */
function screens() {
  if (details) return details.screens.map((item) => ({ left: item.left, top: item.top, width: item.width, height: item.height, availLeft: item.availLeft, availTop: item.availTop, availWidth: item.availWidth, availHeight: item.availHeight, name: item.label || (item.isInternal ? "Built-in screen" : "Screen"), isHere: item === details.currentScreen }));
  const { width, height, availWidth, availHeight, availLeft = 0, availTop = 0 } = screen;
  // A second screen can start at minus or plus thousands. Without permission only this one is known.
  const left = availLeft - (availLeft % width ? availLeft % width : 0), top = availTop > height ? availTop : 0;
  return [{ left, top, width, height, availLeft, availTop, availWidth, availHeight, name: "This screen", isHere: true }];
}
function lay() {
  const all = screens();
  const left = Math.min(...all.map((s) => s.left)), top = Math.min(...all.map((s) => s.top));
  area = { left, top, width: Math.max(...all.map((s) => s.left + s.width)) - left, height: Math.max(...all.map((s) => s.top + s.height)) - top };
  map.style.aspectRatio = `${area.width} / ${area.height}`;
  map.style.setProperty("--shape", area.width / area.height);
  map.querySelectorAll(".screen").forEach((node) => node.remove());
  for (const item of all) {
    const node = Object.assign(document.createElement("div"), { className: "screen" });
    node.style.cssText = `left:${(item.left - left) / area.width * 100}%;top:${(item.top - top) / area.height * 100}%;width:${item.width / area.width * 100}%;height:${item.height / area.height * 100}%`;
    node.append(Object.assign(document.createElement("span"), { textContent: `${item.name}, ${item.width} × ${item.height}` }));
    map.prepend(node);
  }
  scale = map.clientWidth / area.width;
  for (const pane of panes.values()) {
    draw(pane);
    tell(pane);
  }
}
const here = () => screens().find((item) => item.isHere) ?? screens()[0];
const inside = (box) => {
  box.width = Math.min(area.width, Math.max(160, box.width));
  box.height = Math.min(area.height, Math.max(120, box.height));
  box.left = Math.min(area.left + area.width - box.width, Math.max(area.left, box.left));
  box.top = Math.min(area.top + area.height - box.height, Math.max(area.top, box.top));
  return box;
};

/* Panes */
const tell = ({ view }) => view?.postMessage({ area, src: photo.src, alt: photo.alt }, location.origin);
function draw({ box, node, photo: picture }) {
  node.style.cssText = `left:${(box.left - area.left) * scale}px;top:${(box.top - area.top) * scale}px;width:${box.width * scale}px;height:${box.height * scale}px`;
  picture.src = photo.src;
  picture.style.cssText = `width:${area.width * scale}px;height:${area.height * scale}px;translate:${(area.left - box.left) * scale}px ${(area.top - box.top) * scale}px`;
}
function place(pane, now = true) {
  inside(pane.box);
  draw(pane);
  if (!pane.view || !now) return;
  pane.asked = performance.now();
  try {
    pane.view.resizeTo(pane.box.width, pane.box.height);
    pane.view.moveTo(pane.box.left, pane.box.top);
  } catch { /* The window has just closed */ }
}
function remove(id) {
  const pane = panes.get(id), hadFocus = document.activeElement === pane.node;
  pane.view?.close();
  pane.node.remove();
  panes.delete(id);
  if (hadFocus) ([...panes.values()].at(-1)?.node ?? $("open")).focus();
  buttons();
}
function buttons() {
  $("tidy").disabled = $("shut").disabled = !panes.size;
  [...panes.values()].forEach(({ node }, i) => node.setAttribute("aria-label", `Window ${i + 1}`));
}
function open(spot, isDrawn = false) {
  const id = ++count, home = here(), n = (id - 1) % 5;
  const box = inside(spot ?? { width: Math.round(home.availWidth * (0.2 + n % 3 * 0.05)), height: Math.round(home.availHeight * (0.42 - n % 2 * 0.1)), left: Math.round(home.availLeft + home.availWidth * [0.06, 0.66, 0.36, 0.1, 0.62][n]), top: Math.round(home.availTop + home.availHeight * [0.1, 0.14, 0.46, 0.56, 0.52][n]) });
  // Phones and tablets have no loose windows
  const canFloat = !isDrawn && matchMedia("(hover: hover) and (pointer: fine)").matches;
  const view = canFloat ? window.open("./pane.html", `pane-${id}-${Date.now()}`, `popup,left=${box.left},top=${box.top},width=${box.width},height=${box.height}`) : null;
  const node = Object.assign(document.createElement("div"), { className: "pane", tabIndex: 0 });
  node.setAttribute("role", "group");
  node.setAttribute("aria-description", "Arrow keys move it, Shift and arrow keys resize it, Delete closes it");
  const picture = Object.assign(document.createElement("img"), { alt: "", draggable: false });
  node.append(picture);
  map.append(node);
  const pane = { id, view, box, node, photo: picture, asked: 0 };
  panes.set(id, pane);
  draw(pane);
  grab(pane);
  buttons();
  if (!isDrawn) $("said").textContent = view ? "Drag the window around, or drag its copy on the map." : canFloat ? "Your browser blocked the window, so it opened on the map only. Allow pop-ups to get real ones." : "This device has no loose windows, so it opened on the map. Drag it around.";
  return pane;
}
addEventListener("message", ({ data, origin, source }) => {
  if (origin !== location.origin || data !== "ready") return;
  for (const pane of panes.values()) if (pane.view === source) tell(pane);
});

/* Follow real windows as they are dragged */
let held = null;
function watch() {
  requestAnimationFrame(watch);
  for (const pane of panes.values()) {
    if (!pane.view) continue;
    if (pane.view.closed) {
      pane.view = null;
      remove(pane.id);
      continue;
    }
    // A window takes a moment to obey, and some systems never let a page move it. Then the map follows the window.
    if (held === pane || performance.now() - pane.asked < 400) continue;
    const { screenX: left, screenY: top, outerWidth: width, outerHeight: height } = pane.view, { box } = pane;
    if (!width || (left === box.left && top === box.top && width === box.width && height === box.height)) continue;
    pane.box = { left, top, width, height };
    draw(pane);
  }
}
watch();

/* Moving panes on the map */
function grab(pane) {
  const { node } = pane;
  let from = null;
  node.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    node.setPointerCapture(event.pointerId);
    held = pane;
    from = { x: event.clientX, y: event.clientY, left: pane.box.left, top: pane.box.top };
    map.append(node); // In front of the others
    node.focus({ preventScroll: true });
  });
  node.addEventListener("pointermove", (event) => {
    if (!from) return;
    pane.box.left = Math.round(from.left + (event.clientX - from.x) / scale);
    pane.box.top = Math.round(from.top + (event.clientY - from.y) / scale);
    place(pane);
  });
  for (const type of ["pointerup", "pointercancel"]) node.addEventListener(type, () => from = held = null);
  node.addEventListener("keydown", (event) => {
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      remove(pane.id);
      $("said").textContent = `Window closed, ${panes.size} left`;
    }
    if (!move) return;
    event.preventDefault();
    const by = area.width / 50;
    if (event.shiftKey) {
      pane.box.width += Math.round(move[0] * by);
      pane.box.height += Math.round(move[1] * by);
    } else {
      pane.box.left += Math.round(move[0] * by);
      pane.box.top += Math.round(move[1] * by);
    }
    place(pane);
  });
}

$("open").addEventListener("click", () => {
  // The two that were only drawn to show the idea make way for real ones
  for (const pane of [...panes.values()]) if (pane.isSample) remove(pane.id);
  open();
});
$("shut").addEventListener("click", () => {
  for (const id of [...panes.keys()]) remove(id);
  $("said").textContent = "All closed";
});
$("tidy").addEventListener("click", () => {
  // Shared out over the screens, side by side with a small gap
  const all = screens(), list = [...panes.values()], gap = 16;
  for (const [n, home] of all.entries()) {
    const mine = list.filter((_, i) => i % all.length === n), columns = Math.ceil(Math.sqrt(mine.length)), rows = Math.ceil(mine.length / columns);
    for (const [i, pane] of mine.entries()) {
      const row = Math.floor(i / columns), across = row === rows - 1 ? mine.length - columns * (rows - 1) : columns;
      const width = (home.availWidth - gap * (across + 1)) / across, height = (home.availHeight - gap * (rows + 1)) / rows;
      pane.box = { left: Math.round(home.availLeft + gap + i % columns * (width + gap)), top: Math.round(home.availTop + gap + row * (height + gap)), width: Math.round(width), height: Math.round(height) };
      place(pane);
    }
  }
  $("said").textContent = `${list.length} ${list.length === 1 ? "window" : "windows"} lined up`;
});

/* More than one screen */
if ("getScreenDetails" in window) {
  const offer = () => $("ask").hidden = Boolean(details) || !screen.isExtended;
  screen.addEventListener?.("change", () => {
    offer();
    lay();
  });
  const use = async () => {
    try {
      details = await window.getScreenDetails();
      details.addEventListener("screenschange", lay);
      details.addEventListener("currentscreenchange", lay);
      $("said").textContent = details.screens.length > 1 ? `${details.screens.length} screens found. The photo now covers all of them.` : "Only one screen is connected.";
      lay();
    } catch {
      $("said").textContent = "Your other screens are off limits for this page, so it uses this one.";
    }
    offer();
  };
  $("ask").addEventListener("click", use);
  // Allowed on an earlier visit, so there is nothing to ask
  navigator.permissions?.query({ name: "window-management" }).then(({ state }) => state === "granted" && screen.isExtended ? use() : offer()).catch(offer);
}

for (const [i, item] of PHOTOS.entries()) {
  const label = document.createElement("label");
  label.innerHTML = `<input type="radio" name="photo" class="sr-only"><img alt="${item.title}" width="64" height="44">`;
  label.lastChild.src = item.src;
  label.firstChild.checked = !i;
  label.firstChild.addEventListener("change", () => {
    photo = item;
    for (const pane of panes.values()) {
      draw(pane);
      tell(pane);
    }
  });
  $("photos").append(label);
}
addEventListener("pagehide", () => panes.forEach(({ view }) => view?.close()));
lay();
new ResizeObserver(() => {
  scale = map.clientWidth / area.width;
  panes.forEach(draw);
}).observe(map);
for (const [x, y, w, h] of [[0.08, 0.14, 0.3, 0.5], [0.52, 0.34, 0.38, 0.48]]) {
  open({ left: area.left + area.width * x, top: area.top + area.height * y, width: area.width * w, height: area.height * h }, true).isSample = true;
}
