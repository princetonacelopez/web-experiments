import { photos } from "../shared/photos.js";

const WALL = ["dunes", "io", "lena-delta", "etna", "ganymede", "bahamas", "enceladus", "erg-chech", "aurora"];
const hall = document.getElementById("hall");
const pane = document.getElementById("window");
const strip = document.getElementById("strip");
const isWalk = CSS.supports("(animation-timeline: scroll()) and (animation-range: 0% 100%)") && !matchMedia("(prefers-reduced-motion: reduce)").matches;

hall.style.setProperty("--count", WALL.length);
WALL.forEach((id, i) => {
  const { src, alt, title, width, height } = photos.find((photo) => photo.id === id);
  const item = document.createElement("li");
  // Each photo drifts by its own share, so near and far ones don't move as one sheet
  const middle = i / (WALL.length - 1);
  item.style.cssText = `--shape: ${Math.min(1.7, Math.max(0.8, width / height)).toFixed(3)}; --from: ${Math.min(1, 1 - middle * 0.5).toFixed(2)}; --to: ${Math.max(0, 0.5 - middle * 0.5).toFixed(2)}`;
  item.innerHTML = `<div class="frame"><img src="${src}" alt="${alt}" width="${width}" height="${height}" draggable="false"></div><p>${title}</p>`;
  strip.append(item);
});
// An ordinary scrolling list has to be reachable with the keyboard
if (!isWalk) pane.tabIndex = 0;

/* Sideways wheels, trackpads and drags work as well as scrolling down */
if (isWalk) {
  const ratio = () => (hall.offsetHeight - innerHeight) / (strip.offsetWidth - innerWidth);
  pane.addEventListener("wheel", (event) => {
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) || event.ctrlKey) return;
    event.preventDefault();
    scrollBy({ top: event.deltaX * ratio(), behavior: "instant" });
  }, { passive: false });
  let grip = null;
  let glide = 0;
  pane.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    cancelAnimationFrame(glide);
    grip = { x: event.clientX, time: event.timeStamp, speed: 0 };
    pane.setPointerCapture(event.pointerId);
  });
  pane.addEventListener("pointermove", (event) => {
    if (!grip) return;
    const dx = grip.x - event.clientX;
    grip.speed = grip.speed * 0.6 + (dx / Math.max(1, event.timeStamp - grip.time)) * 0.4;
    Object.assign(grip, { x: event.clientX, time: event.timeStamp });
    scrollBy({ top: dx * ratio(), behavior: "instant" });
  });
  for (const type of ["pointerup", "pointercancel"]) {
    pane.addEventListener(type, () => {
      if (!grip) return;
      let speed = type === "pointerup" ? grip.speed : 0;
      grip = null;
      let last = performance.now();
      const coast = (now) => {
        scrollBy({ top: speed * (now - last) * ratio(), behavior: "instant" });
        speed *= 0.995 ** (now - last);
        last = now;
        if (Math.abs(speed) > 0.02) glide = requestAnimationFrame(coast);
      };
      glide = requestAnimationFrame(coast);
    });
  }
  // The arrow keys people reach for in a sideways gallery
  addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step || event.altKey || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    scrollBy({ top: step * innerWidth * 0.4 * ratio(), behavior: "smooth" });
  });
}
