const $ = (id) => document.getElementById(id);
const text = $("text");
/* Code, what a US keyboard types there, and width in quarters of a key */
const ROWS = [
  [["Backquote", "`"], ..."1234567890".split("").map((n) => [`Digit${n}`, n]), ["Minus", "-"], ["Equal", "="], ["Backspace", "Delete", 8]],
  [["Tab", "Tab", 6], ..."qwertyuiop".split("").map((l) => [`Key${l.toUpperCase()}`, l]), ["BracketLeft", "["], ["BracketRight", "]"], ["Backslash", "\\", 6]],
  [["CapsLock", "Caps", 7], ..."asdfghjkl".split("").map((l) => [`Key${l.toUpperCase()}`, l]), ["Semicolon", ";"], ["Quote", "'"], ["Enter", "Enter", 9]],
  [["ShiftLeft", "Shift", 9], ..."zxcvbnm".split("").map((l) => [`Key${l.toUpperCase()}`, l]), ["Comma", ","], ["Period", "."], ["Slash", "/"], ["ShiftRight", "Shift", 11]],
  [["Space", "Space", 60]],
];
const HOME = new Set(ROWS[2].slice(1, 11).map(([code]) => code));
const keys = new Map();
let shift = false;

for (const row of ROWS) {
  for (const [code, usual, span = 4] of row) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "key";
    el.style.setProperty("--span", span);
    el.append(document.createElement("span"));
    const isCharacter = span === 4 || code === "Backslash" || code === "Space";
    const key = { code, el, isCharacter, types: code === "Space" ? " " : usual };
    keys.set(code, key);
    if (code === "KeyF" || code === "KeyJ") el.classList.add("is-home");
    name(key, usual);
    // Keep the caret where it is while a key is pressed on screen
    el.addEventListener("pointerdown", (event) => event.preventDefault());
    el.addEventListener("click", () => press(key));
    if (["Tab", "CapsLock"].includes(code)) el.disabled = true;
    $("keys").append(el);
  }
}
function name(key, label) {
  const small = document.createElement("small");
  small.textContent = label;
  key.el.firstChild.replaceChildren(key.isCharacter && key.code !== "Space" ? label : small);
  key.el.ariaLabel = { "`": "Backtick", "'": "Apostrophe", ",": "Comma", ".": "Full stop", ";": "Semicolon", "-": "Hyphen" }[label] ?? label;
}

/* Which letter each key types */
let isLearning = false;
async function learnLayout() {
  try {
    const layout = await navigator.keyboard.getLayoutMap();
    if (!layout.size) throw new Error("Empty layout");
    for (const [code, letter] of layout) set(keys.get(code), letter);
    const row = "QWERTY".split("").map((l) => layout.get(`Key${l}`)?.toUpperCase()).join("");
    $("source").textContent = `Your browser says this keyboard is ${row}.`;
  } catch {
    isLearning = true;
    $("source").textContent = "This browser doesn’t share your layout, so it starts as QWERTY and corrects each key as you press it.";
  }
  count();
}
function set(key, letter) {
  if (!key?.isCharacter || key.code === "Space" || !letter || letter === key.types) return;
  key.types = letter;
  name(key, letter);
}

/* Counting is done on the text itself, so pasting and deleting stay right */
function count() {
  const used = new Map();
  let total = 0;
  const byLetter = new Map([...keys.values()].filter((key) => key.isCharacter).map((key) => [key.types.toLowerCase(), key]));
  for (const letter of text.value.toLowerCase()) {
    const key = byLetter.get(letter);
    if (!key) continue;
    used.set(key, (used.get(key) ?? 0) + 1);
    total += key.code === "Space" ? 0 : 1;
  }
  const letters = [...used].filter(([key]) => key.code !== "Space");
  const most = Math.max(4, ...letters.map(([, n]) => n));
  for (const key of keys.values()) {
    const heat = Math.min(1, (used.get(key) ?? 0) / most);
    key.el.style.setProperty("--heat", (heat ** 0.8).toFixed(3));
    key.el.classList.toggle("is-hot", heat > 0.4);
    key.el.classList.toggle("is-hottest", heat > 0.85);
  }
  if (!total) return ($("fact").textContent = "Nothing typed yet");
  const [top, times] = letters.reduce((a, b) => (b[1] > a[1] ? b : a));
  const home = letters.reduce((sum, [key, n]) => sum + (HOME.has(key.code) ? n : 0), 0);
  $("fact").textContent = `${top.types.toUpperCase()} is your most used key, ${times} ${times === 1 ? "time" : "times"}. ${Math.round((home / total) * 100)}% of your typing is on the middle row.`;
}

/* Keys on screen */
function press(key) {
  if (key.code.startsWith("Shift")) {
    shift = !shift;
    for (const code of ["ShiftLeft", "ShiftRight"]) {
      keys.get(code).el.classList.toggle("is-down", shift);
      keys.get(code).el.ariaPressed = String(shift);
    }
    return;
  }
  let [start, end] = [text.selectionStart, text.selectionEnd];
  if (key.code === "Backspace") {
    if (start === end) start = Math.max(0, start - 1);
    text.setRangeText("", start, end, "end");
  } else text.setRangeText(key.code === "Enter" ? "\n" : shift ? key.types.toUpperCase() : key.types, start, end, "end");
  if (shift) press(keys.get("ShiftLeft"));
  text.scrollTop = text.scrollHeight;
  count();
}

/* Real keys */
addEventListener("keydown", (event) => {
  const key = keys.get(event.code);
  if (!key) return;
  key.el.classList.add("is-down");
  if (isLearning && event.key.length === 1 && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey && !event.getModifierState("CapsLock")) {
    set(key, event.key);
    count();
  }
});
addEventListener("keyup", (event) => keys.get(event.code)?.el.classList.remove("is-down"));
// Keys let go in another window never send keyup here
addEventListener("blur", () => {
  for (const key of keys.values()) if (!key.code.startsWith("Shift") || !shift) key.el.classList.remove("is-down");
});
text.addEventListener("input", count);
$("clear").addEventListener("click", () => {
  text.value = "";
  count();
  text.focus();
});
// On a phone the keys on screen do the typing, so its own keyboard can stay away
if (matchMedia("(pointer: coarse)").matches) text.inputMode = "none";
learnLayout();
