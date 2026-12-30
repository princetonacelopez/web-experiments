const $ = (id) => document.getElementById(id);
const sheet = $("sheet");
const page = $("page");
const lens = $("lens");
const glass = $("glass");
const zoomInput = $("zoom");

/* A made-up tide table: two waves added together, sampled every two hours */
const HOURS = Array.from({ length: 12 }, (_, i) => i * 2);
const heightAt = (hour) =>
  1.2 + 0.78 * Math.cos((hour * Math.PI * 2) / 12.42) +
  0.24 * Math.cos((hour * Math.PI * 2) / 25.8 + 1);
const day = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
page.innerHTML = `
  <h2>Port Amihan tides, January 2027</h2>
  <p>Height in metres above chart datum. Highest reading of each day in blue.</p>
  <table>
    <thead><tr><th scope="col">Day</th>${
  HOURS.map((h) =>
    `<th scope="col"${h % 4 ? ' class="wide"' : ""}>${
      String(h).padStart(2, "0")
    }:00</th>`
  ).join("")
}</tr></thead>
    <tbody>${
  Array.from({ length: 28 }, (_, d) => {
    const heights = HOURS.map((h) => heightAt(d * 24 + h));
    const top = Math.max(...heights);
    return `<tr><th scope="row">${
      day.format(new Date(Date.UTC(2027, 0, d + 1)))
    }</th>${
      heights.map((h, i) =>
        `<td class="${h === top ? "is-high" : ""}${
          HOURS[i] % 4 ? " wide" : ""
        }">${h.toFixed(2)}</td>`
      ).join("")
    }</tr>`;
  }).join("")
}</tbody>
  </table>`;

const copy = page.cloneNode(true);
copy.removeAttribute("id");
glass.append(copy);

/* The map: red bends sideways, green bends up and down, mid grey is still */
const MARGIN = 30; // The glass is this much larger than the lens on each side
function drawMap(lensSize) {
  const SIZE = lensSize + MARGIN * 2;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d");
  const pixels = context.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const dx = (x + 0.5 - SIZE / 2) / (lensSize / 2);
      const dy = (y + 0.5 - SIZE / 2) / (lensSize / 2);
      const r = Math.hypot(dx, dy);
      // Flat in the middle. Towards the rim it reads from further out, so the
      // page is squeezed together there, as at the edge of a real lens.
      const bend = r < 0.55 ? 0 : (Math.min(1, (r - 0.55) / 0.45) ** 2) / r;
      const at = (y * SIZE + x) * 4;
      pixels.data[at] = 127.5 + dx * bend * 127;
      pixels.data[at + 1] = 127.5 + dy * bend * 127;
      pixels.data[at + 2] = 128;
      pixels.data[at + 3] = 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  const map = $("map");
  map.setAttribute("href", canvas.toDataURL());
  map.setAttribute("width", SIZE);
  map.setAttribute("height", SIZE);
}

let zoom = Number(zoomInput.value);
let x = 0; // Centre of the lens, in the sheet
let y = 0;

function render() {
  const half = lens.offsetWidth / 2;
  x = Math.max(0, Math.min(sheet.clientWidth, x));
  y = Math.max(0, Math.min(sheet.clientHeight, y));
  lens.style.transform = `translate(${x - half}px, ${y - half}px)`;
  copy.style.width = `${page.offsetWidth}px`;
  copy.style.transform = `translate(${half + MARGIN - x * zoom}px, ${
    half + MARGIN - y * zoom
  }px) scale(${zoom})`;
}

function setZoom(next) {
  zoom = Math.max(1.5, Math.min(4, next));
  zoomInput.value = zoom;
  $("zoom-value").textContent = `${zoom.toFixed(1)}×`;
  render();
}

function moveTo(event, offset = { x: 0, y: 0 }) {
  const box = sheet.getBoundingClientRect();
  x = event.clientX - box.left - offset.x;
  y = event.clientY - box.top - offset.y;
  render();
}

sheet.addEventListener("pointermove", (event) => {
  if (event.pointerType === "mouse") moveTo(event);
});

// Touch drags the lens itself, so the rest of the sheet still scrolls the page
let held = null;
lens.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "mouse" || held) return;
  const box = sheet.getBoundingClientRect();
  held = {
    id: event.pointerId,
    x: event.clientX - box.left - x,
    y: event.clientY - box.top - y,
  };
  lens.setPointerCapture(event.pointerId);
});
lens.addEventListener("pointermove", (event) => {
  if (event.pointerId === held?.id) moveTo(event, held);
});
for (const type of ["pointerup", "pointercancel"]) {
  lens.addEventListener(type, (event) => {
    if (event.pointerId === held?.id) held = null;
  });
}

sheet.addEventListener("wheel", (event) => {
  // At either limit, let the page scroll
  const next = zoom - Math.sign(event.deltaY) * 0.15;
  if (next < 1.45 || next > 4.05) return;
  event.preventDefault();
  setZoom(next);
}, { passive: false });

lens.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const step = event.shiftKey ? 48 : 12;
  const move = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  }[event.key];
  if (move) {
    x += move[0];
    y += move[1];
    render();
  } else if (event.key === "+" || event.key === "=") setZoom(zoom + 0.2);
  else if (event.key === "-") setZoom(zoom - 0.2);
  else return;
  event.preventDefault();
});

zoomInput.addEventListener("input", () => setZoom(Number(zoomInput.value)));

let placed = false;
let mapped = 0;
new ResizeObserver(() => {
  if (mapped !== lens.offsetWidth) {
    mapped = lens.offsetWidth;
    drawMap(mapped);
  }
  if (!placed) {
    x = sheet.clientWidth * 0.55;
    y = Math.min(sheet.clientHeight * 0.45, 260);
    placed = true;
  }
  render();
}).observe(sheet);
setZoom(zoom);
