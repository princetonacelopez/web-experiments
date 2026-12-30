import { pick } from "../shared/pexels.js";

const $ = (id) => document.getElementById(id);
const canvas = $("card"), context = canvas.getContext("2d", { willReadFrequently: true });
const photos = pick("sunset", "el-nido", "surf", "palms", "taal", "jeepney", "reef", "orchid", "rocks", "market", "dandelion", "daffodil");
const pictures = new Map();
let at = { x: 0.5, y: 0.3 }, photo = photos[0], block = null;

for (const [i, item] of photos.entries()) {
  const label = document.createElement("label");
  const input = Object.assign(document.createElement("input"), { type: "radio", name: "photo", checked: !i, ariaLabel: item.title });
  const image = Object.assign(new Image(), { src: item.src, alt: "", width: 100, height: 100 });
  pictures.set(item, image);
  input.addEventListener("change", () => {
    photo = item;
    draw();
  });
  label.append(input, image);
  $("photos").append(label);
}

/** Break words into lines that fit, keeping the line breaks that were typed. */
function linesOf(text, width) {
  const lines = [];
  for (const part of text.split("\n")) {
    let line = "";
    for (const word of part.split(/\s+/)) {
      const longer = line ? `${line} ${word}` : word;
      if (line && context.measureText(longer).width > width) {
        lines.push(line);
        line = word;
      } else line = longer;
    }
    lines.push(line);
  }
  return lines;
}

async function draw() {
  const image = pictures.get(photo);
  await image.decode().catch(() => {});
  if (image !== pictures.get(photo)) return;
  const [w, h] = document.querySelector("[name=shape]:checked").value.split("x").map(Number);
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const iw = image.naturalWidth * scale, ih = image.naturalHeight * scale;
  context.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih);

  const text = $("words").value.trim();
  canvas.ariaLabel = `Card. ${photo.alt} ${text ? `The words read: ${text}` : "No words."}`;
  block = null;
  if (!text) return;
  // Short lines are set larger
  const size = text.length < 24 ? 128 : text.length < 60 ? 98 : 74, tall = size * 1.12;
  context.font = `600 ${size}px "Plus Jakarta Sans", system-ui, sans-serif`;
  context.letterSpacing = `${-size * 0.035}px`;
  const lines = linesOf(text, w - 200);
  const width = Math.max(...lines.map((line) => context.measureText(line).width)), height = lines.length * tall;
  // Kept inside the card however far it is dragged
  const x = Math.max(width / 2 + 60, Math.min(w - width / 2 - 60, at.x * w)), y = Math.max(height / 2 + 60, Math.min(h - height / 2 - 60, at.y * h));
  block = { x: x - width / 2, y: y - height / 2, width, height };
  const isLight = lightness(block) > 0.55;
  context.fillStyle = isLight ? "#140700" : "#fff";
  // A soft shade of the opposite colour only where the photo is busy
  context.shadowColor = isLight ? "rgb(255 255 255 / 0.55)" : "rgb(0 0 0 / 0.5)";
  context.shadowBlur = size * 0.4;
  context.textBaseline = "middle";
  lines.forEach((line, i) => context.fillText(line, block.x, block.y + tall * (i + 0.5)));
  context.shadowColor = "transparent";
}

/** How light the photo is behind the words, from 0 to 1. */
function lightness({ x, y, width, height }) {
  const { data } = context.getImageData(x, y, Math.max(1, width), Math.max(1, height));
  let sum = 0, count = 0;
  for (let i = 0; i < data.length; i += 4 * 97) {
    sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    count++;
  }
  return sum / count / 255;
}

/* Moving the words */
let grip = null;
const inside = (event) => {
  const box = canvas.getBoundingClientRect();
  return [(event.clientX - box.x) / box.width, (event.clientY - box.y) / box.height];
};
canvas.addEventListener("pointerdown", (event) => {
  if (event.button || !event.isPrimary) return;
  const [x, y] = inside(event);
  // Starts from where the words are, which can differ from where they were asked to go
  if (block) at = { x: (block.x + block.width / 2) / canvas.width, y: (block.y + block.height / 2) / canvas.height };
  grip = [x - at.x, y - at.y];
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove", (event) => {
  if (!grip) return;
  const [x, y] = inside(event);
  at = { x: x - grip[0], y: y - grip[1] };
  draw();
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => grip = null);
canvas.addEventListener("keydown", (event) => {
  const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
  if (!move) return;
  event.preventDefault();
  at = { x: Math.max(0, Math.min(1, at.x + move[0] * 0.03)), y: Math.max(0, Math.min(1, at.y + move[1] * 0.03)) };
  draw();
});
$("words").addEventListener("input", draw);
for (const input of document.querySelectorAll("[name=shape]")) input.addEventListener("change", draw);

/* Out of the page */
const png = () => new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("no picture")), "image/png"));
const say = (words) => $("said").textContent = words;
const empty = new File([new Blob([""])], "card.png", { type: "image/png" });

// Some browsers share links but not files, so ask about a file first
if (!navigator.canShare?.({ files: [empty] })) {
  $("share").hidden = true;
  $("copy").classList.add("button--main");
}
$("share").addEventListener("click", async () => {
  try {
    await navigator.share({ files: [new File([await png()], "card.png", { type: "image/png" })] });
    say("");
  } catch (error) {
    // Closing the share panel is a choice, not a fault
    if (error.name !== "AbortError") say("Your device wouldn’t take the picture. Try Save picture.");
  }
});
if (!globalThis.ClipboardItem || !navigator.clipboard?.write) {
  $("copy").hidden = true;
  if ($("share").hidden) $("save").classList.add("button--main");
}
$("copy").addEventListener("click", async () => {
  try {
    // Handing over the promise keeps the click valid while the picture is made
    await navigator.clipboard.write([new ClipboardItem({ "image/png": png() })]);
    say("Picture copied. Paste it into a chat.");
  } catch {
    say("The clipboard is blocked here. Try Save picture.");
  }
});
$("save").addEventListener("click", async () => {
  const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(await png()), download: "card.png" });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  say("Saved as card.png");
});

await document.fonts.load('600 40px "Plus Jakarta Sans"').catch(() => {});
draw();
