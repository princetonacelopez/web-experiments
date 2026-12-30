import { pick } from "../shared/pexels.js";

const $ = (id) => document.getElementById(id);
const cards = $("cards");
const PLACES = [
  ["el-nido", "Island hopping", "Four beaches by boat, with grilled fish at noon. Bring shoes for the rocks.", 1400, 1500],
  ["taal", "Taal ridge walk", "Two hours along the rim. The lake is clearest just after sunrise.", 650, 900],
  ["market", "Market breakfast", "Coffee, warm rice cakes and a walk past the pineapple sellers.", 380, 2300],
  ["reef", "Reef snorkel", "A shallow ring of coral where the water stays calm until the afternoon.", 1150, 1200],
  ["jeepney", "Jeepney route 9", "Ride end to end for the price of one fare and get off where it smells good.", 13, 1900],
  ["sunset", "Beach at five", "No plan. A mat, two mangoes and the last boat coming in.", 90, 2700],
];
const pesos = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 });
let run = 0, total = 0, last = "";

/** The same markup for loading and loaded. Only the attribute and the words differ. */
function card() {
  const element = document.createElement("article");
  element.className = "card";
  // An image with no address draws its own outline, so it starts with an empty one
  element.innerHTML = '<img class="photo" alt="" width="900" height="600" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"><h2></h2><p class="words"></p><footer><p class="price"></p><button type="button" class="button">Save</button></footer>';
  return element;
}

function fill(element, [id, title, words, price]) {
  const [{ alt }] = pick(id);
  const image = element.querySelector("img");
  image.alt = alt;
  element.querySelector("h2").textContent = title;
  element.querySelector(".words").textContent = words;
  element.querySelector(".price").textContent = pesos.format(price);
  const save = element.querySelector("button");
  save.ariaLabel = `Save ${title}`;
  save.ariaPressed = "false";
  save.addEventListener("click", () => {
    const isSaved = save.ariaPressed !== "true";
    save.ariaPressed = String(isSaved);
    save.textContent = isSaved ? "Saved" : "Save";
  });
}

const busy = (element, isBusy) => {
  element.ariaBusy = isBusy ? "true" : null;
  element.inert = isBusy;
  element.ariaHidden = isBusy ? "true" : null;
};
const say = (words) => {
  // A repeated message is skipped by some readers unless it differs
  last = words && words === last ? `${words}\u00a0` : words;
  $("said").textContent = last;
};
const after = (time) => new Promise((resolve) => setTimeout(resolve, time));

async function load() {
  const mine = ++run;
  const keepsShape = document.querySelector("[name=wait]:checked").value === "shape";
  total = 0;
  showShift();
  cards.replaceChildren(...(keepsShape ? PLACES.map(card) : []));
  for (const element of cards.children) busy(element, true);
  setTimeout(() => mine === run && say("Loading places"), 100);
  await Promise.all(PLACES.map(async (place, i) => {
    // Waits like a slow connection, and never less than the real download
    const picture = new Image();
    picture.src = pick(place[0])[0].src;
    await Promise.all([after(place[4]), picture.decode().catch(() => {})]);
    if (mine !== run) return;
    const element = cards.children[i] && keepsShape ? cards.children[i] : card();
    fill(element, place);
    element.querySelector("img").src = picture.src;
    if (!keepsShape) {
      element.style.order = i;
      cards.append(element);
    }
    busy(element, false);
    element.classList.add("is-new");
  }));
  if (mine === run) say("6 places loaded");
}

function showShift() {
  $("shift").textContent = total.toFixed(3);
  $("moved").classList.toggle("is-bad", total > 0.1);
}

if (globalThis.PerformanceObserver?.supportedEntryTypes.includes("layout-shift")) {
  // Shifts right after a click are left out by the browser's own score. Here they are the point.
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) if (entry.sources.some(({ node }) => $("cards").contains(node) || node?.className === "after")) total += entry.value;
    showShift();
  }).observe({ type: "layout-shift" });
} else $("moved").hidden = true;

$("again").addEventListener("click", load);
for (const input of document.querySelectorAll("[name=wait]")) input.addEventListener("change", load);
load();
