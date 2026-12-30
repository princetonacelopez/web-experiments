import { openShelf } from "./shelf.js";
const $ = (id) => document.getElementById(id);
const WIDTH = 960, HEIGHT = 640;
const paper = $("paper"), under = $("under"), strip = $("strip");
const INKS = [["Black", "#1c1712"], ["Red", "#e0402c"], ["Blue", "#2563d9"], ["Yellow", "#f2b01e"], ["Eraser", ""]];
for (const canvas of [paper, under]) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
}
const ink = paper.getContext("2d", { willReadFrequently: true }), ghost = under.getContext("2d");
let pages = []; // { id, canvas, thumb, item }
let at = 0, colour = INKS[0][1], playing = 0, shelf = null, removed = null;
let past = []; // Earlier drawings of this page

const sheet = () => Object.assign(document.createElement("canvas"), { width: WIDTH, height: HEIGHT });
const name = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/* Pages */
function makePage(source, id = name()) {
  const canvas = sheet();
  if (source) canvas.getContext("2d").drawImage(source, 0, 0);
  const thumb = Object.assign(document.createElement("canvas"), { width: 192, height: 128 });
  const button = Object.assign(document.createElement("button"), { type: "button" });
  button.append(thumb);
  const item = document.createElement("li");
  item.append(button);
  const page = { id, canvas, thumb, item, button };
  button.addEventListener("click", () => {
    stop();
    go(pages.indexOf(page));
  });
  sketch(page);
  return page;
}
function sketch(page) {
  const context = page.thumb.getContext("2d");
  context.clearRect(0, 0, 192, 128);
  context.drawImage(page.canvas, 0, 0, 192, 128);
}
function list() {
  strip.replaceChildren(...pages.map((page) => page.item));
  pages.forEach((page, i) => page.button.setAttribute("aria-label", `Page ${i + 1} of ${pages.length}`));
}
function go(to, quick = false) {
  if (to !== at) past = [];
  at = Math.min(pages.length - 1, Math.max(0, to));
  ink.clearRect(0, 0, WIDTH, HEIGHT);
  ink.drawImage(pages[at].canvas, 0, 0);
  ghost.clearRect(0, 0, WIDTH, HEIGHT);
  if (!playing && at) {
    // The page before shows through, as it does on thin paper
    ghost.globalAlpha = 0.16;
    ghost.drawImage(pages[at - 1].canvas, 0, 0);
    ghost.globalAlpha = 1;
  }
  for (const [i, page] of pages.entries()) page.button.toggleAttribute("aria-current", i === at);
  paper.setAttribute("aria-label", `Page ${at + 1} of ${pages.length}`);
  const box = pages[at].item, left = box.offsetLeft - strip.clientWidth / 2 + box.offsetWidth / 2;
  strip.scrollTo({ left, behavior: quick || playing || calm.matches ? "instant" : "smooth" });
  $("undo").disabled = !past.length;
  $("cut").disabled = pages.length < 2;
}
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/* Keeping: one PNG for each page, and one small file with their order */
let work = Promise.resolve();
const queue = (job) => work = work.then(job).catch((error) => {
  shelf = null;
  tell(error.name === "QuotaExceededError" ? "This browser has no room left. New drawings last until you close the page." : "This browser stopped saving. New drawings last until you close the page.");
});
const tell = (text) => $("kept").textContent = text;
async function report() {
  if (!shelf) return;
  const bytes = await shelf.size();
  tell(`${pages.length} ${pages.length === 1 ? "page" : "pages"}, ${Math.max(1, Math.round(bytes / 1024))} KB, kept in this browser`);
}
function keep(page) {
  if (!shelf) return;
  queue(async () => {
    if (!shelf || !pages.includes(page)) return;
    const blob = await new Promise((done) => page.canvas.toBlob(done, "image/png"));
    await shelf?.write(`${page.id}.png`, blob);
  });
}
function keepOrder() {
  if (!shelf) return;
  const order = pages.map((page) => page.id);
  queue(async () => {
    await shelf?.write("order.json", new Blob([JSON.stringify(order)]));
    await shelf?.tidy(new Set(["order.json", ...order.map((id) => `${id}.png`)]));
    await report();
  });
}
function changed(page = pages[at]) {
  const context = page.canvas.getContext("2d");
  context.clearRect(0, 0, WIDTH, HEIGHT);
  context.drawImage(paper, 0, 0);
  sketch(page);
  $("undo").disabled = !past.length;
  keep(page);
  if (shelf) queue(report);
}
function remember() {
  past.push(ink.getImageData(0, 0, WIDTH, HEIGHT));
  if (past.length > 12) past.shift();
  forget();
}
function forget() {
  removed = null;
  $("fresh").textContent = "Empty the book";
}

/* Drawing */
let stroke = null;
function line(from, to, width) {
  ink.globalCompositeOperation = colour ? "source-over" : "destination-out";
  ink.strokeStyle = colour || "#000";
  ink.lineCap = ink.lineJoin = "round";
  ink.lineWidth = colour ? width : width * 2.4;
  ink.beginPath();
  ink.moveTo(...from);
  ink.lineTo(to[0] + 0.01, to[1]);
  ink.stroke();
  ink.globalCompositeOperation = "source-over";
}
const spot = (event) => {
  const box = paper.getBoundingClientRect();
  return [(event.clientX - box.x) / box.width * WIDTH, (event.clientY - box.y) / box.height * HEIGHT];
};
const widthOf = (event) => $("size").valueAsNumber * (event.pointerType === "pen" ? 0.3 + event.pressure * 1.4 : 1);
paper.addEventListener("pointerdown", (event) => {
  if (event.button || stroke) return;
  stop();
  remember();
  paper.setPointerCapture(event.pointerId);
  stroke = { id: event.pointerId, last: spot(event) };
  line(stroke.last, stroke.last, widthOf(event));
});
paper.addEventListener("pointermove", (event) => {
  if (stroke?.id !== event.pointerId) return;
  const parts = event.getCoalescedEvents?.() ?? [];
  for (const part of parts.length ? parts : [event]) {
    const next = spot(part);
    line(stroke.last, next, widthOf(part));
    stroke.last = next;
  }
});
for (const type of ["pointerup", "pointercancel"]) {
  paper.addEventListener(type, (event) => {
    if (stroke?.id !== event.pointerId) return;
    stroke = null;
    changed();
  });
}

/* Drawing with keys: a small ring shows where the pen is */
const pen = { x: WIDTH / 2, y: HEIGHT / 2, down: false };
const ring = Object.assign(document.createElement("i"), { className: "ring", hidden: true });
paper.after(ring);
const showPen = () => {
  ring.hidden = false;
  ring.classList.toggle("is-down", pen.down);
  ring.style.left = `${pen.x / WIDTH * 100}%`;
  ring.style.top = `${pen.y / HEIGHT * 100}%`;
};
const lift = () => {
  if (pen.down) changed();
  pen.down = false;
};
paper.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
  if (!move && event.key !== " ") return;
  event.preventDefault();
  stop();
  if (move) {
    const by = event.shiftKey ? 48 : 12, before = [pen.x, pen.y];
    pen.x = Math.min(WIDTH, Math.max(0, pen.x + move[0] * by));
    pen.y = Math.min(HEIGHT, Math.max(0, pen.y + move[1] * by));
    if (pen.down) line(before, [pen.x, pen.y], $("size").valueAsNumber);
  } else if (pen.down) lift();
  else {
    remember();
    pen.down = true;
    line([pen.x, pen.y], [pen.x, pen.y], $("size").valueAsNumber);
  }
  if (event.key === " ") $("said").textContent = pen.down ? "Pen down" : "Pen up";
  showPen();
});
paper.addEventListener("blur", () => {
  lift();
  ring.hidden = true;
});
addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z" && !event.shiftKey) {
    event.preventDefault();
    undo();
  }
});
function undo() {
  const before = past.pop();
  if (!before) return;
  ink.putImageData(before, 0, 0);
  changed();
  $("said").textContent = "Undone";
}
$("undo").addEventListener("click", undo);

/* Playing */
function stop() {
  if (!playing) return;
  cancelAnimationFrame(playing);
  playing = 0;
  $("play").textContent = "Play";
  go(at);
}
$("play").addEventListener("click", () => {
  if (playing) return stop();
  if (pages.length < 2) return void ($("said").textContent = "Add a second page to play the book");
  lift();
  $("play").textContent = "Stop";
  let due = performance.now();
  const tick = (now) => {
    playing = requestAnimationFrame(tick);
    if (now < due) return;
    due = Math.max(due + 1000 / $("rate").valueAsNumber, now - 100);
    go((at + 1) % pages.length);
  };
  playing = requestAnimationFrame(tick);
});

/* Page buttons */
function insert(page) {
  stop();
  lift();
  forget();
  pages.splice(at + 1, 0, page);
  list();
  go(at + 1);
  keep(page);
  keepOrder();
  $("said").textContent = `Page ${at + 1} of ${pages.length}`;
}
$("add").addEventListener("click", () => insert(makePage()));
$("copy").addEventListener("click", () => insert(makePage(pages[at].canvas)));
$("cut").addEventListener("click", () => {
  stop();
  forget();
  pages.splice(at, 1);
  past = [];
  list();
  go(Math.min(at, pages.length - 1));
  keepOrder();
  $("said").textContent = `Page deleted, ${pages.length} left`;
});
$("fresh").addEventListener("click", () => {
  stop();
  past = [];
  if (removed) {
    pages = removed;
    forget();
    $("said").textContent = "Your pages are back";
  } else {
    removed = pages;
    pages = [makePage()];
    $("fresh").textContent = "Put pages back";
    $("said").textContent = "The book is empty. The same button puts your pages back";
  }
  list();
  go(0);
  pages.forEach(keep);
  keepOrder();
});

for (const [i, [label, value]] of INKS.entries()) {
  const item = document.createElement("label");
  item.innerHTML = `<input type="radio" name="ink" class="sr-only"><i></i><span class="sr-only"></span>`;
  item.title = item.lastChild.textContent = label;
  item.firstChild.checked = !i;
  if (value) item.children[1].style.background = value;
  else item.children[1].innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 19h11M5.500 13.500l8-8 5.500 5.500-8 8H8z"/></svg>`;
  item.firstChild.addEventListener("change", () => colour = value);
  $("inks").append(item);
}

/** The first book: a ball that drops, squashes and comes back up. */
function firstBook() {
  return Array.from({ length: 14 }, (_, i) => {
    const page = sheet(), context = page.getContext("2d");
    const t = i / 14, high = Math.abs(Math.cos(Math.PI * t)) ** 1.4, squash = high < 0.12 ? 1 - (0.12 - high) * 3.4 : 1 + (1 - high) * high * 0.5;
    const y = 520 - high * 360, wobble = (n) => Math.sin(i * 7.3 + n) * 3;
    context.lineCap = context.lineJoin = "round";
    context.lineWidth = 7;
    context.strokeStyle = INKS[0][1];
    context.beginPath();
    context.moveTo(150, 584 + wobble(1));
    context.bezierCurveTo(360, 578 + wobble(2), 620, 590 + wobble(3), 810, 582 + wobble(4));
    context.stroke();
    context.save();
    context.translate(480 + wobble(5) * 0.4, y + 60 * (1 - squash));
    context.scale(1 / squash, squash);
    context.fillStyle = INKS[1][1];
    context.beginPath();
    for (let a = 0; a <= 40; a++) {
      const r = 62 + Math.sin(a * 0.9 + i) * 1.3;
      context.lineTo(Math.cos(a / 40 * Math.PI * 2) * r, Math.sin(a / 40 * Math.PI * 2) * r);
    }
    context.closePath();
    context.fill();
    context.stroke();
    context.rotate(t * Math.PI * 2);
    context.beginPath();
    context.arc(0, 0, 36, 0.4, 1.5);
    context.stroke();
    context.restore();
    if (high < 0.12) {
      context.beginPath();
      for (const side of [-1, 1]) {
        for (const lean of [20, 52]) {
          context.moveTo(480 + side * 110, 560 - lean / 3);
          context.lineTo(480 + side * 158, 560 - lean);
        }
      }
      context.stroke();
    }
    return makePage(page);
  });
}

/* Open the last book, or the first one */
try {
  shelf = await openShelf("flipbook");
  const order = JSON.parse(await (await shelf.read("order.json")).text());
  for (const id of order) {
    const file = await shelf.read(`${id}.png`).catch(() => null);
    const picture = file && await createImageBitmap(file).catch(() => null);
    if (picture) pages.push(makePage(picture, id));
  }
} catch (error) {
  if (!shelf) tell("This browser can’t keep drawings. They last until you close the page.");
}
const isNew = !pages.length;
if (isNew) pages = firstBook();
list();
go(0, true);
if (isNew) pages.forEach(keep);
keepOrder();
