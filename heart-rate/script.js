const $ = (id) => document.getElementById(id);
const canvas = $("line");
const pen = canvas.getContext("2d");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const SECONDS = 5;
const DELAY = 0.45; // Drawn slightly late, so each beat is known before it appears
let beats = [];
let rates = [];
let gap = 1;
let next = 0;
let source = null;
let last = null;

/** The shape of one beat, t seconds after it starts. A drawing, not a medical trace. */
const bump = (t, middle, width, height) => height * Math.exp(-(((t - middle) / width) ** 2));
const shape = (t) => bump(t, 0.04, 0.022, 0.13) + bump(t, 0.135, 0.008, -0.14) + bump(t, 0.16, 0.011, 1) + bump(t, 0.187, 0.01, -0.26) + bump(t, 0.36, 0.042, 0.24);
const now = () => performance.now() / 1000;

function draw() {
  const { clientWidth: w, clientHeight: h } = canvas;
  const dpr = devicePixelRatio;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  pen.setTransform(dpr, 0, 0, dpr, 0, 0);
  pen.clearRect(0, 0, w, h);
  const time = now();
  if (source) {
    // Between readings, beats are placed at the latest known distance
    while (next < time + 0.1) {
      beats.push(next);
      next += gap;
    }
    beats = beats.filter((beat) => beat > time - SECONDS - 2);
  }
  const end = time - DELAY;
  pen.strokeStyle = getComputedStyle(canvas).color;
  pen.lineWidth = 3;
  pen.lineJoin = pen.lineCap = "round";
  // With reduced motion the line stays put and is redrawn page by page
  const from = still.matches ? Math.floor(end / SECONDS) * SECONDS : end - SECONDS;
  const until = still.matches ? end : from + SECONDS;
  const fade = pen.createLinearGradient(0, 0, w, 0);
  fade.addColorStop(0, "transparent");
  fade.addColorStop(0.25, pen.strokeStyle);
  if (!still.matches) pen.strokeStyle = fade;
  pen.beginPath();
  let y = 0;
  for (let x = 0; x <= w - 8; x += 1) {
    const t = from + (x / (w - 8)) * SECONDS;
    if (t > until) break;
    y = h * 0.74 - beats.reduce((sum, beat) => (t > beat && t < beat + 0.6 ? sum + shape(t - beat) : sum), 0) * h * 0.62;
    pen.lineTo(x, y);
  }
  pen.stroke();
  if (source && !still.matches) {
    pen.fillStyle = getComputedStyle(canvas).color;
    pen.beginPath();
    pen.arc(w - 8, y, 6, 0, Math.PI * 2);
    pen.fill();
  }
  if (source && !document.hidden) requestAnimationFrame(draw);
}

function reading(rate, gaps = []) {
  if (!rate) return;
  last = rate;
  gap = gaps.length ? gaps.at(-1) : 60 / rate;
  gap = Math.min(2, Math.max(0.25, gap));
  rates.push(rate);
  $("rate").textContent = rate;
  $("low").textContent = Math.min(...rates.slice(-3600));
  $("high").textContent = Math.max(...rates.slice(-3600));
  $("mean").textContent = Math.round(rates.reduce((sum, n) => sum + n, 0) / rates.length);
}
function begin(kind) {
  end();
  source = kind;
  rates = [];
  beats = [];
  next = now();
  requestAnimationFrame(draw);
}
function end() {
  source?.stop();
  source = null;
  $("example").textContent = "Play an example";
  $("connect").textContent = "Connect a strap";
}
setInterval(() => {
  if (source && last) $("status").textContent = `${last} beats a minute`;
}, 10_000);
document.addEventListener("visibilitychange", () => {
  if (document.hidden || !source) return;
  next = now();
  draw();
});

/* A strap or watch, over Bluetooth */
/** The first byte says how the rest is laid out. */
function decode(view) {
  const flags = view.getUint8(0);
  const isWide = flags & 1;
  const rate = isWide ? view.getUint16(1, true) : view.getUint8(1);
  let at = isWide ? 3 : 2;
  if (flags & 8) at += 2; // Energy used, not shown here
  const gaps = [];
  if (flags & 16) for (; at + 1 < view.byteLength; at += 2) gaps.push(view.getUint16(at, true) / 1024);
  return [rate, gaps];
}
$("connect").addEventListener("click", async () => {
  if (source?.isStrap) {
    end();
    $("message").textContent = "Disconnected";
    return;
  }
  if (!navigator.bluetooth) {
    $("message").textContent = "This browser can’t use Bluetooth. Try Chrome or Edge, or play the example.";
    return;
  }
  try {
    $("message").textContent = "Choose your strap in the list";
    const device = await navigator.bluetooth.requestDevice({ filters: [{ services: ["heart_rate"] }] });
    $("message").textContent = `Connecting to ${device.name ?? "your strap"}`;
    const server = await device.gatt.connect();
    const service = await server.getPrimaryService("heart_rate");
    const value = await service.getCharacteristic("heart_rate_measurement");
    const read = () => reading(...decode(value.value));
    const lost = () => {
      if (source?.device !== device) return;
      end();
      $("message").textContent = "The strap disconnected. Move closer and connect again.";
    };
    begin({ isStrap: true, device, stop() {
      value.removeEventListener("characteristicvaluechanged", read);
      device.removeEventListener("gattserverdisconnected", lost);
      device.gatt.disconnect();
    } });
    value.addEventListener("characteristicvaluechanged", read);
    device.addEventListener("gattserverdisconnected", lost);
    await value.startNotifications();
    $("connect").textContent = "Disconnect";
    $("message").textContent = `Connected to ${device.name ?? "your strap"}. It has to touch your skin.`;
  } catch (error) {
    if (source?.isStrap) end();
    $("message").textContent = error.name === "NotFoundError"
      ? "No strap chosen. Wear it so that it wakes up, then try again."
      : "Couldn’t connect. Check that Bluetooth is on and no other app is using the strap.";
  }
});

/* Someone climbing stairs and resting. Made up. */
const CLIMB = [72, 74, 79, 86, 94, 103, 112, 119, 125, 128, 129, 126, 119, 110, 101, 93, 86, 80, 76, 73];
$("example").addEventListener("click", () => {
  const wasPlaying = source && !source.isStrap;
  end();
  if (wasPlaying) {
    $("message").textContent = "";
    return;
  }
  let step = 0;
  const tick = () => reading(CLIMB[step++ % CLIMB.length] + Math.round(Math.random() * 2));
  const timer = setInterval(tick, 1000);
  begin({ stop: () => clearInterval(timer) });
  tick();
  $("example").textContent = "Stop";
  $("message").textContent = "An example of someone climbing stairs, then resting";
});
new ResizeObserver(() => source || draw()).observe(canvas);
// Start with the example, so there is something to look at
$("example").click();
