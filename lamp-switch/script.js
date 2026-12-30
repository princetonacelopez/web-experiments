const root = document.documentElement;
const cord = document.getElementById("cord");
const bulb = document.getElementById("bulb");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

const isLight = () =>
  root.dataset.theme ? root.dataset.theme === "light" : matchMedia("(prefers-color-scheme: light)").matches;
const describe = () => cord.setAttribute("aria-pressed", String(isLight()));

let running = false;
async function flip() {
  if (running) return;
  const turnOn = !isLight();
  if (!document.startViewTransition || reduced.matches) {
    globalThis.toggleTheme();
    describe();
    return;
  }
  running = true;
  const box = bulb.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.classList.toggle("is-dimming", !turnOn);
  const transition = document.startViewTransition(() => {
    globalThis.toggleTheme();
    describe();
  });
  try {
    await transition.ready;
    // On: light grows out of the bulb. Off: it shrinks back into it.
    const circles = [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`];
    root.animate({ clipPath: turnOn ? circles : circles.reverse() }, {
      duration: turnOn ? 700 : 500,
      easing: turnOn ? "cubic-bezier(0.4, 0, 0.2, 1)" : "cubic-bezier(0.5, 0, 0.2, 1)",
      fill: "both",
      pseudoElement: turnOn ? "::view-transition-new(root)" : "::view-transition-old(root)",
    });
    await transition.finished;
  } catch {
    // Skipped, for example because the tab was hidden. The theme still changed.
  }
  root.classList.remove("is-dimming");
  running = false;
}

let pull = null;
let pulled = false;
cord.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || pull) return;
  pull = { id: event.pointerId, y: event.clientY, far: 0 };
  pulled = false;
  cord.setPointerCapture(event.pointerId);
});
cord.addEventListener("pointermove", (event) => {
  if (event.pointerId !== pull?.id) return;
  const by = Math.max(0, event.clientY - pull.y);
  // The further it goes, the harder it gets
  pull.far = 60 * (1 - Math.exp(-by / 60));
  if (by > 4) pulled = true;
  cord.style.setProperty("--pull", `${pull.far}px`);
});
const release = (event) => {
  if (event.pointerId !== pull?.id) return;
  const { far } = pull;
  pull = null;
  if (!pulled) return; // A plain press is handled as a click
  spring(far);
  if (event.type === "pointerup" && far > 22) flip();
};
cord.addEventListener("pointerup", release);
cord.addEventListener("pointercancel", release);
cord.addEventListener("click", (event) => {
  if (pulled && event.detail !== 0) {
    pulled = false;
    return;
  }
  spring(26);
  flip();
});

/** Let the cord bounce back from `from` pixels. */
let frame = 0;
function spring(from) {
  cancelAnimationFrame(frame);
  if (reduced.matches) return cord.style.setProperty("--pull", "0px");
  const began = performance.now();
  const step = (now) => {
    const t = Math.max(0, now - began) / 1000;
    const at = from * Math.exp(-7 * t) * Math.cos(26 * t);
    cord.style.setProperty("--pull", `${Math.max(-10, at)}px`);
    if (t < 0.9) frame = requestAnimationFrame(step);
    else cord.style.setProperty("--pull", "0px");
  };
  step(began);
}

// The button in the header changes the theme too, so keep the state right
document.querySelector("[data-theme-toggle]").addEventListener("click", () => setTimeout(describe));
describe();
