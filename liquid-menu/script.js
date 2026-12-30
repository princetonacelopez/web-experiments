const $ = (id) => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)");
const ITEMS = [
  ["Photo", "M4 5h16v14H4Zm0 11 5-5 4 4 3-3 4 4M15.5 9h.01"],
  ["Camera", "M4 8h4l1.5-2.5h5L16 8h4v11H4Zm8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6"],
  ["File", "M7 3h7l4 4v14H7Zm7 0v4h4"],
  ["Place", "M12 21c4-4.5 6-7.5 6-10.5a6 6 0 0 0-12 0C6 13.5 8 16.5 12 21Zm0-8.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4"],
];

/** A spring written as a linear() easing: 0 to 1 with some overshoot. */
function spring(stiffness, damping) {
  const speed = Math.sqrt(stiffness);
  const ratio = damping / (2 * speed);
  const swing = speed * Math.sqrt(1 - ratio ** 2);
  const time = Math.log(1000) / (ratio * speed);
  const points = Array.from({ length: 48 }, (_, i) => {
    const t = (i / 47) * time;
    return (1 - Math.exp(-ratio * speed * t) * (Math.cos(swing * t) + ((ratio * speed) / swing) * Math.sin(swing * t))).toFixed(4);
  });
  points[47] = "1";
  return { easing: `linear(${points.join(",")})`, duration: time * 1000 };
}
const OUT = spring(190, 15);
const IN = { easing: "cubic-bezier(0.5, 0, 0.3, 1)", duration: 420 };

const drops = [];
const items = ITEMS.map(([name, path], i) => {
  const drop = document.createElement("i");
  $("liquid").append(drop);
  drops.push(drop);
  const button = document.createElement("button");
  button.type = "button";
  button.className = "item";
  button.role = "menuitem";
  button.tabIndex = -1;
  button.hidden = true;
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg><span>${name}</span>`;
  button.addEventListener("click", () => {
    close(true);
    $("said").textContent = `${name} chosen. This is a demo, so nothing opens.`;
  });
  button.addEventListener("pointerenter", (event) => event.pointerType === "mouse" && swell(i, 1.14));
  button.addEventListener("pointerleave", () => swell(i, 1));
  $("menu").append(button);
  return button;
});
/** Where a drop rests: a fan above the button. */
function rest(i) {
  const reach = Math.min(168, $("hub").offsetParent.clientWidth * 0.36);
  const angle = (-162 + i * 48) * (Math.PI / 180);
  return [Math.cos(angle) * reach, Math.sin(angle) * reach * 1.02];
}
function swell(i, size) {
  if (still.matches || !isOpen) return;
  drops[i].animate({ scale: size }, { duration: 260, easing: "cubic-bezier(0.3, 1.6, 0.5, 1)", fill: "forwards" });
}

let isOpen = false;
let round = 0;
const at = ([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`;
function go(el, to, { easing, duration }, delay, scale) {
  // Start from wherever it is now, so a quick second press never jumps
  const now = getComputedStyle(el);
  const from = { translate: now.translate === "none" ? "0px 0px" : now.translate, scale: now.scale === "none" ? 1 : now.scale };
  el.getAnimations().forEach((animation) => animation.cancel());
  el.style.translate = to;
  el.style.scale = scale;
  if (still.matches) return null;
  return el.animate([from, { translate: to, scale }], { easing, duration, delay, fill: "backwards" });
}
function open() {
  round += 1;
  isOpen = true;
  $("hub").ariaExpanded = "true";
  items.forEach((item, i) => {
    item.hidden = false;
    const delay = Math.abs(i - 1.5) * 34;
    go(drops[i], at(rest(i)), OUT, delay, 1);
    go(item, at(rest(i)), OUT, delay, 1);
    item.firstChild.style.opacity = item.lastChild.style.opacity = 1;
    if (!still.matches) {
      item.firstChild.animate({ opacity: [0, 1], scale: [0.3, 1] }, { duration: 260, delay: delay + 90, fill: "backwards" });
      item.lastChild.animate({ opacity: [0, 1] }, { duration: 260, delay: delay + 300, fill: "backwards" });
    }
  });
  if (!still.matches) $("body").animate({ scale: ["1", "0.78 0.92", "1.05 0.98", "1"] }, { duration: 620, easing: "ease-out" });
  $("said").textContent = "";
}
async function close(focus) {
  if (!isOpen) return;
  const own = ++round;
  isOpen = false;
  $("hub").ariaExpanded = "false";
  if (focus) $("hub").focus({ preventScroll: true });
  const moves = items.flatMap((item, i) => {
    if (!still.matches) {
      item.firstChild.animate({ opacity: [1, 0], scale: [1, 0.4] }, { duration: 200, fill: "forwards" }).finished.then((a) => a.cancel(), () => {});
      item.lastChild.animate({ opacity: [1, 0] }, { duration: 100, fill: "forwards" }).finished.then((a) => a.cancel(), () => {});
    }
    item.firstChild.style.opacity = item.lastChild.style.opacity = 0;
    const delay = i * 26;
    return [go(drops[i], "0px 0px", IN, delay, 0.8), go(item, "0px 0px", IN, delay, 1)];
  });
  if (!still.matches) $("body").animate({ scale: ["1", "1", "1.14 1.08", "0.97", "1"] }, { duration: 760, easing: "ease-out" });
  await Promise.allSettled(moves.map((move) => move?.finished));
  if (own === round) items.forEach((item) => (item.hidden = true));
}

$("hub").addEventListener("click", (event) => {
  if (isOpen) return close(true);
  open();
  // A press from the keyboard has no pointer position, so move focus along
  if (event.detail === 0) items[0].focus();
});
$("hub").addEventListener("keydown", (event) => {
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  event.preventDefault();
  if (!isOpen) open();
  items[event.key === "ArrowUp" ? items.length - 1 : 0].focus();
});
$("menu").addEventListener("keydown", (event) => {
  const index = items.indexOf(document.activeElement);
  const to = { ArrowRight: index + 1, ArrowDown: index + 1, ArrowLeft: index - 1, ArrowUp: index - 1, Home: 0, End: items.length - 1 }[event.key];
  if (to !== undefined) {
    event.preventDefault();
    items[(to + items.length) % items.length].focus();
  } else if (event.key === "Tab") close();
});
addEventListener("keydown", (event) => event.key === "Escape" && close(true));
document.addEventListener("pointerdown", (event) => event.target.closest(".hub, .item") || close());
new ResizeObserver(() => {
  if (isOpen) items.forEach((item, i) => (drops[i].style.translate = item.style.translate = at(rest(i))));
}).observe($("hub").offsetParent);
