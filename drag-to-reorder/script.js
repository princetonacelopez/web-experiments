// Fictional songs, with lengths in seconds
const songs = [
  ["Open the Windows", 214],
  ["Jeepney at Dawn", 187],
  ["Salt and Vinegar", 243],
  ["Nobody Called Ben", 201],
  ["The Long Way to Baguio", 326],
  ["Second Umbrella", 178],
  ["Leave a Light On", 268],
].map(([title, length], i) => ({ id: `song-${i}`, title, length }));
const DOORS = 20 * 60 + 30; // 8:30 pm, in minutes

const $ = (id) => document.getElementById(id);
const list = $("songs");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const icon = (path) =>
  `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const minutes = (seconds) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

for (const song of songs) {
  const item = document.createElement("li");
  item.className = "song";
  item.id = song.id;
  item.innerHTML = `
    <button type="button" class="handle" aria-label="Reorder ${song.title}. Use Up and Down.">${
    icon('<path d="M4 6.5h10M4 11.5h10"/>')
  }</button>
    <span class="time"></span>
    <span class="title">${song.title}</span>
    <span class="length">${minutes(song.length)}</span>
    <span class="moves">
      <button type="button" data-step="-1" aria-label="Move ${song.title} up">${
    icon('<path d="M4.5 11 9 6.5 13.5 11"/>')
  }</button>
      <button type="button" data-step="1" aria-label="Move ${song.title} down">${
    icon('<path d="M4.5 7 9 11.5 13.5 7"/>')
  }</button>
    </span>`;
  list.append(item);
}

const songOf = (item) => songs.find(({ id }) => id === item.id);

function updateTimes() {
  let at = DOORS * 60;
  [...list.children].forEach((item, i, all) => {
    const hour = Math.floor(at / 3600);
    const minute = String(Math.floor(at / 60) % 60).padStart(2, "0");
    item.querySelector(".time").textContent = `${hour % 12 || 12}:${minute}`;
    at += songOf(item).length + 30; // Half a minute between songs
    const [up, down] = item.querySelectorAll(".moves button");
    // aria-disabled keeps focus where it is when a song reaches either end
    up.setAttribute("aria-disabled", String(i === 0));
    down.setAttribute("aria-disabled", String(i === all.length - 1));
  });
}
const total = songs.reduce((sum, { length }) => sum + length, 0) +
  30 * (songs.length - 1);
$("total").textContent = `${Math.round(total / 60)} minutes`;

let announceTimer = 0;
function announce(text) {
  $("status").textContent = "";
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => ($("status").textContent = text), 80);
}

const positions = () =>
  new Map(
    [...list.children].map((el) => [el, el.getBoundingClientRect().top]),
  );

/** Move `item` before `reference` and slide everything into place. */
function move(item, reference, before = positions()) {
  const items = [...list.children];
  for (const el of items) {
    for (const animation of el.getAnimations()) animation.cancel();
  }
  const changed = reference !== item && reference !== item.nextElementSibling;
  if (changed) {
    const focused = document.activeElement;
    if (list.moveBefore) list.moveBefore(item, reference);
    else list.insertBefore(item, reference);
    if (item.contains(focused)) focused.focus({ preventScroll: true });
    updateTimes();
    const place = [...list.children].indexOf(item) + 1;
    announce(`${songOf(item).title}, ${place} of ${songs.length}`);
  }
  item.scrollIntoView({ block: "nearest" });
  if (reduced.matches) return;
  for (const el of items) {
    const shift = before.get(el) - el.getBoundingClientRect().top;
    if (Math.abs(shift) < 1) continue;
    el.animate({ translate: [`0 ${shift}px`, "0 0"] }, {
      duration: 260,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    });
  }
}

function moveTo(item, index) {
  const others = [...list.children].filter((el) => el !== item);
  if (index < 0 || index > others.length) return;
  move(item, others[index] ?? null);
}

/* Buttons and keys */
list.addEventListener("click", (event) => {
  const button = event.target.closest("[data-step]");
  if (!button) return;
  const item = button.closest(".song");
  const index = [...list.children].indexOf(item);
  moveTo(item, index + Number(button.dataset.step));
});

list.addEventListener("keydown", (event) => {
  const handle = event.target.closest(".handle");
  if (!handle || drag || event.ctrlKey || event.metaKey || event.altKey) return;
  const item = handle.closest(".song");
  const index = [...list.children].indexOf(item);
  const target = {
    ArrowUp: index - 1,
    ArrowDown: index + 1,
    Home: 0,
    End: songs.length - 1,
  }[event.key];
  if (target === undefined) return;
  event.preventDefault();
  moveTo(item, target);
});

/* Dragging */
let drag = null;

list.addEventListener("pointerdown", (event) => {
  const handle = event.target.closest(".handle");
  if (!handle || drag || event.button !== 0) return;
  const item = handle.closest(".song");
  for (const animation of item.getAnimations()) animation.finish();
  drag = {
    id: event.pointerId,
    handle,
    item,
    startY: event.clientY,
    y: event.clientY,
    startScroll: scrollY,
    reference: item.nextElementSibling,
    frame: 0,
    last: performance.now(),
  };
  handle.setPointerCapture(event.pointerId);
  item.classList.add("is-lifted");
  document.documentElement.classList.add("is-dragging");
  drag.frame = requestAnimationFrame(tick);
});

function follow() {
  const { item, y, startY, startScroll } = drag;
  item.style.translate = `0 ${y - startY + scrollY - startScroll}px`;
  // Layout positions ignore the lifted item's own offset
  const pointer = y - list.getBoundingClientRect().top;
  const others = [...list.children].filter((el) => el !== item);
  const reference =
    others.find((el) => el.offsetTop + el.offsetHeight / 2 > pointer) ?? null;
  if (reference === drag.reference) return;
  drag.reference = reference;
  const items = [...list.children];
  const from = items.indexOf(item);
  const to = reference ? items.indexOf(reference) : items.length;
  const room = item.offsetHeight +
    Number.parseFloat(getComputedStyle(list).rowGap);
  items.forEach((el, i) => {
    if (el === item) return;
    const shift = i > from && i < to ? -room : i < from && i >= to ? room : 0;
    el.style.translate = shift ? `0 ${shift}px` : "";
  });
}

/** Scroll the page while the pointer is near its top or bottom edge. */
function tick(now) {
  if (!drag) return;
  const passed = Math.min(50, now - drag.last);
  drag.last = now;
  const EDGE = 72;
  const above = EDGE - drag.y;
  const below = drag.y - (innerHeight - EDGE);
  const push = above > 0 ? -above : below > 0 ? below : 0;
  if (push) {
    scrollBy(0, Math.max(-1.5, Math.min(1.5, push / EDGE)) * passed * 0.6);
  }
  follow();
  drag.frame = requestAnimationFrame(tick);
}

list.addEventListener("pointermove", (event) => {
  if (event.pointerId === drag?.id) drag.y = event.clientY;
});

function drop(cancelled) {
  if (!drag) return;
  if (!cancelled) follow();
  const { item, handle, id, reference, frame } = drag;
  cancelAnimationFrame(frame);
  drag = null;
  const before = positions();
  item.classList.remove("is-lifted");
  for (const el of list.children) el.style.translate = "";
  document.documentElement.classList.remove("is-dragging");
  if (handle.hasPointerCapture(id)) handle.releasePointerCapture(id);
  move(item, cancelled ? item : reference, before);
  if (cancelled) announce(`${songOf(item).title} put back`);
}
list.addEventListener("pointerup", (event) => {
  if (event.pointerId === drag?.id) drop(false);
});
list.addEventListener("pointercancel", (event) => {
  if (event.pointerId === drag?.id) drop(true);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && drag) {
    event.preventDefault();
    drop(true);
  }
});

updateTimes();
