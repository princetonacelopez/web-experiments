import { island } from "../shared/island.js";

const $ = (id) => document.getElementById(id);
const phone = $("phone");
const scroller = $("scroller");
const sheet = $("sheet");
const grip = $("grip");
phone.insertAdjacentHTML("afterbegin", island);

$("stops").innerHTML = [
  ["8:00 am", "Ferry pier", "Fill your bottle at the ticket office"],
  ["8:40 am", "Coconut road", "Flat, and shaded until ten"],
  ["9:30 am", "Crater lake", "Swim here. Bring a towel."],
  ["11:00 am", "Ridge", "The steep part. 25 minutes up."],
  ["12:15 pm", "Lighthouse", "Lunch on the wall, out of the wind"],
  ["2:00 pm", "Fish market", "Closed by now, but the café is open"],
  ["2:45 pm", "Ferry pier", "Boat back at 4 pm"],
].map(([time, place, note]) =>
  `<li><time>${time}</time><span>${place}<small>${note}</small></span></li>`
).join("");

const NAMES = ["Small", "Half", "Full"];
let stops = [0, 0, 0];
let size = 1;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function measure() {
  const height = phone.clientHeight;
  phone.style.setProperty("--h", `${height}px`);
  stops = [0, Math.round(height * 0.38), height - 128];
  phone.querySelectorAll(".stop").forEach((el, i) => (el.style.top = `${stops[i]}px`));
  // Snapping would pull it back to the old stop while the stops are moving
  scroller.classList.add("is-held");
  scroller.scrollTop = stops[size];
  requestAnimationFrame(() => {
    scroller.classList.remove("is-held");
    scroller.scrollTop = stops[size];
  });
}

function setSize(next) {
  size = Math.max(0, Math.min(2, next));
  scroller.scrollTo({ top: stops[size], behavior: still() ? "auto" : "smooth" });
  describe();
}
function describe() {
  grip.setAttribute("aria-valuenow", size);
  grip.setAttribute("aria-valuetext", NAMES[size]);
}

let frame = 0;
scroller.addEventListener("scroll", () => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    const at = scroller.scrollTop;
    phone.style.setProperty("--shade", Math.max(0, (at - stops[1]) / (stops[2] - stops[1])) * 0.4);
    sheet.classList.toggle("is-full", at > stops[2] - 4);
    const nearest = stops.reduce((best, stop, i) => Math.abs(stop - at) < Math.abs(stops[best] - at) ? i : best, 0);
    if (!drag && nearest !== size && stops.some((stop) => Math.abs(stop - at) < 2)) {
      size = nearest;
      describe();
    }
  });
});

/* Touch scrolls the sheet by itself. A mouse needs help to drag it. */
let drag = null;
grip.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "touch" || event.button !== 0) return;
  drag = { id: event.pointerId, y: event.clientY, top: scroller.scrollTop, moved: 0, speed: 0, last: event.clientY };
  grip.setPointerCapture(event.pointerId);
  scroller.classList.add("is-held");
});
grip.addEventListener("pointermove", (event) => {
  if (event.pointerId !== drag?.id) return;
  const by = drag.y - event.clientY;
  drag.moved = Math.max(drag.moved, Math.abs(by));
  drag.speed = drag.speed * 0.5 + (drag.last - event.clientY) * 0.5;
  drag.last = event.clientY;
  scroller.scrollTop = drag.top + by;
});
let ignoreClick = false;
const release = (event) => {
  if (event.pointerId !== drag?.id) return;
  const { moved, speed } = drag;
  drag = null;
  ignoreClick = moved > 5;
  const aim = scroller.scrollTop + speed * 12;
  if (ignoreClick) {
    setSize(stops.reduce((best, stop, i) => Math.abs(stop - aim) < Math.abs(stops[best] - aim) ? i : best, 0));
  }
  // Snapping comes back once the glide has ended
  setTimeout(() => scroller.classList.remove("is-held"), 450);
};
grip.addEventListener("pointerup", release);
grip.addEventListener("pointercancel", release);

grip.addEventListener("click", () => {
  if (ignoreClick) ignoreClick = false;
  else setSize(size === 2 ? 0 : size + 1);
});
grip.addEventListener("keydown", (event) => {
  const next = {
    ArrowUp: size + 1,
    ArrowRight: size + 1,
    ArrowDown: size - 1,
    ArrowLeft: size - 1,
    Home: 0,
    End: 2,
    Escape: 0,
  }[event.key];
  if (event.key === "Enter" || event.key === " ") grip.click();
  else if (next !== undefined) setSize(next);
  else return;
  event.preventDefault();
});

new ResizeObserver(measure).observe(phone);
measure();
describe();
