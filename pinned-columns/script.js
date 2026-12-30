const farms = ["Agila Ridge", "Bukal Farm", "Cadena Estate", "Dalisay Hill", "East Terrace", "Fernandez & Sons", "Gubat Coffee", "Hangin Slope", "Ilaya Growers", "Kapatagan", "Lower Creek", "Mabini Lot 4", "North Shade", "Old Mission"];
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
// Made-up harvests that peak at the turn of the year
const amount = (farm, month) =>
  Math.round((620 + farm * 53 % 410) * (0.25 + 0.75 * Math.cos((month - 0.5 - farm % 3 * 0.4) / 12 * Math.PI) ** 6) + (farm * 31 + month * 17) % 60);
const number = new Intl.NumberFormat("en");

const table = document.getElementById("table");
const scroller = document.getElementById("scroller");
const PIN = '<svg width="12" height="16" viewBox="0 0 12 16" fill="currentColor" aria-hidden="true"><path d="M3 1h6v1.2L8.2 3v4L11 9.6V11H6.7v4L6 16l-.7-1v-4H1V9.600L3.800 7V3L3 2.200Z"/></svg>';
const columns = ["Farm", ...months, "Total"];
table.tHead.innerHTML = `<tr>${
  columns.map((name, i) =>
    `<th scope="col"><button type="button" class="pin" data-column="${i}" aria-label="${name}, pin column">${i ? PIN : ""}<span>${name.length > 9 || i && i < 13 ? name.slice(0, 3) : name}</span>${i ? "" : PIN}</button></th>`
  ).join("")
}</tr>`;
table.tBodies[0].innerHTML = farms.map((farm, f) => {
  const values = months.map((_, m) => amount(f, m));
  return `<tr><th scope="row">${farm}</th>${
    values.map((value) => `<td>${number.format(value)}</td>`).join("")
  }<td class="total">${number.format(values.reduce((a, b) => a + b))}</td></tr>`;
}).join("");

const pinned = new Set([0]);
let lefts = new Map();

function layout() {
  let left = 0;
  lefts = new Map();
  for (const row of table.rows) for (const cell of row.cells) cell.classList.remove("is-pinned", "is-edge");
  for (const index of [...pinned].sort((a, b) => a - b)) {
    lefts.set(index, left);
    for (const row of table.rows) {
      row.cells[index].classList.add("is-pinned");
      row.cells[index].style.setProperty("--left", `${left}px`);
    }
    left += table.rows[0].cells[index].offsetWidth;
  }
  for (const button of table.querySelectorAll(".pin")) {
    button.setAttribute("aria-pressed", String(pinned.has(Number(button.dataset.column))));
  }
  findEdge();
}

let edge = -1;
function findEdge() {
  // The last pinned column that has moved from its own place is the edge
  const box = scroller.getBoundingClientRect();
  let next = -1;
  for (const [index, left] of lefts) {
    const cell = table.rows[0].cells[index];
    const isStuck = Math.abs(cell.getBoundingClientRect().left - box.left - left) < 1;
    if (isStuck && scroller.scrollLeft > 0) next = index;
  }
  for (const row of table.rows) {
    row.cells[edge]?.classList.remove("is-edge");
    row.cells[next]?.classList.add("is-edge");
  }
  edge = next;
}
scroller.addEventListener("scroll", findEdge, { passive: true });

table.tHead.addEventListener("click", (event) => {
  const button = event.target.closest(".pin");
  if (!button) return;
  const index = Number(button.dataset.column);
  if (pinned.has(index)) pinned.delete(index);
  else {
    // Leave room to see the rest of the table
    const width = [...pinned, index].reduce((sum, i) => sum + table.rows[0].cells[i].offsetWidth, 0);
    if (width > scroller.clientWidth * 0.75) {
      document.getElementById("status").textContent = "No room for another pinned column. Unpin one first.";
      return;
    }
    pinned.add(index);
  }
  document.getElementById("status").textContent = `${columns[index]} ${pinned.has(index) ? "pinned" : "unpinned"}`;
  layout();
});
addEventListener("resize", layout);
document.fonts.ready.then(layout);
layout();
