import { fuzzy } from "./fuzzy.js";

const $ = (id) => document.getElementById(id);
const palette = $("palette");
const input = $("query");
const results = $("results");
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
$("hint").textContent = isMac ? "⌘K" : "Ctrl K";

/* The page behind the palette */
const FOLDERS = ["Clinic", "House", "Travel"];
const docs = [
  { name: "Waiting room signs", folder: "Clinic", date: "2026-12-29" },
  { name: "January staff rota", folder: "Clinic", date: "2026-12-28" },
  { name: "Roof repair quotes", folder: "House", date: "2026-12-22" },
  { name: "Ferry times to Siquijor", folder: "Travel", date: "2026-12-19" },
  { name: "Vaccine fridge checklist", folder: "Clinic", date: "2026-12-15" },
  { name: "Paint colours, back bedroom", folder: "House", date: "2026-12-11" },
  { name: "Packing list for Batanes", folder: "Travel", date: "2026-11-30" },
];
let current = docs[1];
let untitled = 0;
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function renderDocs() {
  $("docs").replaceChildren(...docs.map((doc) => {
    const row = document.createElement("li");
    row.className = "doc";
    if (doc === current) row.setAttribute("aria-current", "true");
    for (
      const [name, text] of [
        ["name", doc.name],
        ["folder", doc.folder],
        ["date", dateFormat.format(new Date(doc.date))],
      ]
    ) {
      const cell = document.createElement("span");
      cell.className = `doc-${name}`;
      cell.textContent = text;
      row.append(cell);
    }
    return row;
  }));
}

/* Actions. One with `next` opens a second list instead of running. */
const sortBy = (compare) => () => docs.sort(compare);

function getRootItems() {
  return [
    {
      group: "Actions",
      label: "New document",
      run() {
        untitled += 1;
        current = {
          name: untitled === 1 ? "Untitled" : `Untitled ${untitled}`,
          folder: current?.folder ?? FOLDERS[0],
          date: new Date().toISOString().slice(0, 10),
        };
        docs.unshift(current);
      },
    },
    ...(current
      ? [
        {
          group: "Actions",
          label: "Move to folder",
          note: current.name,
          next: () =>
            FOLDERS.filter((folder) => folder !== current.folder).map(
              (folder) => ({
                label: folder,
                run: () => (current.folder = folder),
              }),
            ),
        },
        {
          group: "Actions",
          label: "Duplicate document",
          note: current.name,
          run() {
            const copy = { ...current, name: `${current.name} copy` };
            docs.splice(docs.indexOf(current) + 1, 0, copy);
            current = copy;
          },
        },
      ]
      : []),
    {
      group: "Actions",
      label: "Sort documents",
      next: () => [
        {
          label: "Newest first",
          run: sortBy((a, b) => b.date.localeCompare(a.date)),
        },
        {
          label: "Oldest first",
          run: sortBy((a, b) => a.date.localeCompare(b.date)),
        },
        { label: "By name", run: sortBy((a, b) => a.name.localeCompare(b.name)) },
        {
          label: "By folder",
          run: sortBy((a, b) => a.folder.localeCompare(b.folder)),
        },
      ],
    },
    { group: "Actions", label: "Switch theme", run: globalThis.toggleTheme },
    ...docs.map((doc) => ({
      group: "Documents",
      label: doc.name,
      note: doc.folder,
      run: () => (current = doc),
    })),
  ];
}

/* Palette state */
let items = [];
let step = null;
let shown = [];
let active = 0;

function highlight(text, positions) {
  const out = document.createElement("span");
  const hits = new Set(positions);
  let run = "";
  let marked = false;
  const flush = () => {
    if (!run) return;
    const node = marked
      ? Object.assign(document.createElement("mark"), { textContent: run })
      : document.createTextNode(run);
    out.append(node);
    run = "";
  };
  Array.from(text).forEach((char, i) => {
    if (hits.has(i) !== marked) {
      flush();
      marked = hits.has(i);
    }
    run += char;
  });
  flush();
  return out;
}

function setActive(index, scroll = true) {
  const options = results.querySelectorAll("[role=option]");
  options[active]?.setAttribute("aria-selected", "false");
  active = index;
  const option = options[active];
  if (!option) {
    input.removeAttribute("aria-activedescendant");
    return;
  }
  option.setAttribute("aria-selected", "true");
  input.setAttribute("aria-activedescendant", option.id);
  if (scroll) option.scrollIntoView({ block: "nearest" });
}

function render() {
  const query = input.value.trim();
  shown = items
    .map((item) => ({ item, match: fuzzy(query, item.label) }))
    .filter(({ match }) => match);
  // With no query, keep the written order and its group headings
  if (query) shown.sort((a, b) => b.match.score - a.match.score);

  const nodes = [];
  let group;
  shown.forEach(({ item, match }, i) => {
    if (!query && item.group && item.group !== group) {
      group = item.group;
      const label = document.createElement("div");
      label.className = "group-label";
      label.setAttribute("role", "presentation");
      label.textContent = group;
      nodes.push(label);
    }
    const option = document.createElement("div");
    option.className = "result";
    option.id = `result-${i}`;
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", "false");
    option.append(highlight(item.label, match.positions));
    if (item.note) {
      const note = document.createElement("span");
      note.className = "result-note";
      note.textContent = item.note;
      option.append(note);
    }
    option.addEventListener("pointermove", () => {
      if (active !== i) setActive(i, false);
    });
    option.addEventListener("click", () => choose(i));
    nodes.push(option);
  });
  results.replaceChildren(...nodes);
  results.scrollTop = 0;
  results.hidden = !shown.length;
  $("empty").hidden = Boolean(shown.length);
  $("empty").textContent = shown.length
    ? ""
    : `No action or document matches “${query}”.`;
  input.setAttribute("aria-expanded", String(shown.length > 0));
  setActive(0);
}

function openStep(item) {
  step = item;
  items = item ? item.next() : getRootItems();
  $("step").hidden = !item;
  $("step").textContent = item?.label ?? "";
  input.setAttribute(
    "aria-label",
    item ? `${item.label}: choose one` : "Action or document",
  );
  input.placeholder = item ? "" : "Action or document";
  input.value = "";
  render();
}

function choose(index) {
  const item = shown[index]?.item;
  if (!item) return;
  if (item.next) {
    openStep(item);
    input.focus();
    return;
  }
  item.run();
  palette.close();
  renderDocs();
  $("status").textContent = step ? `${step.label}: ${item.label}` : item.label;
}

function openPalette() {
  if (palette.open) return;
  openStep(null);
  palette.showModal();
}

input.addEventListener("input", render);
input.addEventListener("keydown", (event) => {
  if (event.isComposing) return;
  const count = shown.length;
  if (event.key === "ArrowDown" && count) setActive((active + 1) % count);
  else if (event.key === "ArrowUp" && count) {
    setActive((active - 1 + count) % count);
  } else if (event.key === "Enter") choose(active);
  else if (event.key === "Backspace" && step && !input.value) openStep(null);
  else return;
  event.preventDefault();
});

$("open").addEventListener("click", openPalette);
$("close").addEventListener("click", () => palette.close());
document.addEventListener("keydown", (event) => {
  if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) {
    return;
  }
  event.preventDefault();
  if (palette.open) palette.close();
  else openPalette();
});

// Safari has no closedby yet: close when a press starts and ends outside
if (!("closedBy" in HTMLDialogElement.prototype)) {
  const isOutside = ({ clientX: x, clientY: y }) => {
    const r = palette.getBoundingClientRect();
    return x < r.left || x > r.right || y < r.top || y > r.bottom;
  };
  let pressedOutside = false;
  palette.addEventListener("pointerdown", (event) => {
    pressedOutside = isOutside(event);
  });
  palette.addEventListener("pointerup", (event) => {
    if (pressedOutside && isOutside(event)) palette.close();
  });
}

renderDocs();
