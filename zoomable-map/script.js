// A made-up city railway. Main stations are named from far away, the rest as you
// get closer, and what is nearby appears last.
const lines = [
  { name: "Coast line", color: "#2f7fc1", stops: [["Pier One", 120, 760, 1, "Ticket office, ferries"], ["Salt Market", 300, 760, 0, "Fish, fruit, knives"], ["Customs House", 460, 680, 0, "Museum, closed Mondays"], ["Central", 760, 600, 1, "All lines, left luggage"], ["Theatre", 960, 600, 0, "Two cinemas, one stage"], ["Lantern Bridge", 1160, 680, 0, "Night market on Fridays"], ["Saint Clara", 1360, 680, 0, "Hospital, main entrance"], ["Lighthouse", 1660, 760, 1, "Beach, 6 minutes on foot"]] },
  { name: "Hill line", color: "#c8421c", stops: [["University", 480, 160, 1, "Library, open to midnight"], ["Observatory", 480, 320, 0, "Public nights on Saturday"], ["Botanic Garden", 600, 440, 0, "Orchid house, free entry"], ["Central", 760, 600, 1, "All lines, left luggage"], ["Old Town", 760, 780, 0, "Clock tower, courtyards"], ["Stadium", 900, 940, 0, "Gates A to F"], ["South Depot", 900, 1080, 1, "Last stop, tram museum"]] },
  { name: "Ring line", color: "#2f9e7e", stops: [["Observatory", 480, 320, 0, ""], ["Kite Field", 760, 240, 0, "Weekend football"], ["North Gate", 1040, 240, 1, "Buses to the airport"], ["Paper Mill", 1240, 400, 0, "Studios, a bakery"], ["Lantern Bridge", 1160, 680, 0, ""], ["Glassworks", 1100, 860, 0, "Open workshops at 3 pm"], ["Stadium", 900, 940, 0, ""], ["Canal Street", 620, 940, 0, "Boat hire, repairs"], ["Salt Market", 300, 760, 0, ""], ["West Hill", 260, 480, 1, "View over the harbour"], ["Observatory", 480, 320, 0, ""]] },
  { name: "Airport line", color: "#8268c9", stops: [["Central", 760, 600, 1, ""], ["Theatre", 960, 600, 0, ""], ["Paper Mill", 1240, 400, 0, ""], ["Orchard", 1440, 280, 0, "Garden centre, school"], ["Airport", 1700, 200, 1, "Terminals 1 and 2"]] },
];
const WORLD = { x: 60, y: 100, w: 1740, h: 1040 };
const MAX = 6;

const $ = (id) => document.getElementById(id);
const view = $("view");
const world = $("world");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const stations = new Map();
for (const { stops } of lines) {
  for (const [name, x, y, main, near] of stops) {
    const known = stations.get(name);
    if (known) {
      known.lines += 1;
      known.near ||= near;
    } else stations.set(name, { name, x, y, main, near, lines: 1 });
  }
}
world.innerHTML = lines.map(({ color, stops }) =>
  `<polyline class="track" stroke="${color}" points="${stops.map(([, x, y]) => `${x},${y}`).join(" ")}"/>`
).join("") + `<g id="labels"></g>`;
const labels = $("labels");
for (const station of stations.values()) {
  const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
  group.innerHTML =
    `<circle class="stop" r="${station.lines > 1 ? 9 : 6}" stroke-width="${station.lines > 1 ? 4 : 3}"/><text class="name${station.main ? "" : " is-minor"}" x="16" y="-12" font-size="15" stroke-width="5">${station.name}</text><text class="near" x="16" y="25" font-size="13" stroke-width="5">${station.near}</text>`;
  labels.append(group);
  station.el = group;
}
$("station").append(
  ...[...stations.keys()].sort().map((name) => new Option(name)),
);

/* The camera: a scale, and the screen position of the world's origin */
const camera = { x: 0, y: 0, z: 1 };
let least = 1;

function clamp() {
  camera.z = Math.max(least, Math.min(MAX, camera.z));
  // Keep some of the map in view at all times
  const { width, height } = view.getBoundingClientRect();
  for (const [axis, size, from, length] of [["x", width, WORLD.x, WORLD.w], ["y", height, WORLD.y, WORLD.h]]) {
    const start = from * camera.z;
    const span = length * camera.z;
    camera[axis] = span <= size
      ? (size - span - (axis === "x" ? 60 : 0)) / 2 - start
      : Math.max(size - 60 - start - span, Math.min(60 - start, camera[axis]));
  }
}
function render() {
  clamp();
  world.setAttribute("transform", `translate(${camera.x} ${camera.y}) scale(${camera.z})`);
  const grow = 1 / camera.z;
  for (const { el, x, y } of stations.values()) el.setAttribute("transform", `translate(${x} ${y}) scale(${grow})`);
  view.dataset.detail = camera.z < Math.max(0.75, least * 1.35) ? 1 : camera.z < 1.7 ? 2 : 3;
}
/** Change the scale while the point under (px, py) stays where it is. */
function zoomAt(px, py, z) {
  const next = Math.max(least, Math.min(MAX, z));
  camera.x = px - (px - camera.x) * next / camera.z;
  camera.y = py - (py - camera.y) * next / camera.z;
  camera.z = next;
}

let flight = 0;
function stopFlight() {
  cancelAnimationFrame(flight);
}
function flyTo(goal, duration = 420) {
  stopFlight();
  const from = { ...camera };
  if (reduced.matches) duration = 0;
  const { width, height } = view.getBoundingClientRect();
  // Move the centre of the view through the world, so long trips stay smooth
  const centre = (c) => [(width / 2 - c.x) / c.z, (height / 2 - c.y) / c.z];
  const [ax, ay] = centre(from);
  const [bx, by] = centre(goal);
  const began = performance.now();
  const step = (now) => {
    const t = duration ? Math.min(1, Math.max(0, now - began) / duration) : 1;
    const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    camera.z = from.z * (goal.z / from.z) ** e;
    camera.x = width / 2 - (ax + (bx - ax) * e) * camera.z;
    camera.y = height / 2 - (ay + (by - ay) * e) * camera.z;
    render();
    if (t < 1) flight = requestAnimationFrame(step);
  };
  step(began);
}
function fit() {
  const { width, height } = view.getBoundingClientRect();
  // Names stick out to the right of the last station, so leave them some room
  least = Math.min((width - 100) / WORLD.w, (height - 40) / WORLD.h);
  return { z: least, x: (width - 60 - WORLD.w * least) / 2 - WORLD.x * least, y: (height - WORLD.h * least) / 2 - WORLD.y * least };
}
function zoomBy(factor) {
  const { width, height } = view.getBoundingClientRect();
  const z = Math.max(least, Math.min(MAX, camera.z * factor));
  flyTo({
    z,
    x: width / 2 - (width / 2 - camera.x) * z / camera.z,
    y: height / 2 - (height / 2 - camera.y) * z / camera.z,
  }, 240);
}

/* One pointer pans, two pinch */
const pointers = new Map();
const place = (event) => {
  const box = view.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
};
view.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || event.target.closest(".buttons")) return;
  stopFlight();
  view.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, place(event));
  view.classList.add("is-held");
});
view.addEventListener("pointermove", (event) => {
  const was = pointers.get(event.pointerId);
  if (!was) return;
  const now = place(event);
  const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
  if (other) {
    const before = Math.hypot(was.x - other.x, was.y - other.y);
    const after = Math.hypot(now.x - other.x, now.y - other.y);
    zoomAt((now.x + other.x) / 2, (now.y + other.y) / 2, camera.z * after / Math.max(1, before));
    camera.x += (now.x - was.x) / 2;
    camera.y += (now.y - was.y) / 2;
  } else {
    camera.x += now.x - was.x;
    camera.y += now.y - was.y;
  }
  pointers.set(event.pointerId, now);
  render();
});
for (const type of ["pointerup", "pointercancel"]) {
  view.addEventListener(type, (event) => {
    pointers.delete(event.pointerId);
    if (!pointers.size) view.classList.remove("is-held");
  });
}
view.addEventListener("dblclick", (event) => {
  if (event.target.closest(".buttons")) return;
  const { x, y } = place(event);
  const z = Math.min(MAX, camera.z * 2);
  flyTo({ z, x: x - (x - camera.x) * z / camera.z, y: y - (y - camera.y) * z / camera.z }, 260);
});
view.addEventListener("wheel", (event) => {
  event.preventDefault();
  stopFlight();
  // A trackpad pans with two fingers and sends ctrlKey for a pinch. A mouse
  // wheel moves in large, purely vertical steps.
  const isWheel = event.deltaMode !== 0 || (event.deltaX === 0 && Math.abs(event.deltaY) >= 80);
  if (event.ctrlKey || event.metaKey || isWheel) {
    const { x, y } = place(event);
    const amount = isWheel ? Math.sign(event.deltaY) * 0.2 : event.deltaY * 0.01;
    zoomAt(x, y, camera.z * Math.exp(-amount));
  } else {
    camera.x -= event.deltaX;
    camera.y -= event.deltaY;
  }
  render();
}, { passive: false });

view.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.target !== view) return;
  const pan = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[event.key];
  if (pan) {
    stopFlight();
    camera.x += pan[0];
    camera.y += pan[1];
    render();
  } else if (event.key === "+" || event.key === "=") zoomBy(1.5);
  else if (event.key === "-") zoomBy(1 / 1.5);
  else if (event.key === "0") flyTo(fit());
  else return;
  event.preventDefault();
});
$("in").addEventListener("click", () => zoomBy(1.6));
$("out").addEventListener("click", () => zoomBy(1 / 1.6));
$("all").addEventListener("click", () => flyTo(fit()));
$("station").addEventListener("change", () => {
  const station = stations.get($("station").value);
  if (!station) return void flyTo(fit());
  const { width, height } = view.getBoundingClientRect();
  const z = 2.2;
  flyTo({ z, x: width / 2 - station.x * z - 40, y: height / 2 - station.y * z }, 900);
  const on = lines.filter(({ stops }) => stops.some(([name]) => name === station.name)).map(({ name }) => name);
  $("status").textContent = `${station.name}. ${station.near}. On the ${on.join(" and the ")}.`;
});
new ResizeObserver(() => {
  const wasFit = Math.abs(camera.z - least) < 0.001;
  const all = fit();
  if (wasFit || !camera.x) Object.assign(camera, all);
  render();
}).observe(view);
Object.assign(camera, fit());
render();
