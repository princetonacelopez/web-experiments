import { photos } from "../shared/photos.js";

const $ = (id) => document.getElementById(id);
const text = $("text");
const photo = (id) => photos.find((item) => item.id === id).src;
const LIBRARY = [
  { name: "Packing list.txt", size: 1_240 },
  { name: "Ferry times.pdf", size: 84_300 },
  { name: "Etna from the plane.jpg", size: 412_000, image: photo("etna") },
  { name: "Dune walk.jpg", size: 388_000, image: photo("erg-chech") },
  { name: "Budget.csv", size: 6_100 },
  { name: "Homestay address.txt", size: 320 },
];
const attached = [];
let matches = [];
let active = 0;
let job = null;

const kind = (file) => file.name.split(".").pop().slice(0, 4).toUpperCase();
const weight = (bytes) => bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1e6).toFixed(1)} MB`;
function thumb(file) {
  const el = document.createElement(file.image ? "img" : "i");
  if (file.image) Object.assign(el, { src: file.image, alt: "" });
  else {
    el.textContent = kind(file);
    el.ariaHidden = "true";
  }
  return el;
}

/* Attached files */
function attach(file) {
  if (attached.some((other) => other.name === file.name && other.size === file.size)) return;
  attached.push(file);
  const item = document.createElement("li");
  item.className = "file";
  const name = document.createElement("span");
  name.textContent = file.name;
  const remove = document.createElement("button");
  remove.type = "button";
  remove.ariaLabel = `Remove ${file.name}`;
  remove.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8"/></svg>';
  remove.addEventListener("click", () => {
    attached.splice(attached.indexOf(file), 1);
    if (file.blob) URL.revokeObjectURL(file.image);
    item.remove();
    $("status").textContent = `${file.name} removed`;
    update();
    text.focus();
  });
  item.append(thumb(file), name, remove);
  $("files").append(item);
  $("status").textContent = `${file.name} attached`;
  update();
}
const addReal = (list) => {
  for (const file of list) {
    const isImage = file.type.startsWith("image/");
    attach({ name: file.name || "Pasted picture.png", size: file.size, blob: isImage, image: isImage ? URL.createObjectURL(file) : null });
  }
};
$("attach").addEventListener("click", () => $("picker").click());
$("picker").addEventListener("change", () => {
  addReal($("picker").files);
  $("picker").value = "";
  text.focus();
});
text.addEventListener("paste", (event) => {
  if (!event.clipboardData.files.length) return;
  event.preventDefault();
  addReal(event.clipboardData.files);
});
let depth = 0;
const hasFiles = (event) => event.dataTransfer?.types.includes("Files");
document.addEventListener("dragenter", (event) => {
  if (hasFiles(event) && ++depth) $("form").classList.add("is-over");
});
document.addEventListener("dragleave", (event) => {
  if (hasFiles(event) && --depth <= 0) $("form").classList.remove("is-over");
});
document.addEventListener("dragover", (event) => hasFiles(event) && event.preventDefault());
document.addEventListener("drop", (event) => {
  if (!hasFiles(event)) return;
  event.preventDefault();
  depth = 0;
  $("form").classList.remove("is-over");
  addReal(event.dataTransfer.files);
});

/* Finding a file by name after @ */
const query = () => text.value.slice(0, text.selectionStart).match(/(?:^|\s)@([^\s@]*)$/)?.[1];
function look() {
  const typed = query();
  matches = typed === undefined ? [] : LIBRARY.filter((file) => file.name.toLowerCase().includes(typed.toLowerCase()) && !attached.includes(file));
  active = 0;
  $("found").hidden = !matches.length;
  text.ariaExpanded = String(matches.length > 0);
  $("found").replaceChildren(...matches.map((file, i) => {
    const option = document.createElement("li");
    option.className = "option";
    option.id = `option-${i}`;
    option.role = "option";
    option.append(thumb(file), file.name);
    // Keep the caret in the field while a name is pressed
    option.addEventListener("pointerdown", (event) => event.preventDefault());
    option.addEventListener("click", () => choose(i));
    option.addEventListener("pointermove", () => mark(i));
    return option;
  }));
  mark(0);
}
function mark(i) {
  active = i;
  [...$("found").children].forEach((option, j) => (option.ariaSelected = String(i === j)));
  if (matches.length) text.setAttribute("aria-activedescendant", `option-${i}`);
  else text.removeAttribute("aria-activedescendant");
}
function choose(i) {
  const end = text.selectionStart;
  const start = end - query().length - 1;
  text.setRangeText("", start, end, "end");
  attach(matches[i]);
  look();
}

/* The field */
const canGrow = CSS.supports("field-sizing", "content");
function update() {
  $("files").hidden = !attached.length;
  if (!job) $("send").disabled = !text.value.trim() && !attached.length;
  if (!canGrow) {
    text.style.height = "auto";
    text.style.height = `${text.scrollHeight}px`;
  }
}
text.addEventListener("input", () => {
  look();
  update();
});
text.addEventListener("click", look);
text.addEventListener("blur", () => {
  matches = [];
  $("found").hidden = true;
  text.ariaExpanded = "false";
});
text.addEventListener("keydown", (event) => {
  // 229 is Safari's way of saying an input method is still composing
  if (event.isComposing || event.keyCode === 229) return;
  if (matches.length) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) {
      event.preventDefault();
      return mark((active + step + matches.length) % matches.length);
    }
    if (event.key === "Enter" || event.key === "Tab") {
      event.preventDefault();
      return choose(active);
    }
    if (event.key === "Escape") {
      matches = [];
      $("found").hidden = true;
      text.ariaExpanded = "false";
      return text.removeAttribute("aria-activedescendant");
    }
  }
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    if (!job && !$("send").disabled) $("form").requestSubmit();
  }
});

/* Sending */
function say(className, content) {
  const item = document.createElement("li");
  item.className = className;
  item.append(content);
  $("thread").append(item);
  item.scrollIntoView({ block: "nearest" });
  return item;
}
function receipt(message, files) {
  const box = document.createElement("div");
  const rows = [["Text", message || "None"], ["Files", files.map((file) => `${file.name}, ${weight(file.size)}`).join("; ") || "None"]];
  box.innerHTML = "<p>No model is connected here. This is what it would have received:</p><dl></dl>";
  for (const [name, value] of rows) {
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = name;
    dd.textContent = value;
    box.lastChild.append(dt, dd);
  }
  return box;
}
$("form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (job) return finish(false);
  const message = text.value.trim();
  const files = attached.splice(0);
  if (!message && !files.length) return;
  say("mine", [message, ...files.map((file) => file.name)].filter(Boolean).join("\n"));
  const reply = say("reply waiting", "Working");
  text.value = "";
  $("files").replaceChildren();
  $("send").textContent = "Stop";
  $("send").disabled = false;
  $("status").textContent = "Working";
  job = { reply, message, files, timer: setTimeout(() => finish(true), 1800) };
  look();
  update();
});
function finish(isDone) {
  const { reply, message, files, timer } = job;
  clearTimeout(timer);
  job = null;
  reply.className = "reply";
  reply.replaceChildren(isDone ? receipt(message, files) : "Stopped. Your message was not answered.");
  $("send").textContent = "Send";
  $("status").textContent = reply.textContent;
  reply.scrollIntoView({ block: "nearest" });
  // Send is about to be disabled, which would drop the focus
  if (document.activeElement === $("send")) text.focus();
  update();
}

attach(LIBRARY[2]);
$("status").textContent = "";
update();
