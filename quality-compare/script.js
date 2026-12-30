import { pick } from "../shared/pexels.js";

const $ = (id) => document.getElementById(id);
const pair = $("pair");
const photos = pick("surf", "sunset", "orchid", "el-nido", "rocks");
const canvas = document.createElement("canvas");
const pen = canvas.getContext("2d");
const weight = (bytes) => bytes < 999_500 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1e6).toFixed(1)} MB`;
let index = 0;
let original = 0;
let round = 0;

async function load() {
  const item = photos[index % photos.length];
  const bitmap = await createImageBitmap(await (await fetch(item.src)).blob());
  // Both sides get the same crop, so tall photos can be compared too
  const height = Math.min(bitmap.height, Math.round((bitmap.width * 9) / 16));
  canvas.width = bitmap.width;
  canvas.height = height;
  pen.drawImage(bitmap, 0, Math.round((bitmap.height - height) * 0.62), bitmap.width, height, 0, 0, bitmap.width, height);
  const best = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  original = best.size;
  put($("before"), best);
  $("before").alt = item.alt;
  $("before-size").textContent = weight(original);
  await squeeze();
}
function put(image, blob) {
  URL.revokeObjectURL(image.src);
  image.src = URL.createObjectURL(blob);
}
/** Saves the photo again at the chosen quality and shows the real result. */
async function squeeze() {
  const own = ++round;
  const quality = Number($("quality").value);
  const type = document.querySelector("[name=format]:checked").value;
  $("quality-now").textContent = quality;
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, quality / 100));
  // A slower, older result must not replace a newer one
  if (own !== round || !blob) return;
  put($("after"), blob);
  $("after").alt = `The same photo at quality ${quality}`;
  $("after-size").textContent = weight(blob.size);
  // Browsers that can't write a format quietly return PNG instead
  $("saved").textContent = blob.type === type
    ? `${weight(original - blob.size)} smaller than the PNG, ${(original / blob.size).toFixed(original / blob.size < 10 ? 1 : 0)} times less to download`
    : "This browser can’t save WebP. Try JPEG.";
}

let waiting = 0;
$("quality").addEventListener("input", () => {
  $("quality-now").textContent = $("quality").value;
  clearTimeout(waiting);
  waiting = setTimeout(squeeze, 40);
});
for (const input of document.querySelectorAll("[name=format]")) input.addEventListener("change", squeeze);
for (const input of document.querySelectorAll("[name=view]")) input.addEventListener("change", () => (pair.dataset.view = input.value));
$("split").addEventListener("input", () => {
  pair.style.setProperty("--split", `${$("split").value}%`);
  $("split").setAttribute("aria-valuetext", `${Math.round($("split").value)}% before`);
});
function near() {
  pair.style.setProperty("--near", $("near").value);
  $("near-now").textContent = `${Number($("near").value).toFixed(1)}x`;
}
$("near").addEventListener("input", near);
// The pointer chooses which part is magnified, the same part on both sides
pair.addEventListener("pointermove", (event) => {
  const side = event.target.closest(".side") ?? pair;
  const rect = side.getBoundingClientRect();
  if (event.buttons && pair.dataset.view === "slider") return;
  pair.style.setProperty("--at", `${((event.clientX - rect.x) / rect.width) * 100}% ${((event.clientY - rect.y) / rect.height) * 100}%`);
});
$("swap").addEventListener("click", () => {
  index += 1;
  load();
});
near();
load();
