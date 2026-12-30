import { barsOf, checkDigit, readPicture } from "./ean.js";
import { drawPack } from "./packs.js";
const $ = (id) => document.getElementById(id);
const glass = $("glass"), video = $("video");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const money = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
// Numbers that start with 2 are set aside for shops to use inside, so these belong to no real product
const code = (n) => {
  const twelve = `20026${String(n * 7919 % 9999999).padStart(7, "0")}`;
  return twelve + checkDigit(twelve);
};
const GOODS = [
  ["Mango nectar", 38, "carton", "#ffb21c", "#b43a12"], ["Sardines", 27.5, "can", "#d8362a", "#ffe9b8"], ["Barako coffee", 185, "bag", "#3b2418", "#f0c987"],
  ["Coconut vinegar", 42, "bottle", "#2f7d4f", "#f3f0d8"], ["Rice crackers", 56.25, "bag", "#2c6fbf", "#ffffff"], ["Evaporated milk", 33, "can", "#f4efe4", "#c2281f"],
].map(([name, price, shape, colour, ink], i) => ({ name, price, shape, colour, ink, code: code(i + 1), tilt: [-7, 5, -4, 6, -5, 4][i] }));
const byCode = new Map(GOODS.map((item) => [item.code, item]));

/* The scanner. The browser’s own reader where there is one, and ours everywhere else. */
let own = null;
const surface = Object.assign(document.createElement("canvas"), { width: 480, height: 320 }), pen = surface.getContext("2d", { willReadFrequently: true });
const setUp = (async () => {
  try {
    if ((await BarcodeDetector.getSupportedFormats()).includes("ean_13")) own = new BarcodeDetector({ formats: ["ean_13"] });
  } catch { /* Not in this browser */ }
})();
async function look() {
  await setUp;
  if (own) {
    try {
      const [found] = await own.detect(surface);
      if (found) return found.rawValue;
    } catch {
      own = null; // Some systems list a reader they can’t start
    }
  }
  return readPicture(pen.getImageData(0, 0, surface.width, surface.height));
}

let audio = null;
function beep(isKnown) {
  audio ??= new AudioContext();
  audio.resume();
  const now = audio.currentTime, wave = audio.createOscillator(), gain = audio.createGain();
  wave.type = "square";
  wave.frequency.value = isKnown ? 1760 : 440;
  gain.gain.setValueAtTime(0.05, now);
  gain.gain.setValueAtTime(0.05, now + 0.09);
  gain.gain.linearRampToValueAtTime(0, now + 0.11);
  wave.connect(gain).connect(audio.destination);
  wave.start(now);
  wave.stop(now + 0.12);
}

/* Receipt */
const lines = new Map(); // code → { item, count, row }
function add(number) {
  const item = byCode.get(number) ?? { name: `Item ${number}`, price: 0, code: number };
  let line = lines.get(number);
  if (!line) {
    const row = document.createElement("li");
    row.innerHTML = `<span class="what"></span><span class="price"></span><button type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12h10"/></svg></button>`;
    row.querySelector("button").setAttribute("aria-label", `Take off one ${item.name}`);
    row.querySelector("button").addEventListener("click", () => {
      if (--line.count) return total();
      const next = row.nextElementSibling ?? row.previousElementSibling;
      row.remove();
      lines.delete(number);
      total();
      (next?.querySelector("button") ?? $("camera")).focus();
    });
    line = { item, count: 0, row };
    lines.set(number, line);
    $("lines").append(row);
    if (!calm.matches) row.animate({ height: ["0px", `${row.offsetHeight}px`], opacity: [0, 1] }, { duration: 260, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  } else if (!calm.matches) line.row.animate({ backgroundColor: ["#ffd23e88", "#ffd23e00"] }, 700);
  line.count++;
  total();
  $("said").textContent = byCode.has(number) ? `${item.name}, ${money.format(item.price)}` : `${number} isn’t sold here, so it has no price`;
  beep(byCode.has(number));
}
function total() {
  let sum = 0;
  for (const { item, count, row } of lines.values()) {
    sum += item.price * count;
    row.querySelector(".what").textContent = count > 1 ? `${count} × ${item.name}` : item.name;
    row.querySelector(".price").textContent = item.price ? money.format(item.price * count) : "No price";
  }
  $("total").textContent = money.format(sum);
  $("none").hidden = lines.size > 0;
  $("clear").disabled = !lines.size;
}
$("clear").addEventListener("click", () => {
  lines.clear();
  $("lines").replaceChildren();
  total();
  $("said").textContent = "The receipt is empty";
});

/** Paints what the glass would see of this pack’s label, tilted as it lies, then reads those pixels. */
async function scan(item, dx, dy, tilt) {
  const { width, height } = surface, bars = barsOf(item.code), unit = 2.6;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.fillStyle = item.colour;
  pen.fillRect(0, 0, width, height);
  pen.translate(width / 2 + dx, height / 2 + dy);
  pen.rotate(tilt * Math.PI / 180);
  pen.fillStyle = "#fff";
  pen.fillRect(-60 * unit, -56, 120 * unit, 112);
  pen.fillStyle = "#16120f";
  for (const [i, bar] of [...bars].entries()) if (bar === "1") pen.fillRect((i - 47.5) * unit, -46, unit, 92);
  return look();
}
let isBusy = false;
async function present(pack, item, dx = 0, dy = 0) {
  if (isBusy) return;
  isBusy = true;
  glass.classList.add("is-reading");
  try {
    const number = await scan(item, dx, dy, item.tilt);
    if (number) add(number);
    else $("said").textContent = "It couldn’t see the whole barcode. Put it nearer the middle.";
  } finally {
    isBusy = false;
    setTimeout(() => glass.classList.remove("is-reading"), 320);
  }
}

/* Packs: drag one over the glass, or press it */
for (const item of GOODS) {
  const row = document.createElement("li"), pack = document.createElement("button");
  pack.type = "button";
  pack.className = "pack";
  pack.style.setProperty("--tilt", `${item.tilt}deg`);
  pack.innerHTML = drawPack(item, barsOf(item.code));
  pack.setAttribute("aria-label", `Scan ${item.name}, ${money.format(item.price)}`);
  row.append(pack, Object.assign(document.createElement("span"), { className: "tag", textContent: money.format(item.price), ariaHidden: "true" }));
  $("shelf").append(row);

  let hold = null, isHome = true;
  const label = () => pack.querySelector(".label").getBoundingClientRect();
  const middle = (box) => [box.x + box.width / 2, box.y + box.height / 2];
  const home = () => {
    if (isHome) return;
    isHome = true;
    const from = pack.style.translate;
    pack.style.translate = "";
    pack.animate({ translate: [from, "0px 0px"] }, { duration: calm.matches ? 0 : 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }).finished.then(() => row.classList.remove("is-out"));
  };
  pack.addEventListener("pointerdown", (event) => {
    if (event.button || isBusy) return;
    pack.setPointerCapture(event.pointerId);
    hold = { x: event.clientX, y: event.clientY, far: 0, isRead: false };
  });
  pack.addEventListener("pointermove", async (event) => {
    if (!hold) return;
    const dx = event.clientX - hold.x, dy = event.clientY - hold.y;
    hold.far = Math.max(hold.far, Math.hypot(dx, dy));
    if (hold.far < 5) return;
    isHome = false;
    row.classList.add("is-out");
    pack.style.translate = `${dx}px ${dy}px`;
    if (hold.isRead || video.srcObject) return;
    const [x, y] = middle(label()), box = glass.getBoundingClientRect();
    if (x < box.x || x > box.right || y < box.y || y > box.bottom) return;
    const scale = surface.width / box.width, offX = (x - box.x - box.width / 2) * scale, offY = (y - box.y - box.height / 2) * scale;
    if (Math.abs(offX) > 90 || Math.abs(offY) > 90) return; // Part of the label is still off the glass
    hold.isRead = true;
    present(pack, item, offX, offY);
  });
  pack.addEventListener("pointerup", () => {
    if (!hold) return;
    pack.dataset.dragged = hold.far >= 5 ? "1" : "";
    hold = null;
    home();
  });
  pack.addEventListener("pointercancel", () => {
    hold = null;
    home();
  });
  pack.addEventListener("click", async () => {
    if (pack.dataset.dragged) return void (pack.dataset.dragged = "");
    if (isBusy || !isHome) return;
    if (video.srcObject) closeCamera();
    const [x, y] = middle(label()), box = glass.getBoundingClientRect();
    const to = `${box.x + box.width / 2 - x}px ${box.y + box.height / 2 - y}px`;
    isHome = false;
    row.classList.add("is-out");
    await pack.animate({ translate: ["0px 0px", to] }, { duration: calm.matches ? 0 : 380, easing: "cubic-bezier(0.5, 0, 0.2, 1)" }).finished;
    pack.style.translate = to;
    await present(pack, item);
    setTimeout(home, calm.matches ? 0 : 160);
  });
}

/* A real barcode, through the camera */
let timer = 0, lastSeen = "", seenAt = 0;
function closeCamera() {
  clearTimeout(timer);
  video.srcObject?.getTracks().forEach((track) => track.stop());
  video.srcObject = null;
  video.hidden = true;
  $("hint").hidden = false;
  $("camera").textContent = "Scan with my camera";
}
$("camera").addEventListener("click", async () => {
  if (video.srcObject) {
    closeCamera();
    $("said").textContent = "";
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } } });
    video.srcObject = stream;
    video.hidden = false;
    $("hint").hidden = true;
    await video.play();
  } catch (error) {
    closeCamera();
    $("said").textContent = error?.name === "NotAllowedError" ? "The camera is blocked for this page. The things on the shelf still scan." : "No camera could be started. The things on the shelf still scan.";
    return;
  }
  $("camera").textContent = "Stop the camera";
  $("said").textContent = "Hold a barcode in front of the camera. The picture stays on this device.";
  const every = async () => {
    if (!video.srcObject) return;
    // The middle of the picture, in the shape of the glass
    const { videoWidth: w, videoHeight: h } = video, wide = Math.min(w, h * 1.5) * 0.8;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    if (w) pen.drawImage(video, (w - wide) / 2, (h - wide / 1.5) / 2, wide, wide / 1.5, 0, 0, surface.width, surface.height);
    const number = w && await look();
    if (number && video.srcObject && (number !== lastSeen || performance.now() - seenAt > 2500)) {
      lastSeen = number;
      add(number);
      glass.classList.add("is-reading");
      setTimeout(() => glass.classList.remove("is-reading"), 320);
    }
    if (number) seenAt = performance.now();
    timer = setTimeout(every, 140);
  };
  every();
});
document.addEventListener("visibilitychange", () => document.hidden && video.srcObject && closeCamera());
total();
