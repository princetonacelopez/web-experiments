const $ = (id) => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)");
const STEPS = [
  { name: "Crush the garlic", how: "Eight cloves for four people. Leave them in big pieces so they don’t burn.", show: "garlic" },
  { name: "Fry it slowly", how: "Low heat, plenty of oil. Take half of it out when it turns pale gold.", show: "garlic oil" },
  { name: "Add cold rice", how: "Yesterday’s rice is best. Break the lumps with the back of a spoon.", show: "garlic oil rice" },
  { name: "Salt and wait", how: "Press the rice flat and leave it alone for two minutes, until it crackles.", show: "garlic oil rice steam" },
  { name: "Top it and eat", how: "Put the crisp garlic back on. A fried egg on the side is not optional.", show: "garlic oil rice egg" },
];
const spread = (n, radius, draw) => Array.from({ length: n }, (_, i) => {
  // The golden angle keeps pieces apart without looking like a pattern
  const angle = i * 2.4;
  const far = radius * Math.sqrt((i + 0.6) / n);
  return draw(150 + Math.cos(angle) * far, 116 + Math.sin(angle) * far * 0.8, (i * 67) % 180);
}).join("");
$("pan").innerHTML = `
  <ellipse cx="150" cy="122" rx="112" ry="92" fill="#2b2623"/><path d="M252 142l66 34" stroke="#2b2623" stroke-width="20" stroke-linecap="round"/>
  <ellipse cx="150" cy="116" rx="96" ry="77" fill="#4a423c"/>
  <g data-part="oil"><ellipse cx="146" cy="118" rx="80" ry="62" fill="#c98f2c" opacity="0.75"/><ellipse cx="122" cy="96" rx="22" ry="9" fill="#f3d27c" opacity="0.7"/></g>
  <g data-part="rice"><ellipse cx="150" cy="117" rx="84" ry="66" fill="#f0e4c8"/>${spread(80, 80, (x, y, turn) => `<rect x="${x - 6}" y="${y - 2.5}" width="12" height="5" rx="2.5" fill="${turn % 2 ? "#fffaf0" : "#e2d1a8"}" transform="rotate(${turn} ${x} ${y})"/>`)}</g>
  <g data-part="garlic">${spread(13, 62, (x, y, turn) => `<path d="M${x - 9} ${y + 4}q2-13 11-12 9 3 6 11-8 7-17 1Z" fill="#e8b04b" stroke="#a86a1c" stroke-width="1.5" transform="rotate(${turn} ${x} ${y})"/>`)}</g>
  <g data-part="egg"><path d="M112 100q14-30 46-22 34-2 38 26 4 32-30 36-24 12-44-6-18-14-10-34Z" fill="#fffdf7"/><circle cx="154" cy="108" r="17" fill="#f29b1d"/><circle cx="148" cy="102" r="5" fill="#ffd27d"/></g>
  <g data-part="steam" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.75"><path d="M112 84q-12-16 0-30t0-30"/><path d="M152 76q-12-16 0-30t0-30"/><path d="M192 84q-12-16 0-30t0-30"/></g>`;

let step = 0;
function go(to, isQuiet) {
  step = Math.min(STEPS.length - 1, Math.max(0, to));
  const { name, how, show } = STEPS[step];
  $("count").textContent = `Garlic rice, step ${step + 1} of ${STEPS.length}`;
  $("step").textContent = name;
  $("how").textContent = how;
  // Keep the button that was pressed focusable, even at either end
  $("back").setAttribute("aria-disabled", String(step === 0));
  $("next").textContent = step === STEPS.length - 1 ? "Start again" : "Next";
  for (const part of $("pan").querySelectorAll("[data-part]")) {
    const isOn = show.split(" ").includes(part.dataset.part);
    if (isOn && part.style.display === "none" && !isQuiet && !still.matches) part.animate({ opacity: [0, 1], translate: ["0 -16px", "0 0"] }, { duration: 380, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
    part.style.display = isOn ? "" : "none";
  }
  if (!isQuiet) $("status").textContent = `Step ${step + 1}. ${name}. ${how}`;
}
$("back").addEventListener("click", () => step && go(step - 1));
$("next").addEventListener("click", () => go(step === STEPS.length - 1 ? 0 : step + 1));

/** Moves the words to the half that stands up, or back beside the buttons. */
function setLayout(layout) {
  if ($("device").dataset.layout === layout) return;
  const move = () => {
    $("device").dataset.layout = layout;
    const words = [$("count"), $("step"), $("how")];
    if (layout === "half") document.querySelector(".half--top .pane").prepend(...words);
    else document.querySelector(".half--bottom .pane").prepend(...words);
  };
  move();
  if (!still.matches) for (const pane of document.querySelectorAll(".pane > *")) pane.animate({ opacity: [0, 1] }, { duration: 320 });
  $("status").textContent = layout === "half" ? "Half folded. The step is on top and the buttons are below." : "Flat. Everything is on one screen.";
}

/* A real folding device says how it is held */
const segments = matchMedia("(vertical-viewport-segments: 2)");
const isFolded = () => navigator.devicePosture?.type === "folded";
function readDevice() {
  const isReal = isFolded() || segments.matches;
  document.documentElement.classList.toggle("is-real", isReal);
  setLayout(isReal ? "half" : fromSlider());
}
navigator.devicePosture?.addEventListener("change", readDevice);
segments.addEventListener("change", readDevice);

const fromSlider = () => (Number($("angle").value) < 150 ? "half" : "flat");
function fold() {
  const open = Number($("angle").value);
  $("device").style.setProperty("--open", open);
  $("angle").setAttribute("aria-valuetext", open > 176 ? "Flat" : `Open ${open} degrees`);
  $("posture").textContent = open < 150
    ? "Half shut. It stands on its own, so the step moves up and the buttons get big enough for messy hands."
    : "Flat, held in one hand. Fold it past half way to stand it up.";
  if (!document.documentElement.classList.contains("is-real")) setLayout(fromSlider());
}
$("angle").addEventListener("input", fold);
go(0, true);
fold();
readDevice();
