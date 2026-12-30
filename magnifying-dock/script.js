const glyph = (background, inner) =>
  `<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="15" fill="${background}"/>${inner}</svg>`;
const apps = [
  { name: "Notes", text: "Ask Lola how long the rice sat before she fried it.", icon: glyph("#f2c14e", '<path d="M18 22h28M18 32h28M18 42h17" stroke="#5a4208" stroke-width="4" stroke-linecap="round"/>') },
  { name: "Mail", text: "Two new messages, one from the ferry office.", icon: glyph("#2f7fc1", '<rect x="13" y="19" width="38" height="27" rx="4" fill="#fff"/><path d="m15 22 17 13 17-13" fill="none" stroke="#2f7fc1" stroke-width="3.5" stroke-linejoin="round"/>') },
  { name: "Calendar", text: "Dentist on Thursday at 10 am.", icon: glyph("#fff", '<path d="M0 15A15 15 0 0 1 15 0h34a15 15 0 0 1 15 15v5H0Z" fill="#d9442f"/><path d="M24 32h13L29 51" fill="none" stroke="#222" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>') },
  { name: "Maps", text: "14 km around the island, about 7 hours on foot.", icon: glyph("#4d9a5b", '<path d="M10 46c12-12 16 4 26-6S42 20 55 16" fill="none" stroke="#dff0d8" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 9"/><circle cx="46" cy="21" r="8" fill="#fff"/><circle cx="46" cy="21" r="3.5" fill="#d9442f"/>') },
  { name: "Music", text: "Low Tide Radio, side B.", icon: glyph("#8268c9", '<path d="M26 44V20l20-4v24" fill="none" stroke="#fff" stroke-width="4.5" stroke-linejoin="round"/><circle cx="21" cy="44" r="6" fill="#fff"/><circle cx="41" cy="40" r="6" fill="#fff"/>') },
  { name: "Photos", text: "31 pictures from the crater lake.", icon: glyph("#1d5a68", '<circle cx="44" cy="21" r="6" fill="#f2c14e"/><path d="m8 50 17-22 12 14 7-8 12 16Z" fill="#a9d0da"/>') },
  { name: "Clock", text: "Alarm at 6:15 am, weekdays.", icon: glyph("#20201e", '<circle cx="32" cy="32" r="19" fill="#fff"/><path d="M32 21v11l8 6" fill="none" stroke="#20201e" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>') },
];

const $ = (id) => document.getElementById(id);
const dock = $("dock");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const GROW = 0.75; // How much larger the nearest icon gets
const REACH = 2.6; // How far the effect spreads, in icons

const buttons = apps.map((app, i) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "app";
  button.setAttribute("aria-label", app.name);
  button.setAttribute("aria-pressed", "false");
  button.tabIndex = i ? -1 : 0;
  button.innerHTML = `${app.icon}<span class="label" aria-hidden="true">${app.name}</span>`;
  button.addEventListener("click", (event) => {
    if (event.detail === 0 || !wasTouch) open(i);
  });
  dock.append(button);
  return button;
});

let opened = -1;
function open(index) {
  opened = opened === index ? -1 : index;
  buttons.forEach((el, i) => el.setAttribute("aria-pressed", String(i === opened)));
  $("window").hidden = opened < 0;
  $("status").textContent = opened < 0 ? `${apps[index].name} closed` : `${apps[index].name} open. ${apps[index].text}`;
  if (opened < 0) return;
  $("name").textContent = apps[index].name;
  $("text").textContent = apps[index].text;
  if (reduced.matches) return;
  buttons[index].querySelector("svg").animate(
    { translate: ["0 0", "0 -22px", "0 0", "0 -8px", "0 0"] },
    { duration: 620, easing: "ease-in-out" },
  );
}
$("close").addEventListener("click", () => {
  const last = opened;
  open(last);
  buttons[last].focus();
});

/** `at` is a place along the row, in icons. Null puts everything back. */
function magnify(at) {
  let near = -1;
  buttons.forEach((button, i) => {
    const away = at === null ? Infinity : Math.abs(i + 0.5 - at);
    if (away <= 0.5) near = i;
    const scale = away < REACH && !reduced.matches
      ? 1 + GROW * Math.cos(away / REACH * Math.PI / 2) ** 2
      : 1;
    button.style.setProperty("--scale", scale.toFixed(3));
  });
  buttons.forEach((button, i) => button.classList.toggle("is-near", i === near));
  return near;
}

/** The row grows while you use it, so measure against its current width. */
function placeOf(event) {
  let at = 0;
  for (const button of buttons) {
    const box = button.getBoundingClientRect();
    if (event.clientX < box.left) return at;
    if (event.clientX <= box.right) return at + (event.clientX - box.left) / box.width;
    at += 1;
  }
  return at;
}

let wasTouch = false;
let settle = 0;
const track = (event) => {
  // Ease into the first size, then follow the pointer exactly
  if (!settle) settle = setTimeout(() => dock.classList.add("is-tracking"), 200);
  return magnify(Math.max(0.01, Math.min(apps.length - 0.01, placeOf(event))));
};
const leave = () => {
  clearTimeout(settle);
  settle = 0;
  dock.classList.remove("is-tracking");
  const focused = buttons.findIndex((el) => el.matches(":focus-visible"));
  magnify(focused < 0 ? null : focused + 0.5);
};
dock.addEventListener("pointerdown", (event) => {
  wasTouch = event.pointerType === "touch";
  if (!wasTouch) return;
  dock.setPointerCapture(event.pointerId);
  track(event);
});
dock.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "touch" || dock.hasPointerCapture(event.pointerId)) track(event);
});
dock.addEventListener("pointerup", (event) => {
  if (event.pointerType !== "touch") return;
  const box = dock.getBoundingClientRect();
  const near = track(event);
  // Sliding up and away before letting go cancels
  if (near >= 0 && event.clientY > box.top - 60) open(near);
  leave();
});
dock.addEventListener("pointercancel", leave);
dock.addEventListener("pointerleave", leave);

dock.addEventListener("focusin", (event) => {
  if (event.target.matches(":focus-visible")) leave();
});
dock.addEventListener("focusout", () => setTimeout(leave));
dock.addEventListener("keydown", (event) => {
  const at = buttons.indexOf(document.activeElement);
  const target = {
    ArrowLeft: at - 1,
    ArrowRight: at + 1,
    Home: 0,
    End: apps.length - 1,
  }[event.key];
  if (at < 0 || !buttons[target]) return;
  event.preventDefault();
  buttons[at].tabIndex = -1;
  buttons[target].tabIndex = 0;
  buttons[target].focus();
});
open(3);
