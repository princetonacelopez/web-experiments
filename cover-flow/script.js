import { sleeves } from "./sleeves.js";

const list = document.getElementById("sleeves");
const title = document.getElementById("title");
const artist = document.getElementById("artist");

const slots = sleeves.map((sleeve, i) => {
  const slot = document.createElement("li");
  slot.className = "slot";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "sleeve";
  button.setAttribute("aria-label", `${sleeve.title} by ${sleeve.artist}`);
  button.innerHTML =
    `<svg viewBox="0 0 100 100" aria-hidden="true">${sleeve.art}</svg>`;
  button.addEventListener("click", () => goTo(i));
  // Tabbing to a sleeve brings it to the middle
  button.addEventListener("focus", () => {
    if (button.matches(":focus-visible")) goTo(i);
  });
  slot.append(button);
  return slot;
});
list.append(...slots);

const middleOf = (i) =>
  slots[i].offsetLeft + slots[i].offsetWidth / 2 - list.clientWidth / 2 -
  list.offsetLeft;

function goTo(i, behavior = "auto") {
  list.scrollTo({ left: middleOf(i), behavior });
}

let current = -1;
function update() {
  let nearest = 0;
  for (let i = 1; i < slots.length; i += 1) {
    if (
      Math.abs(middleOf(i) - list.scrollLeft) <
        Math.abs(middleOf(nearest) - list.scrollLeft)
    ) nearest = i;
  }
  if (nearest === current) return;
  slots[current]?.firstChild.removeAttribute("aria-current");
  current = nearest;
  slots[current].firstChild.setAttribute("aria-current", "true");
  title.textContent = sleeves[current].title;
  artist.textContent = sleeves[current].artist;
}

list.addEventListener("scroll", update, { passive: true });
list.addEventListener("keydown", (event) => {
  const target = {
    ArrowLeft: current - 1,
    ArrowRight: current + 1,
    Home: 0,
    End: slots.length - 1,
  }[event.key];
  if (!slots[target]) return;
  event.preventDefault();
  slots[target].firstChild.focus({ preventScroll: true });
  goTo(target);
});

// A mouse wheel only turns one way, so use it to step along the row. Sideways
// trackpad scrolling stays native, and so does the wheel if the page scrolls.
let wheelSum = 0;
let wheelLock = 0;
list.addEventListener("wheel", (event) => {
  const page = document.documentElement;
  if (
    event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY) ||
    page.scrollHeight > page.clientHeight + 1
  ) return;
  event.preventDefault();
  if (event.timeStamp < wheelLock) return;
  wheelSum += event.deltaY;
  if (Math.abs(wheelSum) < 40) return;
  const target = current + Math.sign(wheelSum);
  wheelSum = 0;
  wheelLock = event.timeStamp + 180;
  if (slots[target]) goTo(target);
}, { passive: false });

goTo(Math.floor(slots.length / 2), "instant");
update();

// Browsers without scroll-driven animations get the same turn from script
if (
  !CSS.supports("(animation-timeline: view()) and (animation-range: entry)") &&
  matchMedia("(prefers-reduced-motion: no-preference)").matches
) {
  const turn = [...document.styleSheets]
    .flatMap((sheet) => {
      try {
        return [...sheet.cssRules];
      } catch {
        return []; // Font stylesheet from another origin
      }
    })
    .find((rule) => rule instanceof CSSKeyframesRule && rule.name === "turn");
  const frames = [...turn.cssRules].map((rule) => ({
    offset: Number.parseFloat(rule.keyText) / 100,
    transform: rule.style.transform,
  }));
  const animations = slots.map((slot) => {
    slot.style.position = "relative";
    const animation = slot.firstChild.animate(frames, {
      duration: 1000,
      fill: "both",
    });
    animation.pause();
    return animation;
  });
  const tick = () => {
    slots.forEach((slot, i) => {
      const width = slot.offsetWidth;
      const x = slot.offsetLeft - list.offsetLeft - list.scrollLeft;
      // 0 when the slot is about to enter on the right, 1 once it has left
      const progress = Math.min(
        1,
        Math.max(0, (list.clientWidth - x) / (list.clientWidth + width)),
      );
      animations[i].currentTime = progress * 1000;
      slot.style.zIndex = Math.round(100 - Math.abs(progress - 0.5) * 200);
    });
  };
  list.addEventListener("scroll", tick, { passive: true });
  addEventListener("resize", tick);
  tick();
}
