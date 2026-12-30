const $ = (id) => document.getElementById(id);
const dial = $("dial"), face = $("face");
const PLACES = [
  ["Mayon Volcano", 13.2548, 123.6861], ["Mount Fuji", 35.3606, 138.7274], ["Uluru", -25.3444, 131.0369],
  ["Taj Mahal", 27.1751, 78.0421], ["Great Pyramid", 29.9792, 31.1342], ["Eiffel Tower", 48.8584, 2.2945],
  ["Kilimanjaro", -3.0674, 37.3556], ["Statue of Liberty", 40.6892, -74.0445], ["Machu Picchu", -13.1631, -72.545],
  ["Easter Island", -27.1127, -109.3497], ["Golden Gate Bridge", 37.8199, -122.4783], ["South Pole", -90, 0],
];
const STARTS = [["Manila", 14.5995, 120.9842], ["Cebu City", 10.3157, 123.8854], ["Tokyo", 35.6812, 139.7671], ["Sydney", -33.8688, 151.2093], ["Dubai", 25.2048, 55.2708], ["London", 51.5072, -0.1276], ["New York", 40.7128, -74.006], ["São Paulo", -23.5505, -46.6333]];
const POINTS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
const RADIUS = 6371, HALF = Math.PI * RADIUS, RIM = 196;
const rad = (degrees) => degrees * Math.PI / 180;
const wrap = (degrees) => ((degrees % 360) + 360) % 360;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const number = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });

/** Shortest way over the curve of the Earth: how far, and which way to set off. */
function way([lat, lon], [toLat, toLon]) {
  const a = rad(lat), b = rad(toLat), across = rad(toLon - lon);
  const h = Math.sin((b - a) / 2) ** 2 + Math.cos(a) * Math.cos(b) * Math.sin(across / 2) ** 2;
  return {
    far: 2 * RADIUS * Math.asin(Math.min(1, Math.sqrt(h))),
    bearing: wrap(Math.atan2(Math.sin(across) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(across)) * 180 / Math.PI),
  };
}

const rows = [];
let following = false, from = STARTS[0].slice(1), chosen = 0, facing = 0, shown = 0, ways = [], frame = 0;
const draw = (tag, attributes, text = "", parent = face) => {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text) node.textContent = text;
  parent.append(node);
  return node;
};
// Near places need more room than far ones, so distance is squeezed towards the rim
let big = 1; // Words grow inside the drawing as the dial gets smaller, so they stay readable on a phone
const reach = (far) => 34 + (RIM - 34) * Math.sqrt(far / HALF);

/* Everything that turns with you. Words are placed again each time so they stay upright. */
function paint() {
  big = Math.min(1.75, Math.max(1, 540 / (face.clientWidth || 540)));
  face.style.setProperty("--big", big);
  face.replaceChildren();
  for (const far of [1000, 5000, 10000, HALF]) draw("circle", { r: reach(far), class: "ring" });
  for (let degrees = 0; degrees < 360; degrees += 10) {
    const a = rad(degrees - shown), long = degrees % 30 === 0;
    draw("line", { x1: Math.sin(a) * (RIM + 8), y1: -Math.cos(a) * (RIM + 8), x2: Math.sin(a) * (RIM + (long ? 18 : 13)), y2: -Math.cos(a) * (RIM + (long ? 18 : 13)), class: long ? "tick tick--long" : "tick" });
  }
  for (const [i, letter] of ["N", "E", "S", "W"].entries()) {
    const a = rad(i * 90 - shown);
    draw("text", { x: Math.sin(a) * (RIM + 36), y: -Math.cos(a) * (RIM + 36) + 6, class: i ? "point" : "point point--north", "text-anchor": "middle" }, letter);
  }
  const spots = ways.map(({ far, bearing }) => {
    const a = rad(bearing - shown), r = reach(far);
    return [Math.sin(a) * r, -Math.cos(a) * r];
  });
  const [x, y] = spots[chosen], length = Math.hypot(x, y) || 1;
  draw("line", { x1: x / length * 14, y1: y / length * 14, x2: x - x / length * 9, y2: y - y / length * 9, class: "line" });
  const boxes = spots.map(([px, py]) => [px - 6, py - 6, px + 6, py + 6]);
  // Names keep off the line too
  for (let t = 0.1; t < 0.95; t += 0.08) boxes.push([x * t - 4, y * t - 4, x * t + 4, y * t + 4]);
  // The chosen name goes first, and others only where there is room
  const order = [chosen, ...spots.keys()].filter((item, i, all) => all.indexOf(item) === i);
  for (const i of order) {
    const [px, py] = spots[i], isOn = i === chosen;
    draw("circle", { cx: px, cy: py, r: isOn ? 8 : 4.5, class: isOn ? "dot is-on" : "dot" });
    const wide = PLACES[i][0].length * (isOn ? 8 : 6.4) * big;
    const tries = [[12, 5 * big, "start"], [-12, 5 * big, "end"], [0, -14, "middle"], [0, 12 + 12 * big, "middle"]];
    if (px > 40) tries.unshift(tries.splice(1, 1)[0]);
    for (const [dx, dy, anchor] of tries) {
      const left = px + dx - (anchor === "end" ? wide : anchor === "middle" ? wide / 2 : 0);
      const box = [left, py + dy - 13 * big, left + wide, py + dy + 4 * big];
      const isClear = Math.max(Math.hypot(box[0], py + dy), Math.hypot(box[2], py + dy)) < RIM + 4 && !boxes.some((b, n) => n !== i && b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1]);
      if (!isClear && !(isOn && anchor === tries[3][2] && dy === tries[3][1])) continue;
      boxes.push(box);
      draw("text", { x: px + dx, y: py + dy, "text-anchor": anchor, class: isOn ? "name is-on" : "name" }, PLACES[i][0]);
      break;
    }
  }
  draw("path", { d: "M0 -11L8 9L0 5L-8 9Z", class: "you" });
  for (const [i, row] of rows.entries()) row.querySelector("svg").style.rotate = `${ways[i].bearing - shown}deg`;
}
function turnTo(to, now = false) {
  facing = wrap(to);
  dial.setAttribute("aria-valuenow", Math.round(facing) % 360);
  dial.setAttribute("aria-valuetext", `${Math.round(facing) % 360} ${Math.round(facing) % 360 === 1 ? "degree" : "degrees"}, ${POINTS[Math.round(facing / 45) % 8]}`);
  if (now || calm.matches) {
    cancelAnimationFrame(frame);
    frame = 0;
    shown = facing;
    return paint();
  }
  if (frame) return;
  const tick = () => {
    const left = wrap(facing - shown + 180) - 180; // The short way round
    shown = Math.abs(left) < 0.1 ? facing : wrap(shown + left * 0.16);
    paint();
    frame = shown === facing ? 0 : requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}
const place = () => {
  ways = PLACES.map(([, lat, lon]) => way(from, [lat, lon]));
  const order = [...PLACES.keys()].sort((a, b) => ways[a].far - ways[b].far);
  // Moved only when the order changes, so focus stays where it is
  if (order.some((i, n) => $("places").children[n] !== rows[i])) $("places").append(...order.map((i) => rows[i]));
  for (const i of PLACES.keys()) {
    const row = rows[i], { far, bearing } = ways[i];
    row.querySelector(".far").textContent = `${number.format(far)} km`;
    row.querySelector(".sr-only").textContent = `, ${POINTS[Math.round(bearing / 45) % 8]}`;
  }
};
function choose(i, turn = true) {
  chosen = i;
  for (const [n, row] of rows.entries()) row.firstChild.setAttribute("aria-pressed", n === i);
  if (turn && !following) turnTo(ways[i].bearing);
  else paint();
}

for (const [i, [name]] of PLACES.entries()) {
  const row = document.createElement("li");
  row.innerHTML = `<button type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l6.500 17L12 16.500 5.500 20z"/></svg><span></span><span class="far"></span><span class="sr-only"></span></button>`;
  row.querySelector("span").textContent = name;
  row.firstChild.addEventListener("click", () => {
    choose(i);
    $("said").textContent = `${name} is ${number.format(ways[i].far)} km ${POINTS[Math.round(ways[i].bearing / 45) % 8]}`;
  });
  rows.push(row);
}

/* Where from */
$("from").append(new Option("Start from", "", true, true), ...STARTS.map(([name], i) => new Option(name, i)));
$("from").options[0].disabled = true;
function setFrom(name, spot) {
  from = spot;
  $("from-name").textContent = `From ${name}`;
  place();
  choose(chosen);
}
$("from").addEventListener("change", () => {
  const [name, ...spot] = STARTS[$("from").value];
  setFrom(name, spot);
  $("said").textContent = "";
});
$("here").addEventListener("click", () => {
  if (!navigator.geolocation) return void ($("said").textContent = "This browser can’t tell where it is. Pick a city instead.");
  $("here").disabled = true;
  $("said").textContent = "Finding you";
  // The landmarks are far away, so a rough position is plenty
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    $("here").disabled = false;
    $("from").selectedIndex = 0;
    setFrom("where you are", [coords.latitude, coords.longitude]);
    const off = coords.accuracy < 1000 ? `${Math.round(coords.accuracy)} m` : `${number.format(coords.accuracy / 1000)} km`;
    $("said").textContent = `Found you to within ${off}. Nothing was sent or saved.`;
  }, ({ code }) => {
    $("here").disabled = false;
    $("said").textContent = code === 1 ? "Location is blocked for this page. Pick a city instead." : code === 3 ? "That took too long. Try again, or pick a city." : "This device couldn’t work out where it is. Pick a city instead.";
  }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 });
});

/* Turning by hand */
let grip = null;
const angle = (event) => {
  const box = dial.getBoundingClientRect();
  return Math.atan2(event.clientX - box.x - box.width / 2, -(event.clientY - box.y - box.height / 2)) * 180 / Math.PI;
};
dial.addEventListener("pointerdown", (event) => {
  if (event.button) return;
  dial.setPointerCapture(event.pointerId);
  grip = { angle: angle(event), facing: shown, id: event.pointerId, moved: 0, x: event.clientX, y: event.clientY };
});
dial.addEventListener("pointermove", (event) => {
  if (grip?.id !== event.pointerId) return;
  grip.moved = Math.max(grip.moved, Math.hypot(event.clientX - grip.x, event.clientY - grip.y));
  if (grip.moved < 4) return;
  unfollow();
  turnTo(grip.facing - (angle(event) - grip.angle), true);
});
dial.addEventListener("pointerup", (event) => {
  if (grip && grip.moved < 4) {
    // A tap picks the nearest dot
    const box = face.getBoundingClientRect(), x = (event.clientX - box.x) / box.width * 500 - 250, y = (event.clientY - box.y) / box.height * 500 - 250;
    const near = ways.map(({ far, bearing }, i) => [Math.hypot(Math.sin(rad(bearing - shown)) * reach(far) - x, -Math.cos(rad(bearing - shown)) * reach(far) - y), i]).sort((a, b) => a[0] - b[0])[0];
    if (near[0] < 30) rows[near[1]].firstChild.click();
  }
  grip = null;
});
dial.addEventListener("pointercancel", () => grip = null);
dial.addEventListener("keydown", (event) => {
  const by = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 45, PageDown: -45 }[event.key];
  if (!by && event.key !== "Home") return;
  event.preventDefault();
  unfollow();
  turnTo(by ? facing + by : 0);
});

/* Turning with a phone. iPhones ask first and give a compass heading, others count the other way round. */
const feel = (event) => {
  const heading = event.webkitCompassHeading ?? (event.absolute && event.alpha !== null ? 360 - event.alpha : null);
  if (heading === null) return;
  turnTo(heading + (screen.orientation?.angle ?? 0));
};
const kind = "ondeviceorientationabsolute" in globalThis ? "deviceorientationabsolute" : "deviceorientation";
function unfollow() {
  if (!following) return;
  following = false;
  removeEventListener(kind, feel);
  $("turn").textContent = "Turn with my phone";
}
$("turn").hidden = !(globalThis.DeviceOrientationEvent && matchMedia("(pointer: coarse)").matches);
$("turn").addEventListener("click", async () => {
  if (following) return unfollow();
  const answer = DeviceOrientationEvent.requestPermission ? await DeviceOrientationEvent.requestPermission().catch(() => "denied") : "granted";
  if (answer !== "granted") return void ($("said").textContent = "The compass is blocked for this page. Turn the dial by hand instead.");
  following = true;
  $("turn").textContent = "Stop turning";
  $("said").textContent = "Hold your phone flat and turn around";
  addEventListener(kind, feel);
});

setFrom(STARTS[0][0], STARTS[0].slice(1));
choose(1, false);
turnTo(0, true);
