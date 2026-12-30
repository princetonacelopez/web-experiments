import { island } from "../shared/island.js";

const places = [
  { name: "Fish market", note: "Open from 5 am. Gone by nine.", x: 24, y: 58 },
  { name: "Lighthouse", note: "121 steps. The door is on the sea side.", x: 74, y: 27 },
  { name: "Crater lake", note: "Cold, clear and good for swimming.", x: 49, y: 49 },
  { name: "Ferry pier", note: "Boats at 7 am, noon and 4 pm.", x: 62, y: 74 },
];
const map = document.getElementById("map");
map.innerHTML = island;

places.forEach((place, i) => {
  const pin = document.createElement("button");
  pin.type = "button";
  pin.className = "pin";
  pin.setAttribute("aria-label", place.name);
  pin.setAttribute("aria-describedby", `tip-${i}`);
  pin.style.anchorName = `--pin-${i}`;
  const tip = document.createElement("span");
  tip.className = "tip";
  tip.id = `tip-${i}`;
  tip.setAttribute("role", "tooltip");
  tip.style.positionAnchor = `--pin-${i}`;
  tip.innerHTML =
    `<span class="tip-body"><strong>${place.name}</strong>${place.note}</span>`;
  map.append(pin, tip);

  const move = (x, y) => {
    place.x = Math.max(3, Math.min(97, x));
    place.y = Math.max(4, Math.min(96, y));
    pin.style.setProperty("--x", place.x);
    pin.style.setProperty("--y", place.y);
  };
  move(place.x, place.y);

  let held = null;
  pin.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || held) return;
    held = { id: event.pointerId, px: event.clientX, py: event.clientY, x: place.x, y: place.y };
    pin.setPointerCapture(event.pointerId);
    pin.classList.add("is-held");
    pin.focus({ preventScroll: true });
  });
  pin.addEventListener("pointermove", (event) => {
    if (event.pointerId !== held?.id) return;
    move(
      held.x + (event.clientX - held.px) / map.clientWidth * 100,
      held.y + (event.clientY - held.py) / map.clientHeight * 100,
    );
  });
  for (const type of ["pointerup", "pointercancel"]) {
    pin.addEventListener(type, (event) => {
      if (event.pointerId !== held?.id) return;
      held = null;
      pin.classList.remove("is-held");
    });
  }
  pin.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const by = event.shiftKey ? 8 : 2;
    const step = {
      ArrowLeft: [-by, 0],
      ArrowRight: [by, 0],
      ArrowUp: [0, -by],
      ArrowDown: [0, by],
    }[event.key];
    if (!step) return;
    event.preventDefault();
    map.classList.remove("is-quiet");
    move(place.x + step[0], place.y + step[1]);
  });
});

// Escape hides a label that is in the way, until the next move
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") map.classList.add("is-quiet");
});
map.addEventListener("pointerover", () => map.classList.remove("is-quiet"));
map.addEventListener("focusin", () => map.classList.remove("is-quiet"));
