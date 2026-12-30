import { apply, lint, read } from "./lint.js";

const $ = (id) => document.getElementById(id);
const code = $("code");
const START = `// Fares from Batangas, in pesos
var ports = { calapan: 420, romblon: 1100 };
const discount = 0.2;
let currency = "₱";

export function fare(port, seats, age) {
  let total = ports[port] * seats;
  var spare = 3;
  if (age == 60 || age > 60) {
    total -= total * discount;
  }  
  console.log("total", total);
  return \`\${currency}\${total}\`;
}`;
let problems = [];
// Browsers without plaintext-only fall back to ordinary editing, with pasted styles removed below
if (code.contentEditable !== "plaintext-only") code.contentEditable = "true";

/** Paints ranges of the text without touching the page's elements. */
function paint(name, places) {
  if (!globalThis.Highlight) return;
  const node = code.firstChild;
  const ranges = node ? places.map(({ start, end }) => {
    const range = new StaticRange({ startContainer: node, startOffset: start, endContainer: node, endOffset: Math.min(end, node.length) });
    return range;
  }) : [];
  CSS.highlights.set(name, new Highlight(...ranges));
}
/** Editing can split the text into several nodes. Joining them keeps places simple. */
function join() {
  // This keeps the caret where it is. Only pasted elements need the longer way.
  code.normalize();
  if (code.childNodes.length === 1 && code.firstChild.nodeType === 3) return;
  const place = caret();
  code.textContent = flat(code);
  if (place !== null) select(place, place);
}
/** Enter adds line break elements in some browsers. They count as one character here. */
function flat(root) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let text = "";
  while (walk.nextNode()) {
    const node = walk.currentNode;
    if (node.nodeType === 3) text += node.data;
    else if (node.nodeName === "BR" || (node.nodeName === "DIV" && text && !text.endsWith("\n"))) text += "\n";
  }
  return text.replace(/\r/g, "");
}
function caret() {
  const chosen = getSelection();
  if (!chosen.rangeCount || !code.contains(chosen.anchorNode)) return null;
  const range = document.createRange();
  range.selectNodeContents(code);
  range.setEnd(chosen.anchorNode, chosen.anchorOffset);
  return flat(range.cloneContents()).length;
}
function select(start, end) {
  const node = code.firstChild;
  if (!node) return;
  getSelection().setBaseAndExtent(node, Math.min(start, node.length), node, Math.min(end, node.length));
}
const lineOf = (text, at) => text.slice(0, at).split("\n").length;

function check() {
  join();
  const text = code.textContent;
  const pieces = read(text);
  for (const kind of ["word", "text", "number", "call", "note"]) paint(kind, pieces.filter((piece) => piece.kind === kind));
  problems = lint(text);
  paint("problem", problems);
  paint("chosen", []);
  const lines = text.replace(/\n$/, "").split("\n").length;
  const bad = new Set(problems.map(({ start }) => lineOf(text, start)));
  $("numbers").innerHTML = Array.from({ length: lines }, (_, i) => (bad.has(i + 1) ? `<b>${i + 1}</b>` : i + 1)).join("\n");
  $("found-title").textContent = problems.length ? `${problems.length} ${problems.length === 1 ? "problem" : "problems"}` : "No problems";
  $("fix-all").hidden = !problems.length;
  $("list").replaceChildren(...problems.map((problem) => row(problem, text)));
}
function row(problem, text) {
  const item = document.createElement("li");
  item.innerHTML = '<button type="button" class="go"><strong></strong><span></span></button><button type="button" class="button fix">Fix</button>';
  const [go, fix] = item.children;
  const line = lineOf(text, problem.start);
  go.children[0].textContent = problem.title;
  go.children[1].textContent = `Line ${line}. ${problem.why}`;
  fix.ariaLabel = `Fix line ${line}: ${problem.title}`;
  go.addEventListener("click", () => {
    code.focus();
    select(problem.start, problem.end);
    paint("chosen", [problem]);
  });
  fix.addEventListener("click", () => {
    const index = [...$("list").children].indexOf(item);
    change([problem]);
    const rows = $("list").children;
    (rows[Math.min(index, rows.length - 1)]?.querySelector(".fix") ?? code).focus();
    $("status").textContent = `Fixed. ${$("found-title").textContent}.`;
  });
  return item;
}
function change(list) {
  code.textContent = apply(code.textContent, list.flatMap(({ fix }) => fix));
  check();
}
$("fix-all").addEventListener("click", () => {
  // Fixing one problem can uncover another, so go again until it is quiet
  for (let i = 0; i < 5 && problems.length; i++) change(problems);
  code.focus();
  $("status").textContent = `Fixed. ${$("found-title").textContent}.`;
});
code.addEventListener("input", check);
code.addEventListener("paste", (event) => {
  if (code.contentEditable === "plaintext-only") return;
  event.preventDefault();
  document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
});
$("theme").addEventListener("change", () => (code.dataset.theme = $("theme").value));
code.textContent = START;
check();
