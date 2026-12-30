const $ = (id) => document.getElementById(id);
const words = $("words");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const THIN = 200;
const BOLD = 800;
let letters = [];

function build() {
  const text = $("text").value.trim() || "Hello";
  words.replaceChildren();
  letters = [];
  for (const part of text.split(/\s+/)) {
    const word = document.createElement("span");
    word.className = "word";
    for (const { segment } of new Intl.Segmenter().segment(part)) {
      const letter = document.createElement("i");
      letter.textContent = segment;
      word.append(letter);
      letters.push({ el: letter, weight: THIN, goal: THIN });
    }
    words.append(word);
  }
  words.setAttribute("aria-label", `${text}. Use Left and Right to move the bold part.`);
  measure();
  start();
}

/* Letters get wider as they get bolder, so distances are measured once at the
   lightest weight. Measuring as they change would make them tremble. */
function measure() {
  for (const { el } of letters) el.style.setProperty("--weight", THIN);
  const box = words.getBoundingClientRect();
  for (const letter of letters) {
    const own = letter.el.getBoundingClientRect();
    letter.x = own.left - box.left + own.width / 2;
    letter.y = own.top - box.top + own.height / 2;
  }
}

let hand = null;
let focus = -1;
const setGoals = () => {
  const reach = Number($("reach").value);
  const point = hand ?? (focus >= 0 ? letters[focus] : null);
  for (const letter of letters) {
    const near = point ? Math.max(0, 1 - Math.hypot(letter.x - point.x, letter.y - point.y) / reach) : 0;
    const amount = near * near * (3 - 2 * near);
    letter.goal = $("flip").checked ? BOLD - (BOLD - THIN) * amount : THIN + (BOLD - THIN) * amount;
  }
  start();
};

let frame = 0;
let last = 0;
function start() {
  if (frame) return;
  last = performance.now();
  frame = requestAnimationFrame(tick);
}
function tick(now) {
  const ease = reduced.matches ? 1 : 1 - Math.exp(-Math.min(0.05, Math.max(0, now - last) / 1000) * 11);
  last = now;
  let busy = false;
  for (const letter of letters) {
    letter.weight += (letter.goal - letter.weight) * ease;
    if (Math.abs(letter.goal - letter.weight) < 1) letter.weight = letter.goal;
    else busy = true;
    letter.el.style.setProperty("--weight", Math.round(letter.weight));
  }
  frame = busy ? requestAnimationFrame(tick) : 0;
}

const follow = (event) => {
  const box = words.getBoundingClientRect();
  hand = { x: event.clientX - box.left, y: event.clientY - box.top };
  setGoals();
};
const leave = () => {
  hand = null;
  setGoals();
};
words.addEventListener("pointermove", follow);
words.addEventListener("pointerdown", follow);
words.addEventListener("pointerup", (event) => {
  if (event.pointerType !== "mouse") leave();
});
words.addEventListener("pointercancel", leave);
words.addEventListener("pointerleave", leave);

words.addEventListener("focus", () => {
  if (!words.matches(":focus-visible")) return;
  focus = 0;
  setGoals();
});
words.addEventListener("blur", () => {
  focus = -1;
  setGoals();
});
words.addEventListener("keydown", (event) => {
  const next = { ArrowRight: focus + 1, ArrowLeft: focus - 1, Home: 0, End: letters.length - 1 }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  hand = null;
  focus = Math.max(0, Math.min(letters.length - 1, next));
  setGoals();
});
$("text").addEventListener("input", () => {
  build();
  setGoals();
});
$("reach").addEventListener("input", () => {
  // Show the effect while the slider moves
  hand = { x: words.clientWidth / 2, y: words.clientHeight / 2 };
  setGoals();
});
$("reach").addEventListener("change", leave);
$("flip").addEventListener("change", setGoals);
new ResizeObserver(() => {
  measure();
  setGoals();
}).observe(words.parentElement);
await document.fonts.load('200 100px "Plus Jakarta Sans"').catch(() => {});
build();
setGoals();
