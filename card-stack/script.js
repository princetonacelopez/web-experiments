const phrases = [
  ["Magandang umaga", "Good morning"],
  ["Salamat po", "Thank you, said politely"],
  ["Magkano ito?", "How much is this?"],
  ["Para po", "Stop here, please. Said to the driver."],
  ["Sandali lang", "Just a moment"],
  ["Masarap", "Delicious"],
  ["Ingat", "Take care"],
  ["Nasaan ang banyo?", "Where is the toilet?"],
];
const $ = (id) => document.getElementById(id);
const stack = $("stack");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let queue = [];
let known = 0;
let total = 0;

function deal(list) {
  queue = [...list];
  known = 0;
  total = list.length;
  stack.querySelectorAll(".card").forEach((el) => el.remove());
  for (const phrase of queue) stack.append(makeCard(phrase));
  arrange();
}

function makeCard(phrase) {
  const card = document.createElement("article");
  card.className = "card";
  card.phrase = phrase;
  card.innerHTML = `
    <span class="pile is-know" aria-hidden="true">Know it</span>
    <span class="pile is-again" aria-hidden="true">Again</span>
    <strong lang="fil">${phrase[0]}</strong>
    <span class="meaning" hidden>${phrase[1]}</span>
    <button type="button" class="button">Show meaning</button>`;
  card.querySelector("button").addEventListener("click", () => reveal(card));
  addThrow(card);
  return card;
}
const reveal = (card) => {
  card.querySelector(".meaning").hidden = false;
  card.querySelector("button").hidden = true;
  $("status").textContent = card.phrase[1];
};

const cards = () => [...stack.querySelectorAll(".card:not(.is-gone)")];
function arrange() {
  cards().forEach((card, i) => {
    card.style.setProperty("--i", Math.min(i, 3));
    card.style.zIndex = 50 - i;
    card.classList.toggle("is-top", i === 0);
    card.classList.toggle("is-deep", i > 2);
    card.inert = i > 0;
  });
  const left = cards().length;
  $("end").hidden = left > 0;
  $("again").disabled = $("know").disabled = left === 0;
  $("score").textContent = `${known} of ${total} known`;
}

/** Send the top card away: 1 to the right, which means known, -1 to the left. */
function send(direction, from = { x: 0, y: 0, speed: 0 }) {
  const [card] = cards();
  if (!card) return;
  const hadFocus = card.contains(document.activeElement);
  if (direction > 0) known += 1;
  else stack.append(makeCard(card.phrase)); // Comes round again at the end
  card.classList.add("is-gone");
  card.inert = true;
  const far = innerWidth / 2 + 300;
  const spin = direction * 24;
  if (reduced.matches) card.remove();
  else {
    // Throw harder and it leaves faster
    const duration = Math.max(180, 420 - Math.abs(from.speed) * 90);
    card.querySelector(direction > 0 ? ".is-know" : ".is-again").style.opacity = 1;
    card.animate({
      transform: [
        `translate(${from.x}px, ${from.y}px) rotate(${from.x / 18}deg)`,
        `translate(${direction * far}px, ${from.y * 2 + 40}px) rotate(${spin}deg)`,
      ],
    }, { duration, easing: "cubic-bezier(0.3, 0.4, 0.6, 1)", fill: "forwards" }).finished
      .then(() => card.remove());
  }
  arrange();
  const [next] = cards();
  if (next) {
    $("status").textContent = next.phrase[0];
    if (hadFocus) next.querySelector("button").focus();
  } else {
    $("status").textContent = "Finished";
    $("restart").focus();
  }
}

function addThrow(card) {
  let held = null;
  card.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || held || event.target.closest("button")) return;
    held = { id: event.pointerId, px: event.clientX, py: event.clientY, x: 0, y: 0, speed: 0, at: event.timeStamp };
    card.setPointerCapture(event.pointerId);
    card.classList.add("is-held");
  });
  card.addEventListener("pointermove", (event) => {
    if (event.pointerId !== held?.id) return;
    const x = event.clientX - held.px;
    const passed = Math.max(1, event.timeStamp - held.at);
    held.speed = held.speed * 0.6 + (x - held.x) / passed * 0.4;
    held.at = event.timeStamp;
    held.x = x;
    held.y = event.clientY - held.py;
    card.style.transform = `translate(${x}px, ${held.y}px) rotate(${x / 18}deg)`;
    card.querySelector(".is-know").style.opacity = Math.min(1, Math.max(0, x / 90));
    card.querySelector(".is-again").style.opacity = Math.min(1, Math.max(0, -x / 90));
  });
  const end = (event) => {
    if (event.pointerId !== held?.id) return;
    const { x, y, speed } = held;
    held = null;
    card.classList.remove("is-held");
    card.style.transform = "";
    const isThrown = event.type === "pointerup" && (Math.abs(x) > 100 || (Math.abs(x) > 24 && Math.abs(speed) > 0.5));
    if (isThrown) send(Math.sign(x), { x, y, speed });
    else card.querySelectorAll(".pile").forEach((el) => (el.style.opacity = 0));
  };
  card.addEventListener("pointerup", end);
  card.addEventListener("pointercancel", end);
}

$("know").addEventListener("click", () => send(1));
$("again").addEventListener("click", () => send(-1));
$("restart").addEventListener("click", () => {
  deal(phrases);
  cards()[0].querySelector("button").focus();
});
document.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || document.querySelector(":popover-open")) return;
  if (event.key === "ArrowRight") send(1);
  else if (event.key === "ArrowLeft") send(-1);
  else if (event.key === "ArrowUp" && cards()[0]) reveal(cards()[0]);
  else return;
  event.preventDefault();
});
deal(phrases);
