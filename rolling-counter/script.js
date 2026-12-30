const $ = (id) => document.getElementById(id);
const figure = $("figure");
const PLACES = 7; // Up to 99,999.99

/* Right to left: cents, point, units, comma and so on. Slots never move, so a
   digit always rolls in its own place. */
const slots = [];
const addSlot = (className, html) => {
  const slot = document.createElement("span");
  slot.className = `slot ${className}`;
  slot.innerHTML = html;
  figure.prepend(slot);
  return slot;
};
const digits = [];
for (let place = 0; place < PLACES; place += 1) {
  if (place === 2) addSlot("is-mark", ".");
  if (place === 5) slots.comma = addSlot("is-mark", ",");
  const slot = addSlot(
    "",
    `<span class="reel" style="--place: ${place}">${
      Array.from({ length: 10 }, (_, n) => `<i>${n}</i>`).join("")
    }</span>`,
  );
  digits.push(slot);
}
addSlot("is-sign", "₱");

function show(cents) {
  const text = String(cents).padStart(3, "0");
  digits.forEach((slot, place) => {
    const digit = text[text.length - 1 - place];
    slot.classList.toggle("is-gone", digit === undefined);
    slot.firstChild.style.setProperty("--n", digit ?? 0);
  });
  slots.comma.classList.toggle("is-gone", text.length < 6);
}

const people = { value: 4, min: 1, max: 20 };
const money = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
let sayTimer = 0;

function update() {
  const bill = Math.max(0, Math.min(99_999, Number($("bill").value) || 0));
  const tip = Number($("tip").value);
  const each = Math.ceil(bill * (100 + tip) / people.value); // In cents, rounded up
  show(each);
  $("tip-value").textContent = `${tip}%`;
  $("people").textContent = people.value;
  $("fewer").disabled = people.value <= people.min;
  $("more").disabled = people.value >= people.max;
  // Wait for a pause, so a moving slider isn't read out number by number
  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => {
    $("status").textContent = `Each person pays ${money.format(each / 100)}`;
  }, 500);
}

const step = (by) => {
  people.value = Math.max(people.min, Math.min(people.max, people.value + by));
  update();
  const [used, other] = by < 0 ? ["fewer", "more"] : ["more", "fewer"];
  if ($(used).disabled) $(other).focus();
};
$("fewer").addEventListener("click", () => step(-1));
$("more").addEventListener("click", () => step(1));
$("bill").addEventListener("input", update);
$("tip").addEventListener("input", update);
update();
