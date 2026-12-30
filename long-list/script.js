const TOTAL = 100_000;
const ROW = 52;
const SPARE = 6; // Extra rows above and below, so fast scrolling shows no gaps

const FIRST = ["Blue", "Lucky", "Little", "Old", "Silver", "Morning", "Quiet", "Salty", "Brave", "Sunday", "Second", "Northern", "Golden", "Gentle", "Midnight", "Paper", "Early", "Windy", "Humble", "Distant"];
const SECOND = ["Heron", "Marlin", "Pearl", "Comet", "Star", "Dolphin", "Lantern", "Mango", "Pilgrim", "Sparrow", "Anchor", "Turtle", "Daughter", "Voyager", "Coconut", "Harbour", "Rooster", "Wave", "Orchid", "Uncle", "Moon", "Typhoon", "Sister", "Needle", "Coral"];
const PORTS = ["East pier", "Old harbour", "Fish market", "Lagoon", "North jetty"];
const boat = (i) => {
  const mixed = (i * 7919 + 104_729) % (FIRST.length * SECOND.length * 200);
  const pair = mixed % (FIRST.length * SECOND.length);
  const mark = Math.floor(i / (FIRST.length * SECOND.length)) + 1;
  return `${FIRST[pair % FIRST.length]} ${SECOND[Math.floor(pair / FIRST.length)]} ${mark}`;
};
const names = Array.from({ length: TOTAL }, (_, i) => boat(i));
const lower = names.map((name) => name.toLowerCase());

const $ = (id) => document.getElementById(id);
const scroller = $("scroller");
const space = $("space");
const format = new Intl.NumberFormat("en");
let shown = null; // Null means every boat. Otherwise a list of their numbers.
let target = -1;
const pool = [];

const count = () => shown ? shown.length : TOTAL;

function render() {
  const fits = Math.ceil(scroller.clientHeight / ROW);
  const first = Math.max(0, Math.floor(scroller.scrollTop / ROW) - SPARE);
  const last = Math.min(count(), first + fits + SPARE * 2 + 1);
  const need = last - first;
  while (pool.length < need) {
    const row = document.createElement("div");
    row.className = "row";
    row.setAttribute("role", "listitem");
    row.innerHTML = '<span class="number"></span><span></span><span class="port"></span>';
    space.append(row);
    pool.push(row);
  }
  pool.forEach((row, i) => {
    row.hidden = i >= need;
    if (row.hidden) return;
    // Reuse each element for every n-th row, so scrolling by one only changes one
    const at = first + ((i - first) % pool.length + pool.length) % pool.length;
    if (at >= last) {
      row.hidden = true;
      return;
    }
    const id = shown ? shown[at] : at;
    row.style.transform = `translateY(${at * ROW}px)`;
    row.classList.toggle("is-target", id === target);
    if (row.boat === id && row.at === at) return;
    row.boat = id;
    row.at = at;
    row.setAttribute("aria-posinset", at + 1);
    row.setAttribute("aria-setsize", count());
    row.children[0].textContent = format.format(id + 1);
    row.children[1].textContent = names[id];
    row.children[2].textContent = PORTS[id % PORTS.length];
  });
  const top = Math.floor(scroller.scrollTop / ROW) + 1;
  const bottom = Math.min(count(), Math.ceil((scroller.scrollTop + scroller.clientHeight) / ROW));
  $("range").textContent = count() ? `${format.format(top)} to ${format.format(bottom)} of ${format.format(count())}` : "No boats";
  $("built").textContent = `${pool.filter((row) => !row.hidden).length} rows on the page`;
}

let frame = 0;
scroller.addEventListener("scroll", () => {
  if (!frame) {
    frame = requestAnimationFrame(() => {
      frame = 0;
      render();
    });
  }
}, { passive: true });

let timer = 0;
$("search").addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const words = $("search").value.toLowerCase().split(/\s+/).filter(Boolean);
    shown = words.length ? [] : null;
    if (shown) {
      for (let i = 0; i < TOTAL; i += 1) if (words.every((word) => lower[i].includes(word))) shown.push(i);
    }
    target = -1;
    resize();
    scroller.scrollTop = 0;
    render();
    $("none").hidden = count() > 0;
    $("status").textContent = `${format.format(count())} boats`;
  }, 120);
});

$("jump").addEventListener("submit", (event) => {
  event.preventDefault();
  const number = Math.max(1, Math.min(TOTAL, Math.round(Number($("number").value) || 1)));
  $("number").value = number;
  if (shown) {
    shown = null;
    $("search").value = "";
    $("none").hidden = true;
    resize();
  }
  target = number - 1;
  scroller.scrollTop = target * ROW - (scroller.clientHeight - ROW) / 2;
  render();
  $("status").textContent = `Number ${format.format(number)}: ${names[target]}`;
});

const resize = () => (space.style.height = `${count() * ROW}px`);
new ResizeObserver(render).observe(scroller);
resize();
render();
