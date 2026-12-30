import { photos } from "../shared/photos.js";

const $ = (id) => document.getElementById(id);
const screen = $("screen");
const text = $("text");
const video = document.createElement("video");
Object.assign(video, { muted: true, playsInline: true });
const small = new OffscreenCanvas(1, 1);
const pen = small.getContext("2d", { willReadFrequently: true });
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const pictures = ["ganymede", "io", "crab", "etna"].map((id) => photos.find((photo) => photo.id === id));
let index = 0;
let picture = null;
let stream = null;
let isDark = false;

const ruler = new OffscreenCanvas(100, 120).getContext("2d", { willReadFrequently: true });
ruler.font = `100px ${getComputedStyle(text).fontFamily}`;
const LETTER = ruler.measureText("0".repeat(100)).width / 10_000 || 0.6;
screen.style.setProperty("--letter", LETTER);

/* From empty to full. Every font draws its letters differently, so measure how
   much ink each one has, and pick letters at even distances. */
const SHADES = 24;
const LETTERS = (() => {
  const inked = [..." .,:;!i1ltfjrcvxzsnuoaekhdbpqwmCLJYTFVPUXZOQKDGHNARB0368&%$#@MW8"].map((letter) => {
    ruler.clearRect(0, 0, 100, 120);
    ruler.fillText(letter, 0, 95);
    const { data } = ruler.getImageData(0, 0, 100, 120);
    let ink = 0;
    for (let i = 3; i < data.length; i += 4) ink += data[i];
    return { letter, ink };
  });
  const most = Math.max(...inked.map(({ ink }) => ink));
  return Array.from({ length: SHADES }, (_, i) =>
    inked.toSorted((a, b) => Math.abs(a.ink / most - i / (SHADES - 1)) - Math.abs(b.ink / most - i / (SHADES - 1)))[0].letter
  ).join("");
})();

const checkTheme = () => {
  const { theme } = document.documentElement.dataset;
  isDark = theme ? theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  if (!stream) draw();
};

function draw() {
  const source = stream ? video : picture;
  if (!source) return;
  const width = source.videoWidth || source.naturalWidth;
  const height = source.videoHeight || source.naturalHeight;
  if (!width) return;
  const columns = Number($("columns").value);
  // Letters are taller than wide, so there are fewer rows than columns
  const rows = Math.round(columns * LETTER * 0.72);
  screen.style.setProperty("--columns", columns);
  small.width = columns;
  small.height = rows;
  const ratio = columns * LETTER / rows;
  const cw = Math.min(width, height * ratio);
  const ch = cw / ratio;
  if (stream) {
    pen.translate(columns, 0); // As in a mirror
    pen.scale(-1, 1);
  }
  pen.imageSmoothingQuality = "high";
  pen.drawImage(source, (width - cw) / 2, (height - ch) / 2, cw, ch, 0, 0, columns, rows);
  const { data } = pen.getImageData(0, 0, columns, rows);
  const light = new Float32Array(columns * rows);
  let low = 255;
  let high = 0;
  for (let i = 0; i < light.length; i += 1) {
    const value = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    light[i] = value;
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  // Stretch to the full range, so dim rooms still give a picture
  const range = Math.max(24, high - low);
  let out = "";
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const value = (light[y * columns + x] - low) / range;
      const cover = isDark ? value : 1 - value;
      out += LETTERS[Math.max(0, Math.min(LETTERS.length - 1, Math.floor(cover * LETTERS.length)))];
    }
    out += "\n";
  }
  text.textContent = out;
}

let frame = 0;
let last = 0;
function loop(now) {
  if (!stream) return;
  // 24 pictures a second look smooth, and 4 are enough for reduced motion
  if (now - last > (reduced.matches ? 250 : 41)) {
    last = now;
    draw();
  }
  frame = requestAnimationFrame(loop);
}

async function startCamera() {
  $("message").textContent = "";
  $("camera").disabled = true;
  try {
    if (!navigator.mediaDevices) throw new DOMException("", "NotFoundError");
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 } } });
    stream.getVideoTracks()[0].addEventListener("ended", stopCamera);
    video.srcObject = stream;
    await video.play();
    $("camera").textContent = "Stop camera";
    text.setAttribute("aria-label", "Your camera, drawn with letters");
    frame = requestAnimationFrame(loop);
  } catch (error) {
    stopCamera();
    $("message").textContent = error.name === "NotAllowedError"
      ? "The camera is blocked. Allow it in the browser’s site settings, or keep using the photos."
      : "No camera found. You can keep using the photos.";
  }
  $("camera").disabled = false;
}
function stopCamera() {
  cancelAnimationFrame(frame);
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  video.srcObject = null;
  $("camera").textContent = "Use camera";
  showPicture();
}
function showPicture() {
  const next = pictures[index % pictures.length];
  const image = new Image();
  image.onload = () => {
    picture = image;
    if (stream) return;
    text.setAttribute("aria-label", `${next.title}, drawn with letters`);
    draw();
  };
  image.src = next.src;
}

$("camera").addEventListener("click", () => (stream ? stopCamera() : startCamera()));
$("photo").addEventListener("click", () => {
  index += 1;
  if (stream) stopCamera();
  else showPicture();
});
$("columns").addEventListener("input", draw);
$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(text.textContent);
    $("message").textContent = "Copied. Paste it somewhere with a fixed-width font.";
  } catch {
    getSelection().selectAllChildren(text);
    $("message").textContent = "The browser blocked copying. The letters are selected, so you can copy them yourself.";
  }
});
document.addEventListener("visibilitychange", () => {
  // Never leave the camera on behind another tab
  if (document.hidden && stream) stopCamera();
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", checkTheme);
new MutationObserver(checkTheme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
if (innerWidth < 640) $("columns").value = 70;
checkTheme();
showPicture();
