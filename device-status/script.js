const $ = (id) => document.getElementById(id);
const NONE = "Not shared";
const is = (query) => matchMedia(query).matches;
const amount = (bytes) => bytes === undefined ? undefined : bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.ceil(bytes / 1000)} KB`;
const minutes = (seconds) => `${Math.floor(seconds / 3600)} h ${Math.round((seconds % 3600) / 60)} min`;
let battery = null;
let storage = {};
let rate;
let pressure;

/* Every value is a function, so the whole page can be read again whenever something changes */
const GROUPS = {
  Power: {
    Battery: () => battery && `${Math.round(battery.level * 100)}%`,
    Charging: () => battery && (battery.charging ? "Yes" : "No"),
    "Time left": () => battery && (battery.charging ? (battery.level === 1 ? "Full" : Number.isFinite(battery.chargingTime) ? `${minutes(battery.chargingTime)} to full` : "Working it out") : Number.isFinite(battery.dischargingTime) ? minutes(battery.dischargingTime) : "Working it out"),
  },
  Connection: {
    Online: () => (navigator.onLine ? "Yes" : "No"),
    Quality: () => navigator.connection?.effectiveType && `Like ${navigator.connection.effectiveType.toUpperCase()}`,
    Speed: () => navigator.connection?.downlink !== undefined && `About ${navigator.connection.downlink} Mbps`,
    "Data saver": () => navigator.connection && (navigator.connection.saveData ? "On" : "Off"),
  },
  Screen: {
    Size: () => `${screen.width} × ${screen.height}`,
    "Pixels per point": () => String(Number(devicePixelRatio.toFixed(2))),
    "Refresh rate": () => (rate ? `${rate} Hz` : "Measuring"),
    Colours: () => (is("(color-gamut: rec2020)") ? "Rec. 2020" : is("(color-gamut: p3)") ? "P3, wide" : "sRGB, standard"),
    "High brightness": () => (is("(dynamic-range: high)") ? "Yes" : "No"),
  },
  Hardware: {
    "Processor threads": () => navigator.hardwareConcurrency,
    // Rounded by the browser on purpose, so it can't be used to single out a device
    Memory: () => navigator.deviceMemory && `${navigator.deviceMemory} GB or more`,
    "Processor load": () => pressure && { nominal: "Light", fair: "Moderate", serious: "Heavy", critical: "Too heavy" }[pressure],
    "Site storage used": () => amount(storage.usage),
    "Site storage limit": () => amount(storage.quota),
  },
  Input: {
    "Main pointer": () => (is("(pointer: coarse)") ? "Finger" : is("(pointer: fine)") ? "Mouse or pen" : "None"),
    "Touch points": () => navigator.maxTouchPoints,
    "Can hover": () => (is("(any-hover: hover)") ? "Yes" : "No"),
  },
  Preferences: {
    Languages: () => navigator.languages.slice(0, 3).join(", "),
    "Time zone": () => Intl.DateTimeFormat().resolvedOptions().timeZone.replaceAll("_", " "),
    Theme: () => (is("(prefers-color-scheme: dark)") ? "Dark" : "Light"),
    "Less motion": () => (is("(prefers-reduced-motion: reduce)") ? "Yes" : "No"),
    "More contrast": () => (is("(prefers-contrast: more)") ? "Yes" : "No"),
  },
};
const cells = [];
for (const [title, rows] of Object.entries(GROUPS)) {
  const section = document.createElement("section");
  section.innerHTML = `<h2>${title}</h2><dl></dl>`;
  for (const [label, read] of Object.entries(rows)) {
    const row = document.createElement("div");
    row.innerHTML = `<dt>${label}</dt><dd></dd>`;
    section.lastChild.append(row);
    cells.push({ title, label, read, value: row.lastChild });
  }
  $("groups").append(section);
}
function render() {
  for (const { read, value } of cells) {
    const found = read();
    const isMissing = found === undefined || found === null || found === false || found === "";
    const text = isMissing ? NONE : String(found);
    if (value.textContent !== text) value.textContent = text;
    value.classList.toggle("is-none", isMissing);
  }
  const part = (size, all) => `${Math.min(100, Math.max(0, (size / all) * 100)).toFixed(2)}%`;
  const style = $("screen").style;
  style.setProperty("--shape", screen.width / screen.height);
  // Coordinates can start left of the main screen when there are several
  style.setProperty("--x", part(screenX - (screen.availLeft ?? 0), screen.width));
  style.setProperty("--y", part(screenY - (screen.availTop ?? 0), screen.height));
  style.setProperty("--wide", part(outerWidth || innerWidth, screen.width));
  style.setProperty("--tall", part(outerHeight || innerHeight, screen.height));
  $("caption").textContent = `This window covers ${Math.min(100, Math.round((((outerWidth || innerWidth) * (outerHeight || innerHeight)) / (screen.width * screen.height)) * 100))}% of your screen`;
}

for (const type of ["online", "offline", "resize", "languagechange"]) addEventListener(type, render);
navigator.connection?.addEventListener?.("change", render);
for (const query of ["(prefers-color-scheme: dark)", "(prefers-reduced-motion: reduce)", "(prefers-contrast: more)", "(pointer: coarse)", "(dynamic-range: high)"]) matchMedia(query).addEventListener("change", render);
navigator.getBattery?.().then((found) => {
  battery = found;
  for (const type of ["levelchange", "chargingchange", "chargingtimechange", "dischargingtimechange"]) battery.addEventListener(type, render);
  render();
}).catch(() => {});
navigator.storage?.estimate?.().then((found) => {
  storage = found;
  render();
});
if (globalThis.PressureObserver) {
  new PressureObserver((records) => {
    pressure = records.at(-1).state;
    render();
  }).observe("cpu", { sampleInterval: 2000 }).catch(() => {});
}
/* No API gives the refresh rate, so count the frames. The middle gap ignores a slow start. */
const gaps = [];
let before = 0;
requestAnimationFrame(function count(now) {
  if (before) gaps.push(now - before);
  before = now;
  if (gaps.length < 60) return requestAnimationFrame(count);
  const middle = gaps.sort((a, b) => a - b)[30];
  const near = [60, 75, 90, 100, 120, 144, 165, 240].find((value) => Math.abs(1000 / middle - value) < value * 0.04);
  rate = near ?? Math.round(1000 / middle);
  render();
});
// Windows don't report being moved, so look twice a second while the page is in view
setInterval(() => document.hidden || render(), 500);

let lock = null;
let wantsLock = false;
async function hold() {
  try {
    lock = await navigator.wakeLock.request("screen");
  } catch {
    wantsLock = false;
    $("said").textContent = "The device said no. Low battery is the usual reason.";
  }
  $("wake").ariaPressed = String(wantsLock);
  $("wake").textContent = wantsLock ? "Let the screen sleep" : "Keep the screen on";
}
$("wake").hidden = !navigator.wakeLock;
$("wake").addEventListener("click", async () => {
  $("said").textContent = "";
  wantsLock = !wantsLock;
  if (wantsLock) return hold();
  await lock?.release();
  $("wake").ariaPressed = "false";
  $("wake").textContent = "Keep the screen on";
});
// The lock is dropped whenever the page is hidden, so take it again on return
document.addEventListener("visibilitychange", () => wantsLock && !document.hidden && hold());
$("copy").addEventListener("click", async () => {
  const text = Object.keys(GROUPS).map((title) => `${title}\n${cells.filter((cell) => cell.title === title).map(({ label, value }) => `  ${label}: ${value.textContent}`).join("\n")}`).join("\n\n");
  try {
    await navigator.clipboard.writeText(`${text}\n\n${navigator.userAgent}`);
    $("said").textContent = "Copied. Paste it into a bug report.";
  } catch {
    $("said").textContent = "The browser blocked copying. Allow it in the site settings.";
  }
});
render();
