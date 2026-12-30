const frame = document.getElementById("frame");
const slider = document.getElementById("size");
const edge = document.getElementById("edge");

function setSize(next) {
  const max = Math.min(720, frame.parentElement.clientWidth);
  const size = Math.round(Math.max(200, Math.min(max, next)));
  slider.max = max;
  slider.value = size;
  frame.style.setProperty("--size", size);
  document.getElementById("size-value").textContent = `${size} px`;
}
slider.addEventListener("input", () => setSize(Number(slider.value)));

let held = null;
edge.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || held) return;
  held = { id: event.pointerId, x: event.clientX, size: frame.offsetWidth };
  edge.setPointerCapture(event.pointerId);
  edge.classList.add("is-held");
});
edge.addEventListener("pointermove", (event) => {
  if (event.pointerId === held?.id) setSize(held.size + event.clientX - held.x);
});
for (const type of ["pointerup", "pointercancel"]) {
  edge.addEventListener(type, (event) => {
    if (event.pointerId !== held?.id) return;
    held = null;
    edge.classList.remove("is-held");
  });
}
addEventListener("resize", () => setSize(Number(slider.value)));

// Bars for the stub. They look like a code, but there is nothing to scan.
let y = 0;
document.getElementById("bars").innerHTML = [3, 1, 2, 4, 1, 1, 3, 2, 1, 4, 2, 1, 3, 1, 2, 2, 4, 1, 1, 3, 2, 1, 4, 1]
  .map((height, i) => {
    const bar = i % 2 ? "" : `<rect y="${y}" width="84" height="${height * 3}"/>`;
    y += height * 3;
    return bar;
  }).join("");

setSize(640);
