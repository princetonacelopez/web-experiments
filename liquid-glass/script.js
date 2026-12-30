import { photos } from "../shared/photos.js";
import { addGlass } from "./glass.js";

const $ = (id) => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)");
const PHOTOS = [["erg-chech", "Desert"], ["bahamas", "Reef"], ["carina", "Nebula"]];
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

// Every browser accepts url() here but only Chromium draws it, so this asks for the engine
const isChromium = navigator.userAgentData?.brands.some(({ brand }) => brand === "Chromium") ?? false;
document.documentElement.classList.toggle("bends", isChromium);
const setBend = isChromium
  ? [
    [addGlass("bend-panel", { width: 320, height: 232, radius: 48, edge: 40 }), 78],
    [addGlass("bend-tabs", { width: 336, height: 64, radius: 32, edge: 26 }), 44],
    [addGlass("bend-thumb", { width: 54, height: 34, radius: 17, edge: 15 }), 22],
  ]
  : [];

$("bend").addEventListener("input", setGlass);
$("frost").addEventListener("change", setGlass);
function setGlass() {
  const amount = $("bend").value / 100;
  $("panel").style.setProperty("--at", amount);
  for (const [set, most] of setBend) set(amount * most);
  for (const glass of document.querySelectorAll(".glass")) glass.style.setProperty("--frost", $("frost").checked ? "12px" : "0.6px");
}

/* Moving the panel */
let place = null;
let held = null;
function put(x, y) {
  const { clientWidth: w, clientHeight: h } = $("scene");
  place = { x: clamp(x, 8, Math.max(8, w - 328)), y: clamp(y, 8, Math.max(8, h - 240)) };
  $("panel").style.setProperty("--x", `${place.x}px`);
  $("panel").style.setProperty("--y", `${place.y}px`);
}
$("panel").addEventListener("pointerdown", (event) => {
  if (event.target.closest("input, label, .slider") || event.button) return;
  held = { x: event.clientX - place.x, y: event.clientY - place.y };
  $("panel").setPointerCapture(event.pointerId);
  $("panel").classList.add("is-held");
});
$("panel").addEventListener("pointermove", (event) => held && put(event.clientX - held.x, event.clientY - held.y));
for (const type of ["pointerup", "pointercancel"]) {
  $("panel").addEventListener(type, () => {
    held = null;
    $("panel").classList.remove("is-held");
  });
}
$("grip").addEventListener("keydown", (event) => {
  const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
  if (!way) return;
  event.preventDefault();
  const step = event.shiftKey ? 64 : 16;
  put(place.x + way[0] * step, place.y + way[1] * step);
});
new ResizeObserver(() => {
  const { clientWidth: w, clientHeight: h } = $("scene");
  put(place?.x ?? (w - 320) / 2, place?.y ?? (h - 232) / 2 - 40);
}).observe($("scene"));

/* Tabs */
PHOTOS.forEach(([id, name], i) => {
  const label = document.createElement("label");
  label.innerHTML = `<input type="radio" name="photo">${name}`;
  label.firstChild.checked = i === 0;
  label.firstChild.addEventListener("change", () => choose(id, i));
  $("tabs").append(label);
});
let at = 0;
function choose(id, i) {
  $("photo").src = photos.find((photo) => photo.id === id).src;
  const to = `${i * 108}px`;
  if (!still.matches && i !== at) {
    // The pill stretches while it travels, like a drop
    $("pill").animate({ translate: [`${at * 108}px`, `${(at + i) * 54}px`, to], scale: ["1", "1.35 0.82", "1"] }, { duration: 480, easing: "cubic-bezier(0.3, 1.2, 0.4, 1)" });
  }
  $("pill").style.translate = to;
  at = i;
}
choose(PHOTOS[0][0], 0);
setGlass();
