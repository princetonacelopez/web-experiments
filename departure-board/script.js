const $ = (id) => document.getElementById(id);
const board = $("board");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const T = globalThis.Temporal ?? (await import("https://esm.sh/temporal-polyfill")).Temporal;
const ZONE = "Asia/Manila";
const WIDTHS = { time: 5, place: 11, bay: 2, state: 9 };
const REEL = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:";
// Minutes from the last departure, place, bay and how late it runs
const PLACES = [[6, "BATANGAS", 4], [14, "TAGAYTAY", 2], [9, "LIPA", 7, 10], [11, "NASUGBU", 1], [18, "LUCENA", 5], [7, "BAGUIO", 9], [12, "NAGA", 3, 25], [16, "STA CRUZ", 6], [8, "TARLAC", 8], [10, "VIGAN", 9]];
const ROWS = 6;
let index = 0;
let isArriving = false;
let last = T.Now.zonedDateTimeISO(ZONE).round("minute");
let list = [];

function make() {
  const [gap, place, bay, late = 0] = PLACES[index++ % PLACES.length];
  last = last.add({ minutes: gap });
  return { at: last, place, bay, late };
}
const clock = (time) => `${String(time.hour).padStart(2, "0")}:${String(time.minute).padStart(2, "0")}`;
function words({ at, place, bay, late }, i) {
  const state = late ? `LATE ${late}` : i === 0 ? (isArriving ? "NEXT IN" : "BOARDING") : "ON TIME";
  return { time: clock(at), place, bay: String(bay), state };
}

/* Building the board */
const head = document.createElement("div");
head.className = "line head";
for (const [name, label] of [["time", "Time"], ["place", "To"], ["bay", "Bay"], ["state", "Status"]]) {
  const span = document.createElement("span");
  span.textContent = label;
  span.dataset.head = name;
  span.style.setProperty("--w-chars", WIDTHS[name]);
  head.append(span);
}
board.append(head);
const lines = Array.from({ length: ROWS }, () => {
  const line = document.createElement("div");
  line.className = "line";
  const groups = Object.entries(WIDTHS).map(([name, width]) => {
    const group = document.createElement("div");
    group.className = `group ${name}`;
    const cells = Array.from({ length: width }, () => {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.innerHTML = '<i class="high" data-c=" "></i><i class="low" data-c=" "></i>';
      group.append(cell);
      return { cell, now: " ", run: 0 };
    });
    line.append(group);
    return [name, cells];
  });
  board.append(line);
  return { line, groups };
});

/** Turns one character. The old top half falls, then the new bottom half lands. */
async function turn(item, to, length) {
  const [high, low] = item.cell.children;
  const fall = high.cloneNode();
  const land = low.cloneNode();
  fall.classList.add("fall");
  land.classList.add("land");
  land.dataset.c = to;
  high.dataset.c = to;
  item.cell.append(fall, land);
  land.style.transform = "rotateX(90deg)";
  await fall.animate({ transform: ["rotateX(0deg)", "rotateX(-90deg)"] }, { duration: length / 2, easing: "ease-in", fill: "forwards" }).finished;
  await land.animate({ transform: ["rotateX(90deg)", "rotateX(0deg)"] }, { duration: length / 2, easing: "ease-out", fill: "forwards" }).finished;
  low.dataset.c = to;
  fall.remove();
  land.remove();
  item.now = to;
}
async function spin(item, to, delay) {
  const own = ++item.run;
  if (still.matches) {
    for (const half of item.cell.children) half.dataset.c = to;
    item.now = to;
    return;
  }
  await new Promise((resolve) => setTimeout(resolve, delay));
  // A flap already in the air lands first, or two of them would fight over the letter
  await item.turning;
  if (own !== item.run) return;
  // Real boards run through every letter on the reel. This one takes at most the last eight.
  const goal = REEL.indexOf(to);
  const from = REEL.indexOf(item.now);
  if (goal === from) return;
  const steps = Math.min(8, (goal - from + REEL.length) % REEL.length);
  for (let i = steps - 1; i >= 0; i--) {
    if (own !== item.run) return;
    item.turning = turn(item, REEL.at((goal - i + REEL.length) % REEL.length), i ? 74 : 150);
    await item.turning;
    if (i === 0) click();
  }
}
function show() {
  list.forEach((bus, row) => {
    const text = words(bus, row);
    lines[row].line.classList.toggle("is-late", bus.late > 0);
    let column = 0;
    for (const [name, cells] of lines[row].groups) {
      const value = text[name].slice(0, WIDTHS[name]);
      const padded = name === "bay" ? value.padStart(2) : value.padEnd(WIDTHS[name]);
      cells.forEach((item, i) => spin(item, padded[i], row * 70 + column++ * 16));
    }
  });
  board.querySelector("[data-head=place]").textContent = $("way-head").textContent = isArriving ? "From" : "To";
  $("caption").textContent = isArriving ? "Arrivals" : "Departures";
  $("table").innerHTML = list.map((bus, i) => {
    const { time, place, bay, state } = words(bus, i);
    return `<tr><td>${time}</td><td>${place}</td><td>${bay}</td><td>${state}</td></tr>`;
  }).join("");
}

/* A short tick for each letter that lands */
let audio = null;
let clicks = 0;
function click() {
  if (!audio || audio.state !== "running" || clicks > 5) return;
  clicks += 1;
  setTimeout(() => (clicks -= 1), 30);
  const source = new AudioBufferSourceNode(audio, { buffer: tick, playbackRate: 0.8 + Math.random() * 0.5 });
  source.connect(new GainNode(audio, { gain: 0.12 })).connect(audio.destination);
  source.start();
}
let tick = null;
$("sound").addEventListener("click", async () => {
  if (!audio) {
    audio = new AudioContext();
    tick = audio.createBuffer(1, audio.sampleRate * 0.02, audio.sampleRate);
    const wave = tick.getChannelData(0);
    for (let i = 0; i < wave.length; i++) wave[i] = (Math.random() * 2 - 1) * (1 - i / wave.length) ** 6;
  } else await (audio.state === "running" ? audio.suspend() : audio.resume());
  const isOn = audio.state === "running";
  $("sound").textContent = isOn ? "Turn sound off" : "Turn sound on";
  $("sound").ariaPressed = String(isOn);
});

$("next").addEventListener("click", () => {
  const gone = list.shift();
  list.push(make());
  show();
  $("status").textContent = `${gone.place} has ${isArriving ? "arrived" : "left"}. Next is ${list[0].place} at ${clock(list[0].at)}.`;
});
$("way").addEventListener("click", () => {
  isArriving = !isArriving;
  index += 3;
  last = T.Now.zonedDateTimeISO(ZONE).round("minute");
  list = Array.from({ length: ROWS }, make);
  $("way").textContent = isArriving ? "Show departures" : "Show arrivals";
  $("next").textContent = isArriving ? "Next bus arrives" : "Next bus leaves";
  show();
  $("status").textContent = `${isArriving ? "Arrivals" : "Departures"}. First is ${list[0].place} at ${clock(list[0].at)}.`;
});
list = Array.from({ length: ROWS }, make);
show();
