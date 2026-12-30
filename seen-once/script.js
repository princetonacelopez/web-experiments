import { pick } from "../shared/pexels.js";

const $ = (id) => document.getElementById(id);
const pile = $("pile");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const LOOK = 3; // Seconds of looking that each photo has
const SENT = [["reef", "Paolo", "2 min ago"], ["market", "Tess", "9 min ago"], ["daffodil", "Mila", "1 h ago"], ["sunset", "Paolo", "3 h ago"], ["jeepney", "Tess", "5 h ago"]];
const LEAN = [-3, 4, -6, 5, -2, 3];
let shots = [];
let open = null;
let last = 0;

function add({ src, alt, name, ago }, isTop) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = "shot";
  el.innerHTML = `<img alt="" draggable="false"><span>${name}<small>${ago}</small></span><svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" rx="8" pathLength="100"/></svg>`;
  el.firstChild.src = src;
  const shot = { el, alt, name, left: LOOK };
  el.style.setProperty("--lean", LEAN[shots.length % LEAN.length]);
  el.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    el.setPointerCapture(event.pointerId);
    look(shot);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) el.addEventListener(type, hide);
  el.addEventListener("keydown", (event) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    if (!event.repeat) look(shot);
  });
  el.addEventListener("keyup", hide);
  el.addEventListener("blur", hide);
  el.addEventListener("contextmenu", (event) => event.preventDefault());
  // Screen readers send a click with no press before it, so that opens the photo until it runs out
  el.addEventListener("click", (event) => event.detail === 0 && !open && look(shot));
  if (isTop) shots.unshift(shot);
  else shots.push(shot);
  pile.prepend(el);
  if (isTop) pile.append(el);
}
function arrange() {
  shots.forEach(({ el, name }, i) => {
    el.style.setProperty("--up", i);
    el.style.zIndex = shots.length - i;
    el.inert = i > 0;
    el.ariaLabel = `Photo from ${name}. Hold to look.`;
  });
  $("again").hidden = shots.length > 0;
  $("hint").textContent = shots.length ? `${shots.length} ${shots.length === 1 ? "photo" : "photos"}. Hold one to look. You get three seconds.` : "All seen, and gone.";
}
function look(shot) {
  if (shot !== shots[0] || open) return;
  open = shot;
  shot.el.classList.add("is-open");
  $("hint").textContent = shot.alt;
  last = performance.now();
  requestAnimationFrame(tick);
}
function tick(now) {
  if (!open) return;
  open.left -= Math.max(0, now - last) / 1000;
  last = now;
  open.el.style.setProperty("--gone", Math.min(1, 1 - open.left / LOOK));
  if (open.left <= 0) return finish();
  requestAnimationFrame(tick);
}
/** Letting go early keeps the time that is left. */
function hide() {
  if (!open) return;
  open.el.classList.remove("is-open");
  open = null;
  arrange();
}
async function finish() {
  const { el } = open;
  open = null;
  shots.shift();
  const hadFocus = document.activeElement === el;
  el.inert = true;
  navigator.vibrate?.(15);
  arrange();
  if (hadFocus) (shots[0]?.el ?? $("again")).focus({ preventScroll: true });
  if (!still.matches) await el.animate({ scale: [1.06, 0.7], opacity: [1, 0], filter: ["blur(0)", "blur(18px)"], translate: ["0 0", "0 -90px"] }, { duration: 420, easing: "cubic-bezier(0.5, 0, 0.8, 0.4)", fill: "forwards" }).finished;
  el.remove();
}
function deal() {
  shots = [];
  pile.replaceChildren();
  for (const [id, name, ago] of SENT) {
    const [{ src, alt }] = pick(id);
    add({ src, alt, name, ago });
  }
  arrange();
}
$("again").addEventListener("click", () => {
  deal();
  shots[0].el.focus({ preventScroll: true });
  if (!still.matches) [...pile.children].forEach((el, i) => el.animate({ opacity: [0, 1], translate: ["0 -120px", getComputedStyle(el).translate] }, { duration: 420, delay: i * 60, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" }));
});

/* Your own photo goes on top. It never leaves the page. */
let stream = null;
$("camera").addEventListener("click", async () => {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 1280, height: 1280 } });
  } catch {
    $("hint").textContent = "No camera to use. Allow it in the site settings, then try again.";
    return;
  }
  $("live").srcObject = stream;
  $("finder").showModal();
  await $("live").play();
});
$("snap").addEventListener("click", () => {
  const live = $("live");
  const size = Math.min(live.videoWidth, live.videoHeight);
  if (!size) return;
  const canvas = Object.assign(document.createElement("canvas"), { width: 800, height: 800 });
  const pen = canvas.getContext("2d");
  // Kept mirrored, the way you saw yourself
  pen.setTransform(-1, 0, 0, 1, 800, 0);
  pen.drawImage(live, (live.videoWidth - size) / 2, (live.videoHeight - size) / 2, size, size, 0, 0, 800, 800);
  add({ src: canvas.toDataURL("image/jpeg", 0.85), alt: "The photo you just took", name: "You", ago: "now" }, true);
  $("finder").close();
  arrange();
  shots[0].el.focus({ preventScroll: true });
});
$("cancel").addEventListener("click", () => $("finder").close());
$("finder").addEventListener("close", () => {
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
});
deal();
