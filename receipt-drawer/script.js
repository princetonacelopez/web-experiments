import { all, put, remove } from "./store.js";

const $ = (id) => document.getElementById(id);
const pesos = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const monthName = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });
const dayName = new Intl.DateTimeFormat("en", { weekday: "short", day: "numeric" });
const tabs = new BroadcastChannel("receipt-drawer");
let receipts = [];
let photo = null;
let links = [];

const today = () => {
  const now = new Date();
  return new Date(now - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};
const dateOf = (day) => new Date(`${day}T00:00`);
async function refresh() {
  receipts = await all();
  render();
  const { usage = 0 } = (await navigator.storage?.estimate?.()) ?? {};
  const isKept = await navigator.storage?.persisted?.();
  $("space").textContent = `Kept in this browser${usage ? `, using ${usage < 1e6 ? `${Math.ceil(usage / 1000)} KB` : `${(usage / 1e6).toFixed(1)} MB`}` : ""}`;
  $("keep").hidden = isKept !== false || !receipts.length;
}
/** The list is already in date order, so a new month starts wherever the month changes. */
function months(list) {
  const groups = [];
  for (const receipt of list) {
    if (groups.at(-1)?.[0].day.slice(0, 7) === receipt.day.slice(0, 7)) groups.at(-1).push(receipt);
    else groups.push([receipt]);
  }
  return groups;
}
function render() {
  const wanted = $("find").value.trim().toLowerCase();
  const found = receipts.filter(({ shop }) => shop.toLowerCase().includes(wanted));
  const total = (list) => pesos.format(list.reduce((sum, { cents }) => sum + cents, 0) / 100);
  $("sum").textContent = total(found);
  for (const link of links) URL.revokeObjectURL(link);
  links = [];
  $("months").replaceChildren(...months(found).map((list) => {
    const section = document.createElement("section");
    section.className = "month";
    section.innerHTML = "<h3><span></span><span></span></h3><ul role=\"list\"></ul>";
    const [name, sum] = section.querySelectorAll("h3 span");
    name.textContent = monthName.format(dateOf(list[0].day));
    sum.textContent = total(list);
    section.lastChild.append(...list.map(row));
    return section;
  }));
  $("empty").hidden = found.length > 0;
  $("empty").textContent = receipts.length ? `No shop called “${$("find").value.trim()}”.` : "Nothing saved yet.";
  $("examples").hidden = receipts.length > 0;
  $("export").hidden = !receipts.length;
  $("find").hidden = !receipts.length;
}
function row(receipt) {
  const item = document.createElement("li");
  item.className = "receipt";
  item.innerHTML = '<div class="none"></div><div><strong></strong><small></small></div><span class="money"></span><button type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
  const [picture, words, money, button] = item.children;
  if (receipt.photo) {
    const image = new Image();
    image.src = URL.createObjectURL(receipt.photo);
    image.alt = `Receipt from ${receipt.shop}`;
    links.push(image.src);
    picture.replaceWith(image);
  }
  words.children[0].textContent = receipt.shop;
  words.children[1].textContent = dayName.format(dateOf(receipt.day));
  money.textContent = pesos.format(receipt.cents / 100);
  button.ariaLabel = `Delete ${receipt.shop}, ${pesos.format(receipt.cents / 100)}`;
  button.addEventListener("click", async () => {
    const index = [...document.querySelectorAll(".receipt button")].indexOf(button);
    await remove(receipt.id);
    await changed();
    const rest = document.querySelectorAll(".receipt button");
    (rest[Math.min(index, rest.length - 1)] ?? $("shop")).focus();
    offerUndo(receipt);
  });
  return item;
}
let timer = 0;
let gone = null;
function offerUndo(receipt) {
  gone = receipt;
  $("undo").firstElementChild.textContent = `${receipt.shop} deleted`;
  $("undo").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($("undo").hidden = true), 8000);
}
$("undo").lastElementChild.addEventListener("click", async () => {
  $("undo").hidden = true;
  await put(gone);
  await changed();
  $("shop").focus({ preventScroll: true });
});
/** Tells other open tabs as well. */
async function changed() {
  tabs.postMessage("changed");
  await refresh();
}
tabs.addEventListener("message", refresh);

/** Phone photos are huge. A receipt is still readable at 1200 pixels. */
async function shrink(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
}
async function usePhoto(file) {
  if (!file) return;
  $("error").textContent = "";
  try {
    photo = await shrink(file);
  } catch {
    $("error").textContent = `${file.name} isn’t a picture this browser can open.`;
    return;
  }
  URL.revokeObjectURL($("preview").src);
  $("preview").src = URL.createObjectURL(photo);
  $("preview").hidden = false;
  $("photo-text").textContent = "Change the photo";
}
$("photo").addEventListener("change", () => usePhoto($("photo").files[0]));
const drop = document.querySelector(".photo");
drop.addEventListener("dragover", (event) => {
  event.preventDefault();
  drop.classList.add("is-over");
});
drop.addEventListener("dragleave", () => drop.classList.remove("is-over"));
drop.addEventListener("drop", (event) => {
  event.preventDefault();
  drop.classList.remove("is-over");
  usePhoto(event.dataTransfer.files[0]);
});
function clear() {
  $("form").reset();
  $("day").value = today();
  photo = null;
  $("photo").value = "";
  $("preview").hidden = true;
  $("photo-text").textContent = "Add a photo";
}
$("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const shop = $("shop").value.trim();
  const amount = Number($("amount").value.replace(/[₱,\s]/g, ""));
  const wrong = !shop ? ["shop", "Enter the shop’s name."] : !(amount > 0) ? ["amount", "Enter an amount, such as 249.50."] : !$("day").value ? ["day", "Choose a date."] : null;
  for (const id of ["shop", "amount", "day"]) $(id).ariaInvalid = String(wrong?.[0] === id);
  $("error").textContent = wrong?.[1] ?? "";
  if (wrong) return $(wrong[0]).focus();
  try {
    await put({ id: crypto.randomUUID(), shop, cents: Math.round(amount * 100), day: $("day").value, added: Date.now(), photo });
  } catch (error) {
    $("error").textContent = error?.name === "QuotaExceededError" ? "Not saved. This device is out of space." : "Not saved. What you typed is still here.";
    return;
  }
  clear();
  $("find").value = "";
  await changed();
  $("shop").focus();
});
$("find").addEventListener("input", render);
$("examples").addEventListener("click", async () => {
  const before = (days) => new Date(dateOf(today()) - days * 86_400_000 + 43_200_000).toISOString().slice(0, 10);
  const list = [["Aling Nena’s sari-sari", 18650, 1], ["Hardware ni Mang Ben", 94500, 6], ["Farmacia del Carmen", 41275, 19], ["Panaderia Dimas-alang", 12000, 38]];
  await put(...list.map(([shop, cents, days], i) => ({ id: crypto.randomUUID(), shop, cents, day: before(days), added: Date.now() + i, photo: null })));
  await changed();
  $("find").focus();
});
$("keep").addEventListener("click", async () => {
  const isKept = await navigator.storage.persist();
  $("keep").hidden = true;
  $("space").textContent = isKept ? "The browser won’t clear these to save space" : "The browser said no for now. It often agrees once you visit more.";
});
$("export").addEventListener("click", () => {
  const list = receipts.map(({ shop, cents, day }) => ({ shop, pesos: cents / 100, day }));
  const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([JSON.stringify(list, null, 2)], { type: "application/json" })), download: "receipts.json" });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});
clear();
refresh().catch(() => {
  $("empty").hidden = false;
  $("empty").textContent = "This browser won’t let the page store anything. Private windows often block it.";
});
