const $ = (id) => document.getElementById(id);
// Safari has no Temporal yet, so it gets the same thing as a download
const T = globalThis.Temporal ?? (await import("https://esm.sh/temporal-polyfill")).Temporal;
const CITIES = [
  ["Los Angeles", "America/Los_Angeles", 34.05, -118.24],
  ["New York", "America/New_York", 40.71, -74],
  ["London", "Europe/London", 51.51, -0.13],
  ["Dubai", "Asia/Dubai", 25.2, 55.27],
  ["Manila", "Asia/Manila", 14.6, 120.98],
  ["Auckland", "Pacific/Auckland", -36.85, 174.76],
];
/* Sky colours by how high the sun is, in degrees: top, middle, horizon */
const SKY = [
  [-18, [6, 9, 20], [10, 15, 34], [18, 25, 50]],
  [-10, [12, 18, 46], [32, 40, 84], [74, 66, 112]],
  [-4, [26, 36, 82], [92, 74, 120], [214, 118, 98]],
  [0, [38, 62, 116], [142, 104, 134], [248, 158, 98]],
  [6, [36, 84, 146], [112, 150, 190], [250, 206, 150]],
  [18, [30, 92, 164], [92, 158, 214], [190, 222, 238]],
  [60, [22, 86, 166], [66, 144, 214], [150, 204, 238]],
];
const SUN = [[-6, [255, 96, 58]], [2, [255, 138, 70]], [10, [255, 214, 130]], [25, [255, 246, 214]]];

const blend = (a, b, t) => `rgb(${a.map((value, i) => Math.round(value + (b[i] - value) * t)).join(" ")})`;
function between(table, height) {
  const at = table.findIndex(([edge]) => edge > height);
  if (at === 0) return table[0].slice(1).map((colour) => blend(colour, colour, 0));
  if (at < 0) return table.at(-1).slice(1).map((colour) => blend(colour, colour, 0));
  const [low, high] = [table[at - 1], table[at]];
  const share = (height - low[0]) / (high[0] - low[0]);
  return low.slice(1).map((colour, i) => blend(colour, high[i + 1], share));
}
/** How many degrees the sun stands above the horizon. Good to about one degree. */
function sunHeight(instant, latitude, longitude) {
  const utc = instant.toZonedDateTimeISO("UTC");
  const rad = Math.PI / 180;
  const tilt = -23.44 * Math.cos((2 * Math.PI * (utc.dayOfYear + 10)) / 365);
  const hours = utc.hour + utc.minute / 60;
  const turn = (hours - 12) * 15 + longitude;
  return Math.asin(Math.sin(latitude * rad) * Math.sin(tilt * rad) + Math.cos(latitude * rad) * Math.cos(tilt * rad) * Math.cos(turn * rad)) / rad;
}

const skies = CITIES.map(([name, zone, latitude, longitude]) => {
  const el = document.createElement("li");
  el.className = "sky";
  el.innerHTML = `<h2>${name}</h2><time></time><p></p><div class="sun"></div>`;
  $("skies").append(el);
  return { el, zone, latitude, longitude };
});
const here = T.Now.timeZoneId();
const clock = { hour: "numeric", minute: "2-digit" };
function render() {
  const shift = Number($("shift").value);
  const instant = T.Now.instant().add({ minutes: shift });
  const mine = instant.toZonedDateTimeISO(here);
  for (const { el, zone, latitude, longitude } of skies) {
    const local = instant.toZonedDateTimeISO(zone);
    const height = sunHeight(instant, latitude, longitude);
    const [, time, note, sun] = el.children;
    time.textContent = local.toLocaleString("en", clock);
    time.dateTime = local.toString({ timeZoneName: "never", smallestUnit: "minute" });
    const days = mine.toPlainDate().until(local.toPlainDate()).days;
    const state = height > 6 ? "Day" : height > -0.8 ? "Low sun" : height > -12 ? "Twilight" : "Night";
    note.textContent = days ? `${state}, ${days > 0 ? "a day ahead" : "a day behind"}` : state;
    const [top, middle, low] = between(SKY, height);
    el.style.background = `linear-gradient(${top} 12%, ${middle} 62%, ${low})`;
    sun.style.setProperty("--up", Math.max(-20, height).toFixed(1));
    sun.style.setProperty("--sun", between(SUN, height)[0]);
  }
  const hours = Math.abs(shift) / 60;
  const far = hours < 1 ? `${Math.abs(shift)} min` : `${Number(hours.toFixed(1))} h`;
  $("when").textContent = shift ? `${far} ${shift > 0 ? "from now" : "ago"}` : "Now";
  $("shift").setAttribute("aria-valuetext", `${$("when").textContent}, ${mine.toLocaleString("en", { weekday: "long", ...clock })} for you`);
  $("now").disabled = !shift;
}
$("shift").addEventListener("input", render);
$("now").addEventListener("click", () => {
  $("shift").value = 0;
  render();
  $("shift").focus();
});
/* Dragging across the skies turns the Earth */
let grip = null;
$("skies").addEventListener("pointerdown", (event) => {
  if (event.button) return;
  $("skies").setPointerCapture(event.pointerId);
  grip = { x: event.clientX, from: Number($("shift").value) };
});
$("skies").addEventListener("pointermove", (event) => {
  if (!grip) return;
  $("shift").value = grip.from + ((event.clientX - grip.x) / innerWidth) * 960;
  render();
});
for (const type of ["pointerup", "pointercancel"]) $("skies").addEventListener(type, () => (grip = null));
render();
// Wait for the next full minute, then keep step with it
setTimeout(() => {
  render();
  setInterval(render, 60_000);
}, 60_000 - (Date.now() % 60_000));
