const $ = (id) => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)");
const TIMES = ["4 pm", "5 pm", "6 pm", "7 pm", "8 pm", "9 pm"];
document.querySelector(".times").innerHTML = TIMES.map((time) => `<label><input type="radio" name="time" value="${time}" required>${time}</label>`).join("");

/** What the assistant wants to put in each field. It is a script. */
const WANTS = [
  ["name", "Name", "Jun Ramos"],
  ["phone", "Mobile number", "0917 555 0142"],
  ["sport", "Court", "Badminton"],
  ["people", "Players", "4"],
  ["time", "Start time", "7 pm"],
  ["note", "Note", "Two of us are left-handed. Do you lend rackets?"],
];
const field = (name) => document.querySelector(`[data-field="${name}"]`);
const target = (name, value) => name === "time" ? document.querySelector(`[name="time"][value="${value}"]`).parentElement : $(name);
let mine = new Set();
let run = null;
let paused = Promise.resolve();
let release = null;
let place = { x: 0, y: 0 };
let busyWith = null;

const wait = (ms, signal) => new Promise((resolve, reject) => {
  if (signal.aborted) return reject(signal.reason);
  const stop = () => {
    clearTimeout(timer);
    reject(signal.reason);
  };
  const timer = setTimeout(() => {
    signal.removeEventListener("abort", stop);
    resolve();
  }, ms);
  signal.addEventListener("abort", stop, { once: true });
});
/** The point to press, measured inside the wrapper so scrolling doesn't matter. */
function spot(el) {
  const box = el.getBoundingClientRect();
  const home = $("cursor").offsetParent.getBoundingClientRect();
  return { x: box.left - home.left + Math.min(box.width * 0.55, 190), y: box.top - home.top + Math.min(box.height * 0.55, 30) };
}
async function moveTo(el, signal) {
  const to = spot(el);
  const far = Math.hypot(to.x - place.x, to.y - place.y);
  const at = ({ x, y }) => `translate(${x}px, ${y}px)`;
  // A slight arc looks like a hand, a straight line looks like a machine
  const middle = { x: (place.x + to.x) / 2 + (to.y - place.y) * 0.12, y: (place.y + to.y) / 2 - (to.x - place.x) * 0.12 };
  const animation = $("cursor").animate([{ transform: at(place) }, { transform: at(middle) }, { transform: at(to) }], {
    duration: still.matches ? 0 : 320 + far * 0.9,
    easing: "cubic-bezier(0.4, 0, 0.2, 1)",
    fill: "forwards",
  });
  const stop = () => animation.pause();
  signal.addEventListener("abort", stop, { once: true });
  await Promise.race([animation.finished, new Promise((_, reject) => signal.addEventListener("abort", () => {
    const now = new DOMMatrix(getComputedStyle($("cursor")).transform);
    place = { x: now.e, y: now.f };
    reject(signal.reason);
  }, { once: true }))]);
  place = to;
  if (!still.matches) $("cursor").firstElementChild.animate({ scale: [1, 0.8, 1] }, 200);
}
async function fill(name, label, value, signal) {
  const el = target(name, value);
  $("doing").textContent = `Filling in ${label.toLowerCase()}`;
  await moveTo(el, signal);
  field(name).classList.add("is-theirs");
  await wait(220, signal);
  const input = $(name);
  if (name === "time") el.firstChild.checked = true;
  else if (input.type === "number" || input.tagName === "SELECT" || still.matches) input.value = value;
  else {
    for (let i = 1; i <= value.length; i++) {
      input.value = value.slice(0, i);
      await wait(28 + Math.random() * 55, signal);
    }
  }
  await wait(320, signal);
}

function take(name) {
  if (mine.has(name)) return;
  mine.add(name);
  field(name).classList.remove("is-theirs");
  field(name).querySelector("small").textContent = "Yours. The assistant won’t change it.";
  if (busyWith?.name === name) busyWith.stopper.abort();
}
for (const [name] of WANTS) {
  field(name).addEventListener("focusin", () => take(name));
  field(name).addEventListener("pointerdown", () => take(name));
}

async function start() {
  const all = run = {};
  mine = new Set();
  $("form").reset();
  for (const small of document.querySelectorAll(".field small")) small.textContent = "";
  $("again").hidden = true;
  $("pause").hidden = false;
  $("doing").textContent = "Reading your message";
  place = { x: $("cursor").offsetParent.clientWidth * 0.75, y: 0 };
  $("cursor").getAnimations().forEach((animation) => animation.cancel());
  $("cursor").style.transform = `translate(${place.x}px, ${place.y}px)`;
  $("cursor").classList.add("is-here");
  await new Promise((resolve) => setTimeout(resolve, 900));
  for (const [name, label, value] of WANTS) {
    await paused;
    if (run !== all) return;
    if (mine.has(name)) continue;
    const stopper = new AbortController();
    busyWith = { name, stopper };
    try {
      await fill(name, label, value, stopper.signal);
      field(name).querySelector("small").textContent = "Filled in by the assistant";
    } catch (error) {
      if (error.name !== "AbortError") throw error;
      // Clear a half typed value, unless it is already being typed over
      if (mine.has(name)) {
        if (name !== "time" && value.startsWith($(name).value)) $(name).value = "";
        $("doing").textContent = `${label} is yours`;
        await new Promise((resolve) => setTimeout(resolve, 500));
      } else {
        // Paused half way. Do this field again afterwards.
        await paused;
        if (run !== all) return;
        if (!mine.has(name)) {
          busyWith = { name, stopper: new AbortController() };
          await fill(name, label, value, busyWith.stopper.signal).then(() => (field(name).querySelector("small").textContent = "Filled in by the assistant"), () => {});
        }
      }
    }
    field(name).classList.remove("is-theirs");
    busyWith = null;
  }
  await paused;
  if (run !== all) return;
  $("doing").textContent = "Done. Check it, then book it yourself.";
  await moveTo($("book"), new AbortController().signal);
  $("cursor").classList.remove("is-here");
  finish();
}
function finish() {
  $("pause").hidden = true;
  $("again").hidden = false;
}
function pause(isPaused) {
  $("pause").ariaPressed = String(isPaused);
  $("pause").textContent = isPaused ? "Carry on" : "Pause";
  if (isPaused) {
    paused = new Promise((resolve) => (release = resolve));
    busyWith?.stopper.abort();
    $("doing").textContent = "Paused";
  } else release?.();
}
$("pause").addEventListener("click", () => pause($("pause").ariaPressed !== "true"));
addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !$("pause").hidden && $("pause").ariaPressed !== "true" && !document.querySelector("#controls:popover-open")) pause(true);
});
$("again").addEventListener("click", () => {
  start();
  $("pause").focus();
});
$("form").addEventListener("submit", (event) => {
  event.preventDefault();
  run = null;
  pause(false);
  $("cursor").classList.remove("is-here");
  const data = new FormData($("form"));
  $("doing").textContent = `${data.get("sport")} for ${data.get("people")} at ${data.get("time")}. This is a demo, so nothing was booked.`;
  finish();
});
start();
