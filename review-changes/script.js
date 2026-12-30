import { compare } from "./diff.js";

const $ = (id) => document.getElementById(id);
/* Both versions were written in advance. */
const PAIRS = [
  ["Welcome to the house.", "Welcome to the house."],
  [
    "Check in is at 2 pm. If you are going to be arriving late, please make sure that you inform us before noon so that someone will be able to wait for you.",
    "Check in is at 2 pm. If you’ll arrive late, tell us before noon so someone can wait for you.",
  ],
  [
    "Kindly remove footwear before entering. There are slippers by the door for guests to utilize.",
    "Please take off your shoes at the door. There are slippers for you to use.",
  ],
  [
    "The water heater needs to be switched on for ten minutes before you shower. Do not leave it on overnight.",
    "Switch on the water heater ten minutes before you shower. Don’t leave it on overnight.",
  ],
  [
    "Neighbours sleep early here. Noise should be kept to a minimum after 10 pm.",
    "Neighbours sleep early here. Please keep it quiet after 9 pm.",
  ],
  [
    "On the day of your departure, leave the keys in the blue box. Checkout is at 11 am.",
    "When you leave, put the keys in the blue box. Checkout is at 11 am.",
  ],
];

const edits = [];
const past = [];
let current = null;

const quote = (text) => `“${text.trim()}”`;
function describe({ cut, add }) {
  if (!cut) return `Add ${quote(add)}`;
  if (!add) return `Remove ${quote(cut)}`;
  return `Change ${quote(cut)} to ${quote(add)}`;
}
function paint(edit) {
  const { el, cut, add, choice } = edit;
  if (choice) {
    el.className = "settled";
    el.removeAttribute("role");
    el.removeAttribute("aria-label");
    el.removeAttribute("tabindex");
    el.removeAttribute("aria-current");
    el.textContent = choice === "keep" ? add : cut;
    return;
  }
  el.className = "edit";
  el.role = "button";
  el.ariaLabel = describe(edit);
  el.tabIndex = edit === current ? 0 : -1;
  el.replaceChildren(...[["del", cut], ["ins", add]].filter(([, text]) => text).map(([tag, text]) => Object.assign(document.createElement(tag), { textContent: text })));
}
const open = () => edits.filter((edit) => !edit.choice);
function go(edit, focus) {
  current = edit;
  for (const other of open()) {
    other.el.tabIndex = other === edit ? 0 : -1;
    other.el.setAttribute("aria-current", String(other === edit));
  }
  if (focus) edit.el.focus({ preventScroll: true });
  edit.el.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}
function move(step) {
  const left = open();
  if (left.length) go(left[(left.indexOf(current) + step + left.length) % left.length], true);
}
function decide(choice) {
  if (!open().length) return;
  const edit = current;
  const left = open();
  const next = left[left.indexOf(edit) + 1] ?? left.find((other) => other !== edit);
  const inPage = document.activeElement === edit.el;
  edit.choice = choice;
  past.push(edit);
  paint(edit);
  if (next) go(next, inPage);
  update();
  $("status").textContent = `${choice === "keep" ? "Kept" : "Skipped"}. ${next ? `Next: ${describe(next)}` : "All edits are decided"}`;
  if (!next) $("copy").focus();
}
function undo() {
  const edit = past.pop();
  if (!edit) return;
  edit.choice = null;
  paint(edit);
  update();
  go(edit, true);
  $("status").textContent = `Undone. ${describe(edit)}`;
}
function update() {
  const left = open().length;
  const kept = edits.filter((edit) => edit.choice === "keep").length;
  $("count").textContent = left ? `${left} of ${edits.length} left` : `${kept} kept, ${edits.length - kept} skipped`;
  $("keep").hidden = $("skip").hidden = !left;
  $("copy").hidden = left > 0;
  $("back").disabled = !past.length;
}
$("keep").addEventListener("click", () => decide("keep"));
$("skip").addEventListener("click", () => decide("skip"));
$("back").addEventListener("click", undo);
$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("page").innerText);
    $("copy").textContent = "Copied";
  } catch {
    getSelection().selectAllChildren($("page"));
    $("copy").textContent = "Selected, now copy it";
  }
  setTimeout(() => ($("copy").textContent = "Copy text"), 2000);
});
addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector("#controls:popover-open")) return;
  const inPage = event.target.closest?.(".edit");
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
  if (step && inPage) {
    event.preventDefault();
    return move(step);
  }
  if ((event.key === "Enter" || event.key === " ") && inPage) {
    event.preventDefault();
    return decide("keep");
  }
  ({ k: () => decide("keep"), s: () => decide("skip"), z: undo })[event.key.toLowerCase()]?.();
});
for (const [before, after] of PAIRS) {
  const line = document.createElement("p");
  for (const part of compare(before, after)) {
    if (typeof part === "string") {
      line.append(part);
      continue;
    }
    const el = document.createElement("span");
    const edit = { ...part, el, choice: null };
    el.addEventListener("click", () => edit.choice || go(edit, true));
    el.addEventListener("focus", () => edit.choice || go(edit));
    edits.push(edit);
    paint(edit);
    line.append(el);
  }
  $("page").append(line);
}
go(edits[0]);
update();
