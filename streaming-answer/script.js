import { answers, cards } from "./answers.js";

const $ = (id) => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)");
let run = null;
let current = 0;

/** Splits text into words and numbered source buttons, all hidden to begin with. */
function words(text) {
  return text.split(/(\[\d:\w+\])|(?<=\s)/).filter(Boolean).map((part) => {
    const [, number, card] = part.match(/\[(\d):(\w+)\]/) ?? [];
    const el = document.createElement(card ? "button" : "span");
    el.className = card ? "cite word" : "word";
    el.textContent = card ? number : part;
    if (card) {
      el.type = "button";
      el.ariaLabel = `Source ${number}, ${cards[card][0]}`;
      el.disabled = true;
      el.addEventListener("click", () => openCard(el, card));
    }
    return el;
  });
}
function makeBlock([type, ...rest]) {
  if (type === "p" || type === "h2") {
    const el = document.createElement(type);
    el.append(...words(rest[0]));
    return el;
  }
  if (type === "ol") {
    const list = document.createElement("ol");
    for (const text of rest) {
      const item = document.createElement("li");
      item.className = "is-waiting";
      item.append(...words(text));
      list.append(item);
    }
    return list;
  }
  const table = document.createElement("table");
  rest.forEach((cells, i) => {
    const row = (i ? table.tBodies[0] ?? table.createTBody() : table.createTHead()).insertRow();
    row.className = "is-waiting";
    cells.forEach((text, j) => {
      const cell = document.createElement(i && j ? "td" : "th");
      cell.scope = i ? "row" : "col";
      if (i && j) cell.removeAttribute("scope");
      cell.append(...words(text));
      row.append(cell);
    });
  });
  return table;
}

/* One card is reused for every source */
const source = document.createElement("div");
source.className = "source";
source.popover = "auto";
source.role = "dialog";
document.body.append(source);
let opener = null;
function openCard(button, card) {
  const [title, text] = cards[card];
  const isSame = opener === button && source.matches(":popover-open");
  source.hidePopover();
  if (isSame) return;
  opener = button;
  source.ariaLabel = `Source: ${title}`;
  source.innerHTML = "<strong></strong><p></p>";
  source.firstChild.textContent = title;
  source.lastChild.textContent = text;
  // Passing the button as the source also makes it the anchor
  source.showPopover({ source: button });
}

/* Follow the text only while the reader is at the bottom */
let follows = true;
const atEnd = () => innerHeight + scrollY >= document.documentElement.scrollHeight - 48;
addEventListener("scroll", () => {
  if (atEnd()) follows = true;
  else if (run && scrollY < lastTop) follows = false;
  lastTop = scrollY;
  $("latest").hidden = follows || !run;
}, { passive: true });
let lastTop = 0;
const goDown = () => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
$("latest").addEventListener("click", () => {
  follows = true;
  goDown();
});

function ask(index) {
  if (run) clearTimeout(run.timer);
  source.hidePopover();
  current = index;
  follows = true;
  [...$("asks").children].forEach((button, i) => (button.ariaPressed = String(i === index)));
  $("answer").replaceChildren();
  $("answer").ariaBusy = "true";
  $("stop").hidden = false;
  $("again").hidden = $("latest").hidden = true;
  $("status").textContent = "Writing";
  run = { blocks: [...answers[index].blocks], queue: [], timer: 0 };
  next();
}
function next() {
  if (!run.queue.length) {
    const block = run.blocks.shift();
    if (!block) return finish("");
    const el = makeBlock(block);
    $("answer").append(el);
    run.queue = [...el.querySelectorAll(".word")];
  }
  // Words arrive in small uneven groups, as they do from a real model
  for (let n = still.matches ? run.queue.length : 1 + Math.floor(Math.random() * 3); n > 0 && run.queue.length; n--) {
    const word = run.queue.shift();
    word.closest(".is-waiting")?.classList.remove("is-waiting");
    void word.offsetWidth;
    word.classList.add("is-in");
    word.disabled = false;
  }
  if (follows && !atEnd()) goDown();
  run.timer = setTimeout(next, still.matches ? 250 : 45 + Math.random() * 60);
}
function finish(note) {
  clearTimeout(run.timer);
  run = null;
  if (note) {
    // Drop what was not written yet
    for (const el of $("answer").querySelectorAll(".word:not(.is-in), .is-waiting")) el.remove();
    for (const el of [...$("answer").children]) if (!el.textContent.trim()) el.remove();
  }
  $("answer").ariaBusy = "false";
  $("latest").hidden = $("stop").hidden = true;
  $("again").hidden = false;
  $("status").textContent = note || $("answer").innerText;
}
const stop = () => {
  if (!run) return;
  finish("Stopped");
  $("again").focus();
};
$("stop").addEventListener("click", stop);
$("again").addEventListener("click", () => {
  ask(current);
  $("stop").focus();
});
addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !source.matches(":popover-open")) stop();
});

answers.forEach(({ ask: question }, i) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "button";
  button.textContent = question;
  button.addEventListener("click", () => ask(i));
  $("asks").append(button);
});
ask(0);
