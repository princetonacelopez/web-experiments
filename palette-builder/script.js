const $ = (id) => document.getElementById(id);
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const LIGHT = [0.975, 0.945, 0.89, 0.82, 0.74, 0.655, 0.57, 0.485, 0.4, 0.32, 0.235];
// Very light and very dark colours can hold less colour, so it tapers off
const TAPER = [0.16, 0.3, 0.52, 0.76, 0.95, 1, 1, 0.92, 0.78, 0.62, 0.46];

/* OKLCH to linear sRGB and back. The numbers are from Björn Ottosson's OKLab. */
function toLinear(l, c, h) {
  const a = c * Math.cos(h * Math.PI / 180);
  const b = c * Math.sin(h * Math.PI / 180);
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z,
    -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
    -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z,
  ];
}
function fromHex(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const value = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const x = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const y = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const z = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * x - 2.428592205 * y + 0.4505937099 * z;
  const c = 0.0259040371 * x + 0.7827717662 * y - 0.808675766 * z;
  return { chroma: Math.hypot(a, c), hue: (Math.atan2(c, a) * 180 / Math.PI + 360) % 360 };
}
const fits = (rgb) => rgb.every((n) => n > -0.0005 && n < 1.0005);
/** The most colourful version of this step that a normal screen can show. */
function solve(l, c, h) {
  if (fits(toLinear(l, c, h))) return c;
  let low = 0;
  let high = c;
  for (let i = 0; i < 18; i += 1) {
    const middle = (low + high) / 2;
    if (fits(toLinear(l, middle, h))) low = middle;
    else high = middle;
  }
  return low;
}
const toHex = (rgb) =>
  `#${rgb.map((n) => {
    const value = Math.max(0, Math.min(1, n));
    const s = value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
    return Math.round(s * 255).toString(16).padStart(2, "0");
  }).join("")}`;
const brightness = (rgb) => rgb.reduce((sum, n, i) => sum + Math.max(0, Math.min(1, n)) * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

let steps = [];
const buttons = STEPS.map((name) => {
  const button = document.createElement("button");
  button.type = "button";
  button.innerHTML = `<span>${name}</span><span></span><span></span>`;
  button.addEventListener("click", () => copy(steps.find((step) => step.name === name).hex));
  $("steps").append(button);
  return button;
});
const slug = () => $("name").value.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "color";

function update() {
  const hue = Number($("hue").value);
  const chroma = Number($("chroma").value) / 1000;
  const shift = Number($("shift").value);
  steps = STEPS.map((name, i) => {
    // Shadows can lean to another hue, the way they do in paintings
    const h = (hue + shift * (i / (STEPS.length - 1) - 0.5) * 2 + 360) % 360;
    const l = LIGHT[i];
    const c = solve(l, chroma * TAPER[i], h);
    const rgb = toLinear(l, c, h);
    const own = brightness(rgb);
    const onWhite = contrast(own, 1);
    const onBlack = contrast(own, 0);
    return { name, l, c, h, hex: toHex(rgb), on: onWhite >= 4.5 ? "#ffffff" : "#000000", ratio: onWhite >= 4.5 ? onWhite : onBlack };
  });
  steps.forEach(({ name, hex, on, ratio }, i) => {
    const button = buttons[i];
    button.style.setProperty("--step", hex);
    button.style.setProperty("--on", on);
    button.children[1].textContent = hex;
    button.children[2].textContent = `${ratio.toFixed(1)} : 1`;
    button.setAttribute("aria-label", `${name}, ${hex}. Contrast ${ratio.toFixed(1)} to 1 with ${on === "#ffffff" ? "white" : "black"} text. Copy.`);
  });
  const main = steps.find(({ name, on }) => name >= 500 && on === "#ffffff") ?? steps[6];
  const sample = $("try").style;
  sample.setProperty("--soft", steps[1].hex);
  sample.setProperty("--deep", steps[9].hex);
  sample.setProperty("--main", main.hex);
  sample.setProperty("--on-main", main.on);
  $("hue-value").textContent = `${Math.round(hue)}°`;
  $("chroma-value").textContent = chroma.toFixed(3);
  $("shift-value").textContent = `${shift > 0 ? "+" : ""}${shift}°`;
  $("start").value = steps[6].hex;
}
async function copy(text, name = text) {
  try {
    await navigator.clipboard.writeText(text);
    $("message").textContent = `Copied ${name}`;
  } catch {
    $("message").textContent = `The browser blocked copying. Here it is: ${text}`;
  }
}
for (const id of ["hue", "chroma", "shift"]) $(id).addEventListener("input", update);
$("start").addEventListener("input", () => {
  const { chroma, hue } = fromHex($("start").value);
  const picked = $("start").value;
  $("hue").value = hue;
  $("shift").value = 0;
  $("chroma").value = Math.round(chroma * 1000);
  update();
  $("start").value = picked;
});
$("copy").addEventListener("click", () => {
  const name = slug();
  copy(`:root {\n${steps.map(({ name: step, l, c, h }) => `  --${name}-${step}: oklch(${l} ${c.toFixed(4)} ${h.toFixed(1)});`).join("\n")}\n}`, "11 CSS variables");
});
update();
