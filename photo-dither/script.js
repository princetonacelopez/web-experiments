const $ = (id) => document.getElementById(id);
const canvas = $("canvas");
const pen = canvas.getContext("2d");
const small = new OffscreenCanvas(1, 1);
const brush = small.getContext("2d", { willReadFrequently: true });
const PALETTES = {
  ink: { name: "Ink", colors: ["#171310", "#f4f1ea"] },
  print: { name: "Two-colour print", colors: ["#1f3f7a", "#e2543a", "#f7efe0"] },
  handheld: { name: "Handheld", colors: ["#1f3a2b", "#3f6b45", "#8aa84f", "#cbd98a"] },
  sixteen: { name: "Old computer", colors: ["#000000", "#ffffff", "#8c3b34", "#6cb8bf", "#8a46a0", "#5ca04d", "#3a3a9c", "#cdd07a", "#8a5a29", "#574200", "#c07068", "#505050", "#787878", "#a4e08e", "#7a78d6", "#a0a0a0"] },
};
const rgb = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

/* Where the rounding error goes: x, y and share */
const KERNELS = {
  floyd: [[1, 0, 7 / 16], [-1, 1, 3 / 16], [0, 1, 5 / 16], [1, 1, 1 / 16]],
  // Atkinson only passes on three quarters, which keeps whites clean
  atkinson: [[1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2]].map(([x, y]) => [x, y, 1 / 8]),
};
const BAYER = (() => {
  let grid = [[0]];
  while (grid.length < 8) {
    const n = grid.length;
    grid = Array.from({ length: n * 2 }, (_, y) =>
      Array.from({ length: n * 2 }, (_, x) => grid[y % n][x % n] * 4 + [[0, 2], [3, 1]][y < n ? 0 : 1][x < n ? 0 : 1]));
  }
  return grid.map((row) => row.map((value) => (value + 0.5) / 64 - 0.5));
})();

let picture = null;
let fileName = "etna";

function draw() {
  if (!picture) return;
  const size = Number($("size").value);
  const contrast = Number($("contrast").value) / 100;
  const method = document.querySelector("[name=method]:checked").value;
  const palette = PALETTES[document.querySelector("[name=palette]:checked").value].colors.map(rgb);
  // Work on a small copy, one pixel for each dot
  const longest = Math.min(1200, Math.max(picture.width, picture.height));
  const scale = longest / Math.max(picture.width, picture.height) / size;
  const w = Math.max(1, Math.round(picture.width * scale));
  const h = Math.max(1, Math.round(picture.height * scale));
  small.width = w;
  small.height = h;
  brush.imageSmoothingQuality = "high";
  brush.drawImage(picture, 0, 0, w, h);
  const image = brush.getImageData(0, 0, w, h);
  const { data } = image;
  const work = new Float32Array(w * h * 3);
  const isTwoTone = palette.length === 2;
  for (let i = 0; i < w * h; i += 1) {
    let [r, g, b] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
    if (isTwoTone) r = g = b = 0.299 * r + 0.587 * g + 0.114 * b;
    [r, g, b].forEach((value, c) => (work[i * 3 + c] = (value - 128) * contrast + 128));
  }
  const spread = isTwoTone ? 255 : 255 / Math.cbrt(palette.length) * 0.6;
  const kernel = KERNELS[method];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 3;
      const nudge = kernel ? 0 : BAYER[y % 8][x % 8] * spread;
      const r = work[i] + nudge;
      const g = work[i + 1] + nudge;
      const b = work[i + 2] + nudge;
      let best = palette[0];
      let least = Infinity;
      for (const color of palette) {
        const far = 2 * (r - color[0]) ** 2 + 4 * (g - color[1]) ** 2 + 3 * (b - color[2]) ** 2;
        if (far < least) {
          least = far;
          best = color;
        }
      }
      for (const [dx, dy, share] of kernel ?? []) {
        if (x + dx < 0 || x + dx >= w || y + dy >= h) continue;
        const j = i + (dy * w + dx) * 3;
        for (let c = 0; c < 3; c += 1) work[j + c] += (work[i + c] - best[c]) * share;
      }
      const k = i / 3 * 4;
      data[k] = best[0];
      data[k + 1] = best[1];
      data[k + 2] = best[2];
      data[k + 3] = 255;
    }
  }
  brush.putImageData(image, 0, 0);
  // Then enlarge it without smoothing, so every dot has hard edges
  const times = Math.max(1, Math.round(size));
  canvas.width = w * times;
  canvas.height = h * times;
  pen.imageSmoothingEnabled = false;
  pen.drawImage(small, 0, 0, canvas.width, canvas.height);
  $("size-value").textContent = `${size} px`;
  $("contrast-value").textContent = `${$("contrast").value}%`;
}

let frame = 0;
const request = () => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(draw);
};

async function open(file) {
  $("problem").hidden = true;
  try {
    const next = await createImageBitmap(file);
    picture?.close?.();
    picture = next;
    fileName = file.name?.replace(/\.[^.]+$/, "") || "photo";
    canvas.setAttribute("aria-label", `Your picture ${fileName}, in dots`);
    request();
  } catch {
    $("problem").textContent = "This file isn’t a picture the browser can read. Try a JPEG or PNG.";
    $("problem").hidden = false;
  }
}

$("palettes").insertAdjacentHTML("beforeend", Object.entries(PALETTES).map(([id, { name, colors }], i) =>
  `<label class="choice"><input type="radio" name="palette" value="${id}"${i ? "" : " checked"}>${name}<span class="colors" aria-hidden="true">${colors.slice(0, 5).map((color) => `<i style="background: ${color}"></i>`).join("")}</span></label>`
).join(""));
$("panel").addEventListener("input", (event) => {
  if (event.target.type !== "file") request();
});
$("choose").addEventListener("click", () => $("file").click());
$("file").addEventListener("change", () => {
  if ($("file").files[0]) open($("file").files[0]);
  $("file").value = "";
});
const frameEl = $("frame");
addEventListener("dragover", (event) => {
  event.preventDefault();
  frameEl.classList.add("is-over");
});
addEventListener("dragleave", (event) => {
  if (!event.relatedTarget) frameEl.classList.remove("is-over");
});
addEventListener("drop", (event) => {
  event.preventDefault();
  frameEl.classList.remove("is-over");
  if (event.dataTransfer.files[0]) open(event.dataTransfer.files[0]);
});
addEventListener("paste", (event) => {
  const file = [...event.clipboardData.files].find(({ type }) => type.startsWith("image/"));
  if (file) open(file);
});
$("save").addEventListener("click", () => {
  canvas.toBlob((blob) => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${fileName}-dots.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
});

const response = await fetch(new URL("../card-to-detail/images/io.webp", import.meta.url));
picture = await createImageBitmap(await response.blob());
fileName = "io";
draw();
