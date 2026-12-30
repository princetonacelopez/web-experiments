const $ = (id) => document.getElementById(id);
const canvas = $("canvas");
const pen = canvas.getContext("2d");
const NAMES = ["Blue Heron", "Old Turtle", "Lucky Mango", "Quiet Gecko", "Brave Rooster", "Salty Crab", "Early Moth", "Green Parrot"];
const COLORS = ["ink", "#d9442f", "#2f7fc1", "#2f9e7e", "#c98a12"];
const me = { id: crypto.randomUUID(), name: NAMES[Math.floor(Math.random() * NAMES.length)] };
let strokes = [];
let color = "ink";
const others = new Map();

/* Everything goes through one channel. Any page from this site can listen, so
   other tabs and windows are the only network there is. */
const channel = "BroadcastChannel" in globalThis ? new BroadcastChannel("web-experiments-whiteboard") : null;
const tell = (type, data = {}) => channel?.postMessage({ type, from: me.id, name: me.name, ...data });

/* Points are stored from 0 to 1, since windows have different sizes */
let w = 1;
let h = 1;
const inkOf = (name) => name === "ink" ? getComputedStyle(canvas).color : name;
function drawStroke({ points, color: name }) {
  if (!points.length) return;
  pen.strokeStyle = pen.fillStyle = inkOf(name);
  pen.lineCap = pen.lineJoin = "round";
  pen.lineWidth = 4;
  const [x0, y0] = points[0];
  pen.beginPath();
  if (points.length === 1) {
    pen.arc(x0 * w, y0 * h, 2.5, 0, 7);
    pen.fill();
    return;
  }
  pen.moveTo(x0 * w, y0 * h);
  // Through the middle of each pair of points, which rounds the corners
  for (let i = 1; i < points.length - 1; i += 1) {
    const [x, y] = points[i];
    const [nx, ny] = points[i + 1];
    pen.quadraticCurveTo(x * w, y * h, (x + nx) / 2 * w, (y + ny) / 2 * h);
  }
  const [xe, ye] = points.at(-1);
  pen.lineTo(xe * w, ye * h);
  pen.stroke();
}
let frame = 0;
function draw() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    pen.clearRect(0, 0, w, h);
    strokes.forEach(drawStroke);
    $("hint").hidden = strokes.length > 0;
    $("undo").disabled = !strokes.some(({ by }) => by === me.id);
    $("clear").disabled = strokes.length === 0;
  });
}
const strokeOf = (id) => strokes.find((stroke) => stroke.id === id);

channel?.addEventListener("message", ({ data }) => {
  if (data.type !== "bye") meet(data);
  if (data.type === "hello") tell("welcome", { strokes });
  else if (data.type === "welcome") {
    // Someone was here before. Take over whatever they have that we don't.
    const known = new Set(strokes.map(({ id }) => id));
    strokes = [...data.strokes.filter(({ id }) => !known.has(id)), ...strokes];
  } else if (data.type === "start") strokes.push(data.stroke);
  else if (data.type === "more") strokeOf(data.id)?.points.push(...data.points);
  else if (data.type === "remove") strokes = strokes.filter(({ id }) => id !== data.id);
  else if (data.type === "clear") strokes = [];
  else if (data.type === "bye") forget(data.from);
  draw();
});

function meet({ from, name, at, color: theirs }) {
  if (name === me.name && me.id > from) {
    // Two people can't share a name. One of them, always the same one, changes.
    const taken = new Set([name, ...[...others.values()].map((other) => other.name)]);
    me.name = NAMES.find((next) => !taken.has(next)) ?? `${name} ${others.size + 2}`;
    tell("here");
    count();
  }
  let other = others.get(from);
  if (!other) {
    const el = document.createElement("div");
    el.className = "pointer";
    el.hidden = true;
    el.innerHTML = '<svg viewBox="0 0 20 20" fill="currentColor" stroke="#fff" stroke-width="1.500" aria-hidden="true"><path d="m2 2 5.500 15 2.600-6.400L16.500 8Z"/></svg><span></span>';
    $("board").append(el);
    other = { name, el };
    others.set(from, other);
    count();
  }
  other.seen = Date.now();
  if (theirs) other.el.style.setProperty("--color", theirs === "ink" ? "#5b5b5b" : theirs);
  if (other.name !== name) {
    other.name = name;
    count();
  }
  other.el.querySelector("span").textContent = name;
  if (at !== undefined) {
    other.el.hidden = !at;
    if (at) other.el.style.transform = `translate(${at[0] * w}px, ${at[1] * h}px)`;
  }
}
function forget(id) {
  others.get(id)?.el.remove();
  if (others.delete(id)) count();
}
function count() {
  const names = [...others.values()].map(({ name }) => name);
  $("who").textContent = names.length
    ? `You are ${me.name}. Also here: ${names.join(", ")}.`
    : `You are ${me.name}. Nobody else is here yet, so open a second window and put it next to this one.`;
}
// A closed laptop never says goodbye, so forget whoever has been silent
setInterval(() => {
  tell("here");
  for (const [id, { seen }] of others) if (Date.now() - seen > 7000) forget(id);
}, 2500);
addEventListener("pagehide", () => tell("bye"));
addEventListener("pageshow", (event) => event.persisted && tell("hello"));

/* Drawing. Several fingers can draw at once. */
const active = new Map();
const place = (event) => {
  const box = canvas.getBoundingClientRect();
  return [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height].map((n) => Math.round(n * 1e4) / 1e4);
};
function begin(key, point) {
  const stroke = { id: crypto.randomUUID(), by: me.id, color, points: [point] };
  strokes.push(stroke);
  active.set(key, stroke);
  tell("start", { stroke, at: point, color });
  draw();
}
function extend(key, points) {
  const stroke = active.get(key);
  stroke.points.push(...points);
  tell("more", { id: stroke.id, points, at: points.at(-1), color });
  draw();
}
canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  begin(event.pointerId, place(event));
});
canvas.addEventListener("pointermove", (event) => {
  if (active.has(event.pointerId)) {
    // The browser groups fast moves together. Ask for all of them.
    const events = event.getCoalescedEvents?.() ?? [];
    extend(event.pointerId, (events.length ? events : [event]).map(place));
  } else if (event.pointerType === "mouse") tell("move", { at: place(event), color });
});
for (const type of ["pointerup", "pointercancel"]) {
  canvas.addEventListener(type, (event) => {
    active.delete(event.pointerId);
    if (event.pointerType !== "mouse") tell("move", { at: null, color });
  });
}
canvas.addEventListener("pointerleave", () => tell("move", { at: null, color }));

/* From the keyboard: arrows move the pen, Space puts it down and lifts it */
const spot = [0.5, 0.5];
const showPen = () => {
  $("pen").hidden = !canvas.matches(":focus-visible");
  $("pen").style.transform = `translate(${spot[0] * w}px, ${spot[1] * h}px)`;
  $("pen").style.background = active.has("keys") ? inkOf(color) : "transparent";
};
canvas.addEventListener("focus", showPen);
canvas.addEventListener("blur", () => {
  active.delete("keys");
  $("pen").hidden = true;
  tell("move", { at: null, color });
});
canvas.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
  if (by) {
    const step = event.shiftKey ? 3 : 10;
    spot[0] = Math.max(0, Math.min(1, spot[0] + by[0] * step / w));
    spot[1] = Math.max(0, Math.min(1, spot[1] + by[1] * step / h));
    if (active.has("keys")) extend("keys", [[...spot]]);
    else tell("move", { at: [...spot], color });
  } else if (event.key === " " && !event.repeat) {
    if (active.has("keys")) active.delete("keys");
    else begin("keys", [...spot]);
    $("status").textContent = active.has("keys") ? "Pen down" : "Pen up";
  } else return;
  event.preventDefault();
  showPen();
});

function undo() {
  const last = strokes.findLast(({ by }) => by === me.id);
  if (!last) return;
  strokes = strokes.filter((stroke) => stroke !== last);
  tell("remove", { id: last.id });
  draw();
}
$("undo").addEventListener("click", () => {
  undo();
  if (!strokes.some(({ by }) => by === me.id)) canvas.focus(); // The button is about to be disabled
});
document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z" && !event.shiftKey) {
    event.preventDefault();
    undo();
  }
});
$("clear").addEventListener("click", () => {
  strokes = [];
  tell("clear");
  draw();
  canvas.focus();
});
$("inks").innerHTML += COLORS.map((name, i) =>
  `<label style="--color: ${name === "ink" ? "var(--ink)" : name}"><input type="radio" name="color" value="${name}" aria-label="${["Ink", "Red", "Blue", "Green", "Yellow"][i]}"${i ? "" : " checked"}></label>`
).join("");
$("inks").addEventListener("change", (event) => (color = event.target.value));
$("window").addEventListener("click", () => {
  const width = Math.min(760, Math.round(screen.availWidth / 2));
  open(location.href, "_blank", `popup,width=${width},height=${Math.min(760, screen.availHeight)}`);
});

new ResizeObserver(() => {
  w = canvas.clientWidth;
  h = canvas.clientHeight;
  const dpr = Math.min(2, devicePixelRatio);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  pen.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}).observe(canvas);
new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
if (!channel) {
  $("window").disabled = true;
  $("who").textContent = "This browser can’t connect windows, but you can still draw.";
} else {
  tell("hello");
  count();
}
draw();
