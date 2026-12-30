import { photos } from "../shared/photos.js";

const $ = (id) => document.getElementById(id);
const canvas = $("canvas");
const pen = canvas.getContext("2d", { willReadFrequently: true });
const loupe = $("loupe");
const lens = $("lens").getContext("2d");
const CELLS = 11;
const pictures = ["carina", "io", "bahamas", "erg-chech", "crab"].map((id) => photos.find((photo) => photo.id === id));
let index = 0;
let title = "";
const kept = [];
const spot = { x: 0, y: 0 };

const toHex = (rgb) => `#${rgb.map((n) => n.toString(16).padStart(2, "0")).join("")}`;
function toOklch(rgb) {
  const [r, g, b] = rgb.map((n) => (n / 255 <= 0.04045 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4));
  const x = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const y = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const z = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const l = 0.2104542553 * x + 0.793617785 * y - 0.0040720468 * z;
  const a = 1.9779984951 * x - 2.428592205 * y + 0.4505937099 * z;
  const c = 0.0259040371 * x + 0.7827717662 * y - 0.808675766 * z;
  const chroma = Math.hypot(a, c);
  return `oklch(${l.toFixed(3)} ${chroma.toFixed(3)} ${chroma < 0.002 ? 0 : ((Math.atan2(c, a) * 180 / Math.PI + 360) % 360).toFixed(1)})`;
}
const isLight = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b > 140;
const read = (x, y) => [...pen.getImageData(x, y, 1, 1).data].slice(0, 3);

function show(rgb) {
  const hex = toHex(rgb);
  $("sample").style.setProperty("--color", hex);
  $("sample").style.setProperty("--on", isLight(rgb) ? "#000000" : "#ffffff");
  $("sample").textContent = hex;
  for (const [id, code] of [["hex", hex], ["rgb", `rgb(${rgb.join(" ")})`], ["oklch", toOklch(rgb)]]) {
    $(id).querySelector("span:last-child").textContent = code;
  }
}
function keep(rgb) {
  const hex = toHex(rgb);
  show(rgb);
  if (!kept.some((color) => toHex(color) === hex)) {
    kept.unshift(rgb);
    kept.length = Math.min(kept.length, 12);
  }
  $("kept").replaceChildren(...kept.map((color) => {
    const button = document.createElement("button");
    button.type = "button";
    button.style.setProperty("--color", toHex(color));
    button.setAttribute("aria-label", `Show ${toHex(color)}`);
    button.addEventListener("click", () => show(color));
    return button;
  }));
  $("none").hidden = kept.length > 0;
  $("message").textContent = `Kept ${hex}`;
}

/** Move the magnifier to a pixel of the picture. */
function look(x, y, lift = 0) {
  spot.x = Math.max(0, Math.min(canvas.width - 1, Math.floor(x)));
  spot.y = Math.max(0, Math.min(canvas.height - 1, Math.floor(y)));
  const rgb = read(spot.x, spot.y);
  const scale = canvas.clientWidth / canvas.width;
  loupe.hidden = false;
  loupe.style.setProperty("--color", toHex(rgb));
  // Above the finger on a touch screen, so it isn't covered
  loupe.style.transform = `translate(${(spot.x + 0.5) * scale}px, ${(spot.y + 0.5) * scale - lift}px)`;
  lens.imageSmoothingEnabled = false;
  lens.fillStyle = "#808080";
  lens.fillRect(0, 0, CELLS, CELLS);
  const half = (CELLS - 1) / 2;
  lens.drawImage(canvas, spot.x - half, spot.y - half, CELLS, CELLS, 0, 0, CELLS, CELLS);
  show(rgb);
}
const follow = (event) => {
  const box = canvas.getBoundingClientRect();
  look((event.clientX - box.left) / box.width * canvas.width, (event.clientY - box.top) / box.height * canvas.height, event.pointerType === "touch" ? 84 : 0);
};
canvas.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "touch" || canvas.hasPointerCapture(event.pointerId)) follow(event);
});
canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  follow(event);
});
canvas.addEventListener("pointerup", (event) => {
  if (event.button !== 0) return;
  follow(event);
  keep(read(spot.x, spot.y));
  if (event.pointerType === "touch") loupe.hidden = true;
});
for (const type of ["pointerleave", "pointercancel", "blur"]) canvas.addEventListener(type, () => (loupe.hidden = true));
canvas.addEventListener("focus", () => canvas.matches(":focus-visible") && look(spot.x, spot.y));
canvas.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  // One pixel with Shift, a larger step without
  const step = event.shiftKey ? 1 : 12;
  const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
  if (by) look(spot.x + by[0], spot.y + by[1]);
  else if (event.key === "Enter" || event.key === " ") keep(read(spot.x, spot.y));
  else return;
  event.preventDefault();
});

async function open(source, name) {
  try {
    const image = await createImageBitmap(source);
    const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    pen.drawImage(image, 0, 0, canvas.width, canvas.height);
    title = name;
    spot.x = Math.floor(canvas.width * 0.5);
    spot.y = Math.floor(canvas.height * 0.5);
    canvas.setAttribute("aria-label", `${title}. Arrow keys move the magnifier, Enter keeps the colour.`);
    loupe.hidden = true;
    show(read(spot.x, spot.y));
  } catch {
    $("message").textContent = `${name} isn’t a picture the browser can read. Try a JPEG or PNG.`;
  }
}
async function openPhoto() {
  const next = pictures[index % pictures.length];
  await open(await (await fetch(next.src)).blob(), next.title);
}
$("next").addEventListener("click", () => {
  index += 1;
  openPhoto();
});
$("choose").addEventListener("click", () => $("file").click());
$("file").addEventListener("change", () => {
  const [file] = $("file").files;
  if (file) open(file, file.name);
  $("file").value = "";
});
addEventListener("paste", (event) => {
  const file = [...event.clipboardData.files].find(({ type }) => type.startsWith("image/"));
  if (file) open(file, "Pasted picture");
});

/* The browser's own picker reaches outside the page, over the whole screen */
if ("EyeDropper" in globalThis) {
  $("screen").addEventListener("click", async () => {
    try {
      const { sRGBHex } = await new EyeDropper().open();
      keep([1, 3, 5].map((i) => Number.parseInt(sRGBHex.slice(i, i + 2), 16)));
    } catch {
      // Closed with Escape
    }
  });
} else {
  $("screen").disabled = true;
  $("message").textContent = "This browser can only pick from the picture. Chrome and Edge on a computer can pick from the whole screen.";
}
for (const id of ["hex", "rgb", "oklch"]) {
  $(id).addEventListener("click", async () => {
    const code = $(id).querySelector("span:last-child").textContent;
    try {
      await navigator.clipboard.writeText(code);
      $("message").textContent = `Copied ${code}`;
    } catch {
      $("message").textContent = `The browser blocked copying. Here it is: ${code}`;
    }
  });
}
openPhoto();
