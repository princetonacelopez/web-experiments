import { photos } from "../shared/photos.js";
import { stills } from "../shared/pexels.js";

const field = document.getElementById("field");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const POOL = 14;
// Tall and wide pictures take turns, which keeps the trail from looking like a strip
const pictures = [photos[0], stills[1], photos[3], stills[0], photos[1], stills[3], photos[8], stills[4], photos[4], stills[5], photos[6], stills[7]];
const prints = Array.from({ length: POOL }, (_, i) => {
  const image = new Image();
  const picture = pictures[i % pictures.length];
  Object.assign(image, { src: picture.src, alt: "", className: "print", draggable: false, width: picture.width, height: picture.height });
  field.append(image);
  return image;
});
let next = 0;
let last = null; // Where the last print was dropped
let hand = null; // A point that lags behind the pointer, for the direction of travel

function move(x, y) {
  const far = innerWidth < 640 ? 56 : 90;
  hand ??= { x, y };
  if (last && Math.hypot(x - last.x, y - last.y) < (still.matches ? far * 2 : far)) return;
  drop(x, y, { x: x - hand.x, y: y - hand.y });
  hand = last = { x, y };
}
function drop(x, y, push) {
  const image = prints[next % POOL];
  image.style.zIndex = next;
  next += 1;
  image.getAnimations().forEach((animation) => animation.cancel());
  const at = (dx, dy) => `translate(${x + dx}px, ${y + dy}px) translate(-50%, -50%)`;
  if (still.matches) {
    // No flying or growing. It appears, stays a while and fades.
    image.animate({ opacity: [0, 1, 1, 0], transform: Array(4).fill(at(0, 0)), offset: [0, 0.1, 0.8, 1] }, 1600);
    return;
  }
  const lean = Math.max(-14, Math.min(14, push.x * 0.09));
  image.animate(
    [
      { transform: `${at(-push.x * 0.6, -push.y * 0.6)} rotate(${-lean}deg) scale(0.35)`, opacity: 0, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      { transform: `${at(0, 0)} rotate(${lean}deg) scale(1)`, opacity: 1, offset: 0.32 },
      { transform: `${at(push.x * 0.12, push.y * 0.12)} rotate(${lean}deg) scale(1)`, opacity: 1, offset: 0.62, easing: "cubic-bezier(0.5, 0, 0.9, 0.4)" },
      { transform: `${at(push.x * 0.2, push.y * 0.2 + 60)} rotate(${lean * 1.6}deg) scale(0.6)`, opacity: 0 },
    ],
    { duration: 1500 },
  );
}
const inside = (event) => {
  const rect = field.getBoundingClientRect();
  return [event.clientX - rect.x, event.clientY - rect.y];
};
field.addEventListener("pointermove", (event) => {
  // Fast movement arrives in bundles. Reading them all keeps the trail even.
  const parts = event.getCoalescedEvents?.() ?? [];
  for (const part of parts.length ? parts : [event]) move(...inside(part));
});
field.addEventListener("pointerdown", (event) => {
  last = hand = null;
  move(...inside(event));
});
field.addEventListener("pointerleave", () => (last = hand = null));

/* Arrow keys walk an unseen point around the field */
let point = null;
field.addEventListener("keydown", (event) => {
  const step = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[event.key];
  if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  const { clientWidth: width, clientHeight: height } = field;
  point ??= { x: width / 2, y: height / 2 };
  point.x = Math.min(width - 40, Math.max(40, point.x + step[0] * 46));
  point.y = Math.min(height - 40, Math.max(40, point.y + step[1] * 46));
  move(point.x, point.y);
});
