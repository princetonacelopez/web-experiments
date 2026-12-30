const $ = (id) => document.getElementById(id);
const DAY = 86_400_000;
const TYPE = "application/vnd.freezer+json";
const still = matchMedia("(prefers-reduced-motion: reduce)");
const day = (ago) => {
  const date = new Date(Date.now() - ago * DAY);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const nice = (date) => date.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
const long = (days) => days <= 0 ? "Today" : days < 14 ? `${days} ${days === 1 ? "day" : "days"} ago` : days < 60 ? `${Math.round(days / 7)} weeks ago` : `${Math.round(days / 30)} months ago`;

/* A tag holds an NDEF message: a line anyone can read, then the same facts as JSON */
function pack(food) {
  return {
    records: [
      { recordType: "text", lang: "en", data: `${food.name}, ${food.portions} portions, frozen ${food.frozen}` },
      { recordType: "mime", mediaType: TYPE, data: new TextEncoder().encode(JSON.stringify(food)) },
    ],
  };
}
function unpack({ records }) {
  const text = (data) => typeof data === "string" ? data : new TextDecoder().decode(data);
  const own = records.find((record) => record.mediaType === TYPE);
  try {
    const { name, portions, frozen, keeps } = JSON.parse(text(own.data));
    if (name && !Number.isNaN(Date.parse(frozen))) return { name: String(name), portions: Number(portions) || 1, frozen, keeps: Number(keeps) || 3 };
  } catch {
    // Not one of ours. Show whatever text it has.
  }
  const plain = records.find((record) => record.recordType === "text" || record.recordType === "url");
  return plain ? { other: text(plain.data) } : null;
}

const tags = [
  { message: pack({ name: "Adobo", portions: 4, frozen: day(23), keeps: 3 }) },
  { message: pack({ name: "Mango", portions: 2, frozen: day(214), keeps: 6 }) },
  { message: { records: [] } },
];
/** Where Save writes: a tag on screen or a real one. */
let target = null;

const fill = (html, values = {}) => {
  $("screen").innerHTML = html;
  for (const [id, value] of Object.entries(values)) $(id).textContent = value;
};
function showIdle() {
  fill("<h2>Hold a tag to the phone</h2><p>It will tell you what is in the box and if it is still good.</p>");
}
function showFood(food) {
  if (!food) return showForm({ name: "", portions: 2, frozen: day(0), keeps: 3 }, "This tag is empty");
  if (food.other) {
    fill('<p class="state">Another kind of tag</p><h2 id="what" tabindex="-1"></h2><button type="button" class="button" id="change">Write over it</button>', { what: food.other });
  } else {
    const frozen = new Date(`${food.frozen}T00:00`);
    const until = new Date(frozen);
    until.setMonth(until.getMonth() + food.keeps);
    const isOld = until < new Date();
    fill(`<p class="state ${isOld ? "is-old" : ""}" id="is"></p><h2 id="what" tabindex="-1"></h2><p id="much"></p>
      <dl><div><dt>Frozen</dt><dd id="when"></dd></div><div><dt>Best before</dt><dd id="until"></dd></div></dl>
      <button type="button" class="button" id="change">Change</button>`, {
      is: isOld ? "Past its best" : "Still good",
      what: food.name,
      much: `${food.portions} ${food.portions === 1 ? "portion" : "portions"}`,
      when: `${nice(frozen)}, ${long(Math.floor((Date.now() - frozen) / DAY)).toLowerCase()}`,
      until: `${nice(until)}${until.getFullYear() !== new Date().getFullYear() ? ` ${until.getFullYear()}` : ""}`,
    });
    $("message").textContent = `${food.name}, ${$("much").textContent}. ${$("is").textContent}.`;
  }
  $("what").focus({ preventScroll: true });
  $("change").addEventListener("click", () => showForm(food.other ? { name: "", portions: 2, frozen: day(0), keeps: 3 } : food, "What is in the box?"));
}
function showForm(food, title) {
  fill(`<form id="form"><h2 id="title"></h2>
    <label for="name">Food</label><input id="name" required maxlength="24" autocomplete="off">
    <label for="portions">Portions</label><input id="portions" type="number" min="1" max="50" required>
    <label for="frozen">Frozen on</label><input id="frozen" type="date" max="${day(0)}" required>
    <label for="keeps">Keeps for</label><select id="keeps"><option value="1">1 month</option><option value="3">3 months</option><option value="6">6 months</option><option value="12">1 year</option></select>
    <button type="submit" class="button button--main">Save to the tag</button></form>`, { title });
  for (const id of ["name", "portions", "frozen", "keeps"]) $(id).value = food[id];
  $("message").textContent = title;
  $("name").focus({ preventScroll: true });
  $("form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const next = { name: $("name").value.trim(), portions: Number($("portions").value), frozen: $("frozen").value, keeps: Number($("keeps").value) };
    if (!next.name) return;
    try {
      await target(pack(next));
      showFood(next);
      $("message").textContent = `Saved. The tag now says ${next.name}.`;
    } catch {
      $("message").textContent = "The tag moved away before it was saved. Hold it still and save again.";
    }
  });
}

/* Tags on screen */
const nameOf = (tag) => unpack(tag.message)?.name ?? "Empty";
function read(tag) {
  target = async (message) => {
    tag.message = message;
    label(tag);
  };
  navigator.vibrate?.(30);
  showFood(unpack(tag.message));
}
function label(tag) {
  tag.el.querySelector("span").textContent = nameOf(tag);
  tag.el.ariaLabel = nameOf(tag) === "Empty" ? "Hold the empty tag to the phone" : `Hold the ${nameOf(tag)} tag to the phone`;
}
/** Carries a tag to the phone and back. */
async function carry(tag) {
  if (!still.matches) {
    const from = tag.el.getBoundingClientRect();
    const to = $("phone").getBoundingClientRect();
    const x = to.x + to.width / 2 - from.x - from.width / 2;
    const y = Math.max(to.y + 90, 70) - from.y - from.height / 2;
    tag.el.style.zIndex = 2;
    $("phone").classList.add("is-near");
    await tag.el.animate({ translate: ["0 0", `${x}px ${y}px`] }, { duration: 380, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" }).finished;
    read(tag);
    await tag.el.animate({ translate: [`${x}px ${y}px`, "0 0"] }, { duration: 480, delay: 160, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both" }).finished;
    tag.el.getAnimations().forEach((animation) => animation.cancel());
    tag.el.style.zIndex = "";
    $("phone").classList.remove("is-near");
  } else read(tag);
}
for (const tag of tags) {
  const item = document.createElement("li");
  item.innerHTML = '<button type="button" class="tag"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48"/><circle cx="50" cy="50" r="44.5"/><circle cx="50" cy="50" r="41"/><path d="M91 50h-7M9 50h7"/></svg><span></span></button>';
  tag.el = item.firstChild;
  label(tag);
  $("tags").append(item);
  let held = null;
  tag.el.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    held = { x: event.clientX, y: event.clientY, moved: false, read: false };
    tag.el.setPointerCapture(event.pointerId);
  });
  tag.el.addEventListener("pointermove", (event) => {
    if (!held) return;
    const x = event.clientX - held.x;
    const y = event.clientY - held.y;
    if (!held.moved && Math.hypot(x, y) < 6) return;
    held.moved = true;
    tag.el.classList.add("is-held");
    tag.el.style.translate = `${x}px ${y}px`;
    const a = tag.el.getBoundingClientRect();
    const b = $("phone").getBoundingClientRect();
    const isOver = a.right > b.left + 30 && a.left < b.right - 30 && a.bottom > b.top + 30 && a.top < b.bottom - 30;
    $("phone").classList.toggle("is-near", isOver);
    if (isOver && !held.read) read(tag);
    held.read = isOver;
  });
  for (const type of ["pointerup", "pointercancel"]) {
    tag.el.addEventListener(type, () => {
      if (!held) return;
      tag.wasDragged = held.moved;
      held = null;
      const from = tag.el.style.translate;
      tag.el.style.translate = "";
      tag.el.classList.remove("is-held");
      $("phone").classList.remove("is-near");
      if (from && !still.matches) tag.el.animate({ translate: [from, "0 0"] }, { duration: 450, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
    });
  }
  tag.el.addEventListener("click", () => {
    if (tag.wasDragged) return (tag.wasDragged = false);
    if (!tag.el.getAnimations().length) carry(tag);
  });
}

/* Real tags, in Chrome on Android */
if ("NDEFReader" in globalThis) {
  $("real").hidden = false;
  $("real").addEventListener("click", async () => {
    const reader = new NDEFReader();
    try {
      await reader.scan();
      $("real").disabled = true;
      $("message").textContent = "Ready. Hold a tag to the back of your phone.";
      reader.addEventListener("reading", ({ message }) => {
        target = (next) => reader.write(next);
        navigator.vibrate?.(30);
        showFood(unpack(message));
      });
      reader.addEventListener("readingerror", () => ($("message").textContent = "This tag can’t be read. Try another one."));
    } catch (error) {
      $("message").textContent = error.name === "NotAllowedError"
        ? "NFC is blocked. Allow it in the site settings, then try again."
        : "This phone has no NFC, or it is switched off.";
    }
  });
} else $("help").textContent += " Real NFC tags work in Chrome on Android.";
showIdle();
