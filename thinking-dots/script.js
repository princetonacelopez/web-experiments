const $ = (id) => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)");
const SIDE = 7;
const wave = (n) => 0.5 + 0.5 * Math.cos(n);
const near = (distance, width) => Math.exp(-((distance / width) ** 2));
const TICK = [[1, 3], [2, 4], [3, 5], [4, 4], [5, 3], [6, 2]].map(([x, y]) => `${x},${y}`);

/**
 * Each pattern turns a dot's place and the time into a size from 0 to 1.
 * x and y run from -3 to 3, r is the distance from the middle, a the angle.
 */
const STATES = {
  thinking: {
    name: "Thinking",
    dot: ({ x, y, time }) => {
      const u = Math.sin(time * 1.1) * 2.2;
      const v = Math.cos(time * 1.5) * 2.2;
      return 0.16 + 0.84 * Math.max(near(Math.hypot(x - u, y - v), 1.5), near(Math.hypot(x + u, y + v), 1.5));
    },
  },
  searching: {
    name: "Searching",
    dot: ({ r, a, time }) => {
      const behind = (((time * 3 - a) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      return r > 3.4 ? 0.08 : 0.16 + 0.84 * Math.exp(-behind * 1.1) * Math.min(1, r + 0.4);
    },
  },
  reading: {
    name: "Reading",
    dot: ({ x, y, time }) => {
      const row = (time * 1.6) % SIDE;
      const line = y + 3;
      if (line > Math.floor(row)) return 0.16;
      return line < Math.floor(row) ? 0.42 : (x + 3) / SIDE < row % 1 ? 1 : 0.16;
    },
  },
  writing: {
    name: "Writing",
    dot: ({ x, y, time }) => {
      const height = 1 + 2.4 * wave(time * 4 + x * 1.1) * wave(time * 1.7 - x * 0.6);
      return Math.abs(y) < height ? 1 - Math.abs(y) * 0.16 : 0.12;
    },
  },
  waiting: {
    name: "Needs you",
    tone: "light-dark(#c4320a, #ff8a5c)",
    dot: ({ r, time }) => 0.14 + 0.86 * near(r - ((time * 1.7) % 5.5), 0.75) * (1 - ((time * 1.7) % 5.5) / 6),
  },
  done: {
    name: "Done",
    tone: "light-dark(#18794e, #5fd39a)",
    dot: ({ x, y }) => (TICK.includes(`${x + 3},${y + 3}`) ? 1 : 0.12),
  },
};

const dots = [];
for (const svg of [$("grid"), $("small")]) {
  for (let i = 0; i < SIDE ** 2; i++) {
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    const x = (i % SIDE) - 3;
    const y = Math.floor(i / SIDE) - 3;
    circle.setAttribute("cx", 70 + x * 20);
    circle.setAttribute("cy", 70 + y * 20);
    svg.append(circle);
    dots.push({ circle, x, y, r: Math.hypot(x, y), a: Math.atan2(y, x) });
  }
}

let state = STATES.thinking;
let before = state;
let changed = -1e9;
let tour = 0;
function draw(now) {
  const time = still.matches ? 1.4 : now / 1000;
  const mix = still.matches ? 1 : Math.min(1, (now - changed) / 600);
  const eased = mix * mix * (3 - 2 * mix);
  for (const dot of dots) {
    // The change spreads outwards from the middle
    const own = Math.min(1, Math.max(0, eased * 1.6 - (dot.r / 4.3) * 0.6));
    const size = before.dot({ ...dot, time }) * (1 - own) + state.dot({ ...dot, time }) * own;
    dot.circle.setAttribute("r", (1 + Math.min(1, Math.max(0, size)) * 7.6).toFixed(2));
  }
  if (!still.matches && !document.hidden) requestAnimationFrame(draw);
}
const start = () => requestAnimationFrame(draw);
document.addEventListener("visibilitychange", () => document.hidden || start());
still.addEventListener("change", start);

const buttons = Object.entries(STATES).map(([id, item]) => {
  const button = document.createElement("button");
  button.type = "button";
  button.role = "radio";
  button.id = id;
  button.textContent = item.name;
  button.addEventListener("click", () => {
    stopTour();
    choose(item);
  });
  $("states").append(button);
  return button;
});
function choose(next) {
  if (next !== state) {
    before = state;
    state = next;
    changed = performance.now();
  }
  Object.values(STATES).forEach((item, i) => {
    buttons[i].ariaChecked = String(item === state);
    buttons[i].tabIndex = item === state ? 0 : -1;
  });
  for (const svg of [$("grid"), $("small")]) svg.style.setProperty("--tone", state.tone ?? "var(--ink)");
  $("said").textContent = state.name;
  $("status").textContent = state.name;
  if (still.matches) start();
}
$("states").addEventListener("keydown", (event) => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const index = (buttons.indexOf(document.activeElement) + step + buttons.length) % buttons.length;
  buttons[index].focus();
  buttons[index].click();
});
function stopTour() {
  clearInterval(tour);
  tour = 0;
  $("play").textContent = "Run through them";
  $("play").ariaPressed = "false";
}
$("play").addEventListener("click", () => {
  if (tour) return stopTour();
  const order = Object.values(STATES);
  const next = () => choose(order[(order.indexOf(state) + 1) % order.length]);
  next();
  tour = setInterval(next, 2400);
  $("play").textContent = "Stop";
  $("play").ariaPressed = "true";
});
choose(state);
start();
