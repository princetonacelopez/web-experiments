// Fictional walks. `heights` are metres above sea level at even distances.
const walks = [
  { id: "ridge", name: "Ridge path", km: 12.4, hours: "4 h 30 min", heights: [210, 260, 390, 520, 610, 580, 640, 720, 690, 540, 380, 250, 210] },
  { id: "lake", name: "Round the lake", km: 7.2, hours: "1 h 50 min", heights: [120, 124, 131, 128, 122, 126, 138, 134, 127, 122, 120] },
  { id: "falls", name: "Three waterfalls", km: 9.6, hours: "3 h 15 min", heights: [180, 230, 310, 300, 390, 380, 470, 460, 330, 240, 180] },
  { id: "summit", name: "Straight to the top", km: 5.8, hours: "3 h", heights: [340, 420, 530, 660, 800, 940, 1060, 1140] },
  { id: "coast", name: "Coast steps", km: 10.5, hours: "3 h 40 min", heights: [12, 80, 20, 95, 18, 110, 30, 84, 14, 102, 22, 60, 10] },
  { id: "forest", name: "Old forest loop", km: 6.4, hours: "2 h", heights: [260, 280, 320, 350, 340, 370, 360, 320, 290, 260] },
];
const CEILING = 1200;

const climbOf = ({ heights }) =>
  heights.reduce((sum, h, i) => sum + Math.max(0, h - (heights[i - 1] ?? h)), 0);

/** Smooth line through the heights, and the area under it, in a given box. */
function shape({ heights }, width, height, ceiling = CEILING) {
  const points = heights.map((h, i) => [
    (i / (heights.length - 1)) * width,
    height - (h / ceiling) * height,
  ]);
  let d = `M${points[0]}`;
  for (let i = 1; i < points.length; i += 1) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const mid = (x0 + x1) / 2;
    d += `C${mid},${y0} ${mid},${y1} ${x1},${y1}`;
  }
  return { line: d, area: `${d}L${width},${height}L0,${height}Z` };
}

const select = document.getElementById("walk");
select.innerHTML = `<button><selectedcontent></selectedcontent></button>${
  walks.map((walk) => `
    <option value="${walk.id}">
      <svg class="profile" viewBox="0 0 96 32" aria-hidden="true"><path d="${
    shape(walk, 96, 32).area
  }"/></svg>
      <span class="about"><span class="name">${walk.name}<span class="sr-only">. </span></span><span class="meta">${walk.km} km, ${climbOf(walk)} m climb</span></span>
    </option>`).join("")
}`;

const chart = document.getElementById("chart");
chart.innerHTML = [0, 400, 800, 1200].map((h) => {
  const y = 220 - (h / CEILING) * 210;
  return `<line x1="0" x2="640" y1="${y}" y2="${y}"/><text x="640" y="${y - 5}" text-anchor="end">${h.toLocaleString("en")} m</text>`;
}).join("") + `<g transform="translate(0 10)"><path class="area"/><path class="line"/></g>`;
const area = chart.querySelector(".area");
const line = chart.querySelector(".line");
let frame = 0;
let shown = null;

function draw(walk) {
  cancelAnimationFrame(frame);
  // Compare walks of different lengths at the same number of points
  const COUNT = 25;
  const heights = Array.from({ length: COUNT }, (_, i) => {
    const at = (i / (COUNT - 1)) * (walk.heights.length - 1);
    const low = Math.floor(at);
    const next = walk.heights[low + 1] ?? walk.heights[low];
    return walk.heights[low] + (next - walk.heights[low]) * (at - low);
  });
  const from = shown ?? heights;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const began = performance.now();
  const step = (now) => {
    const t = still ? 1 : Math.min(1, Math.max(0, now - began) / 420);
    const eased = 1 - (1 - t) ** 4;
    shown = heights.map((h, i) => from[i] + (h - from[i]) * eased);
    const next = shape({ heights: shown }, 640, 210);
    area.setAttribute("d", next.area);
    line.setAttribute("d", next.line);
    if (t < 1) frame = requestAnimationFrame(step);
  };
  step(began);
}

function update() {
  const walk = walks.find(({ id }) => id === select.value);
  draw(walk);
  document.getElementById("chart-label").textContent =
    `Height along ${walk.name}, from ${Math.min(...walk.heights)} to ${
      Math.max(...walk.heights)
    } metres.`;
  document.getElementById("facts").innerHTML = [
    ["Distance", `${walk.km} km`],
    ["Climb", `${climbOf(walk)} m`],
    ["Time", walk.hours],
  ].map(([term, value]) => `<div><dt>${term}</dt><dd>${value}</dd></div>`)
    .join("");
}

select.addEventListener("change", update);
update();
