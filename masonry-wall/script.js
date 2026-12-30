import { photos } from "../shared/photos.js";

const $ = (id) => document.getElementById(id);
const wall = $("wall");
const dialog = $("viewer");
const GAP = 12;
const isNative = CSS.supports("display", "grid-lanes");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

const items = photos.map((photo, i) => {
  const item = document.createElement("li");
  item.innerHTML =
    `<button type="button"><img src="${photo.src}" width="${photo.width}" height="${photo.height}" alt="${photo.alt}" draggable="false"${i > 7 ? ' loading="lazy"' : ""}><span class="name">${photo.title}</span></button>`;
  item.firstChild.addEventListener("click", () => open(i));
  wall.append(item);
  return item;
});

/** Put each photo in the shortest column so far. Reading order stays the same. */
function layout(animate) {
  const size = Number($("size").value);
  wall.style.setProperty("--size", `${size}px`);
  if (isNative) return;
  const width = wall.clientWidth;
  const columns = Math.max(1, Math.floor((width + GAP) / (size + GAP)));
  const column = (width - GAP * (columns - 1)) / columns;
  const heights = Array(columns).fill(0);
  const before = animate && !reduced.matches ? items.map((item) => item.getBoundingClientRect()) : null;
  items.forEach((item, i) => {
    const shortest = heights.indexOf(Math.min(...heights));
    const height = column * photos[i].height / photos[i].width;
    Object.assign(item.style, {
      position: "absolute",
      width: `${column}px`,
      left: `${shortest * (column + GAP)}px`,
      top: `${heights[shortest]}px`,
    });
    heights[shortest] += height + GAP;
  });
  wall.style.height = `${Math.max(...heights) - GAP}px`;
  if (!before) return;
  for (const item of items) for (const animation of item.getAnimations()) animation.cancel();
  items.forEach((item, i) => {
    const now = item.getBoundingClientRect();
    const was = before[i];
    if (Math.abs(was.x - now.x) + Math.abs(was.y - now.y) + Math.abs(was.width - now.width) < 1) return;
    item.animate({
      transformOrigin: ["0 0", "0 0"],
      transform: [`translate(${was.x - now.x}px, ${was.y - now.y}px) scale(${was.width / now.width})`, "none"],
    }, { duration: 380, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  });
}
$("size").addEventListener("input", () => layout(true));
if (wall.clientWidth < 500) $("size").value = 150; // Two columns on a phone
new ResizeObserver(() => layout(false)).observe(wall);
layout(false);

/* One photo at a time */
let current = 0;
function show(index) {
  current = (index + photos.length) % photos.length;
  const photo = photos[current];
  Object.assign($("large"), { src: photo.src, alt: photo.alt });
  $("title").textContent = photo.title;
  $("place").textContent = `${current + 1} of ${photos.length}`;
}
function open(index) {
  show(index);
  dialog.showModal();
}
dialog.addEventListener("close", () => items[current].firstChild.focus());
$("close").addEventListener("click", () => dialog.close());
$("previous").addEventListener("click", () => show(current - 1));
$("next").addEventListener("click", () => show(current + 1));
dialog.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") show(current - 1);
  else if (event.key === "ArrowRight") show(current + 1);
});
let swipe = null;
dialog.addEventListener("pointerdown", (event) => {
  if (event.pointerType !== "mouse" && event.isPrimary) swipe = { id: event.pointerId, x: event.clientX };
});
dialog.addEventListener("pointerup", (event) => {
  if (event.pointerId !== swipe?.id) return;
  const moved = event.clientX - swipe.x;
  swipe = null;
  if (Math.abs(moved) > 48) show(current - Math.sign(moved));
});
dialog.addEventListener("pointercancel", () => (swipe = null));
