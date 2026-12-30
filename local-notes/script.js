const $ = (id) => document.getElementById(id);
const area = $("text");
const TYPES = [{ description: "Text", accept: { "text/plain": [".txt", ".md"] } }];
const canWrite = "showSaveFilePicker" in globalThis;
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
const DRAFT = "local-notes-draft";
let handle = null;
let title = "Untitled.txt";
let saved = "";
let after = null;

const isChanged = () => area.value !== saved;
function update() {
  $("name").textContent = title;
  $("changed").hidden = !isChanged();
  document.title = `${isChanged() ? "• " : ""}${title}, Local notes`;
  const words = area.value.trim() ? [...new Intl.Segmenter(undefined, { granularity: "word" }).segment(area.value)].filter(({ isWordLike }) => isWordLike).length : 0;
  $("count").textContent = `${words.toLocaleString("en")} ${words === 1 ? "word" : "words"}`;
}
const say = (text) => ($("message").textContent = text);

function show(text, nextTitle, nextHandle = null) {
  area.value = saved = text;
  title = nextTitle;
  handle = nextHandle;
  localStorage.removeItem(DRAFT);
  $("leave").hidden = true;
  area.scrollTop = 0;
  area.setSelectionRange(0, 0);
  update();
}

/** Ask in place before throwing away changes. */
function guard(action) {
  if (!isChanged()) return action();
  after = action;
  $("leave").hidden = false;
  $("keep").focus();
}
$("keep").addEventListener("click", () => {
  $("leave").hidden = true;
  area.focus();
});
$("drop").addEventListener("click", () => {
  $("leave").hidden = true;
  after();
});

async function read(file, from = null) {
  if (file.size > 5e6) return say(`${file.name} is over 5 MB, too large for a note`);
  const text = await file.text();
  if (text.includes("\0")) return say(`${file.name} isn’t a text file`);
  show(text, file.name, from);
  say(from ? `Opened ${file.name}` : `Opened a copy of ${file.name}`);
}
async function choose() {
  if (!canWrite) return $("file").click();
  try {
    const [next] = await showOpenFilePicker({ types: TYPES });
    await read(await next.getFile(), next);
  } catch (error) {
    if (error.name !== "AbortError") say("That file couldn’t be opened");
  }
}

async function save(asNew = false) {
  const text = area.value;
  if (!canWrite) {
    // The next best thing: hand over a copy as a download
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    link.download = title;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    done(text, `Downloaded ${title}`);
    return;
  }
  try {
    const target = asNew || !handle ? await showSaveFilePicker({ suggestedName: title, types: TYPES }) : handle;
    const stream = await target.createWritable();
    await stream.write(text);
    await stream.close(); // Only now is the file on disk replaced
    handle = target;
    title = target.name;
    done(text, `Saved to ${title}`);
  } catch (error) {
    if (error.name === "AbortError") return;
    say(error.name === "NotAllowedError"
      ? "Not saved. The browser needs your permission to change this file. Press Save to be asked again."
      : "Not saved. The file may have been moved or deleted. Use Save as to keep your text.");
  }
}
function done(text, message) {
  saved = text;
  localStorage.removeItem(DRAFT);
  update();
  say(`${message} at ${new Date().toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })}`);
}

$("new").addEventListener("click", () => guard(() => {
  show("", "Untitled.txt");
  say("");
  area.focus();
}));
$("open").addEventListener("click", () => guard(choose));
$("save").addEventListener("click", () => save());
$("save-as").addEventListener("click", () => save(true));
$("file").addEventListener("change", () => {
  if ($("file").files[0]) read($("file").files[0]);
  $("file").value = "";
});
document.addEventListener("keydown", (event) => {
  if (!(isMac ? event.metaKey : event.ctrlKey) || event.altKey) return;
  const key = event.key.toLowerCase();
  if (key === "s") save(event.shiftKey);
  else if (key === "o") guard(choose);
  else return;
  event.preventDefault();
});

let timer = 0;
area.addEventListener("input", () => {
  update();
  clearTimeout(timer);
  timer = setTimeout(() => {
    // Kept in this browser only, in case the tab closes by accident
    if (isChanged()) localStorage.setItem(DRAFT, JSON.stringify({ title, text: area.value }));
    else localStorage.removeItem(DRAFT);
  }, 400);
});
addEventListener("beforeunload", (event) => {
  if (isChanged() && area.value) event.preventDefault();
});

/* A dropped file. In Chrome and Edge it can even be saved back in place. */
let depth = 0;
const over = (by) => {
  depth = Math.max(0, depth + by);
  $("notes").classList.toggle("is-over", depth > 0);
};
addEventListener("dragenter", (event) => event.dataTransfer.types.includes("Files") && over(1));
addEventListener("dragleave", (event) => event.dataTransfer.types.includes("Files") && over(-1));
addEventListener("dragover", (event) => event.dataTransfer.types.includes("Files") && event.preventDefault());
addEventListener("drop", async (event) => {
  const [item] = [...event.dataTransfer.items].filter(({ kind }) => kind === "file");
  if (!item) return;
  event.preventDefault();
  over(-depth);
  const file = item.getAsFile();
  const from = canWrite ? await item.getAsFileSystemHandle?.() : null;
  guard(() => read(file, from?.kind === "file" ? from : null));
});

$("save").textContent = canWrite ? "Save" : "Download";
$("save-as").hidden = !canWrite;
$("how").textContent = canWrite ? "Saves to a file on your computer" : "This browser can’t write to files, so Download saves a copy";
const draft = JSON.parse(localStorage.getItem(DRAFT) ?? "null");
show("Fried rice for four\n\nUse rice from yesterday. Fresh rice turns to porridge.\n\n4 cups cold rice\n6 cloves of garlic, chopped\n3 eggs\nFish sauce, a small splash\n\nFry the garlic slowly until it is pale gold, then take it out. It keeps cooking on the plate.\n", "Fried rice.txt");
if (draft) {
  title = draft.title;
  area.value = draft.text;
  say("Your unsaved text from last time is back");
}
update();
