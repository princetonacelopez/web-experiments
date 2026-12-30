import { photos } from "../shared/photos.js";
import { join, Peer } from "./peer.js";

const $ = (id) => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)");
const boxes = [...document.querySelectorAll(".box")];
const NAMES = ["Left box", "Right box"];
const weight = (bytes) => bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1e6).toFixed(1)} MB`;
let peers = [];
let linked = null;
let nextPhoto = 0;

boxes.forEach((box, side) => {
  box.innerHTML = `<h2 id="name-${side}">${NAMES[side]}</h2><ul class="got" role="list"></ul>
    <div class="sends"><button type="button" class="button button--main">Send a photo</button><button type="button" class="button">Choose a file</button><input type="file" multiple hidden aria-label="Files to send"></div>`;
  const [photo, choose] = box.querySelectorAll("button");
  const input = box.querySelector("input");
  photo.addEventListener("click", async () => {
    const item = photos[nextPhoto++ % photos.length];
    const blob = await (await fetch(item.src)).blob();
    send(side, new File([blob], `${item.title}.webp`, { type: "image/webp" }));
  });
  choose.addEventListener("click", () => input.click());
  input.addEventListener("change", () => {
    for (const file of input.files) send(side, file);
    input.value = "";
  });
  box.addEventListener("dragover", (event) => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    box.classList.add("is-over");
  });
  box.addEventListener("dragleave", (event) => box.contains(event.relatedTarget) || box.classList.remove("is-over"));
  box.addEventListener("drop", (event) => {
    event.preventDefault();
    box.classList.remove("is-over");
    for (const file of event.dataTransfer.files) send(side, file);
  });
});
// A file dropped beside a box would otherwise open in this tab
for (const type of ["dragover", "drop"]) addEventListener(type, (event) => event.preventDefault());

const isImage = (type) => /^image\/(png|jpeg|gif|webp|avif)$/.test(type);
async function send(side, file) {
  const wire = document.querySelector(".wire");
  wire.style.setProperty("--from", side ? "right" : "left");
  wire.style.setProperty("--from-tall", side ? "bottom" : "top");
  const fly = isImage(file.type) ? flight(side, file) : null;
  try {
    await (side === 0 && linked ? linked : peers[side]).send(file, (done) => wire.style.setProperty("--done", done));
  } catch {
    $("route").textContent = "The connection is closed, so nothing was sent. Reload the page to connect again.";
  }
  await fly;
  setTimeout(() => wire.style.setProperty("--done", 0), 400);
}
/** Carries a picture of the file across while the bytes travel. */
async function flight(side, file) {
  if (still.matches) return;
  const image = new Image();
  image.className = "flying";
  image.alt = "";
  image.src = URL.createObjectURL(file);
  await image.decode().catch(() => {});
  const home = $("pair").getBoundingClientRect();
  const middle = (box) => {
    const rect = box.getBoundingClientRect();
    return `${rect.x - home.x + rect.width / 2 - 60}px ${rect.y - home.y + rect.height / 2 - 60}px`;
  };
  $("pair").append(image);
  const from = middle(boxes[side]);
  const to = middle(boxes[1 - side]);
  await image.animate([{ translate: from, scale: 0.4, opacity: 0 }, { translate: from, scale: 1, opacity: 1, offset: 0.2 }, { translate: to, scale: 1, opacity: 1, offset: 0.8 }, { translate: to, scale: 0.5, opacity: 0 }], { duration: 900, easing: "cubic-bezier(0.5, 0, 0.2, 1)" }).finished.catch(() => {});
  image.remove();
  URL.revokeObjectURL(image.src);
}

function receive(side, { name, blob, time }) {
  const url = URL.createObjectURL(blob);
  const item = document.createElement("li");
  const picture = document.createElement(isImage(blob.type) ? "img" : "i");
  if (isImage(blob.type)) Object.assign(picture, { src: url, alt: "" });
  else picture.textContent = name.split(".").pop().slice(0, 4).toUpperCase();
  const title = Object.assign(document.createElement("strong"), { textContent: name });
  const facts = Object.assign(document.createElement("small"), { textContent: `${weight(blob.size)} in ${time < 1000 ? `${Math.max(1, Math.round(time))} ms` : `${(time / 1000).toFixed(1)} s`}` });
  const save = Object.assign(document.createElement("a"), { href: url, download: name, textContent: "Save", ariaLabel: `Save ${name}` });
  item.append(picture, title, facts, save);
  boxes[side].querySelector(".got").prepend(item);
  $("route").textContent = `${name} arrived ${linked ? "from the other device" : `in the ${NAMES[side].toLowerCase()}`}`;
}
function listen(peer, side) {
  peer.addEventListener("file", ({ detail }) => receive(side, detail));
}

async function connect() {
  if (!globalThis.RTCPeerConnection) {
    $("route").textContent = "This browser has WebRTC switched off, so files can’t be sent.";
    return;
  }
  peers = [new Peer(), new Peer()];
  peers.forEach(listen);
  peers[0].addEventListener("ready", () => {
    $("pair").classList.add("is-ready");
    $("route").textContent = "Connected. The two boxes talk to each other over WebRTC.";
  });
  await join(...peers);
}
connect();

/* A second device. The two codes carry what a server would normally pass on. */
let first = null;
function use(peer) {
  peer.addEventListener("ready", () => {
    linked = peer;
    peers[1]?.close();
    NAMES[0] = "This device";
    NAMES[1] = "Other device";
    boxes.forEach((box, side) => (box.querySelector("h2").textContent = NAMES[side]));
    boxes[1].querySelector(".sends").hidden = true;
    boxes[1].querySelector(".got").replaceChildren();
    $("linked").textContent = "Linked. Files you send now go to the other device.";
    $("route").textContent = "Linked to another device";
  });
  peer.addEventListener("lost", () => {
    if (linked === peer) $("route").textContent = $("linked").textContent = "The other device is gone. Reload the page to link again.";
  });
  peer.addEventListener("file", ({ detail }) => receive(0, detail));
}
const say = (message) => ($("linked").textContent = message);
$("invite").addEventListener("click", async () => {
  first?.close();
  first = new Peer();
  use(first);
  $("offer").value = "Making a code";
  $("offer").value = await first.invite();
  $("offer").select();
  say("Copy the code and open this page on the other device.");
});
$("reply").addEventListener("input", async () => {
  if (!$("reply").value.trim()) return;
  if (!first) return say("Make a code first.");
  try {
    await first.finish($("reply").value);
    say("Connecting");
  } catch {
    say("That isn’t a full reply. Copy all of it and paste again.");
  }
});
$("code").addEventListener("input", async () => {
  if (!$("code").value.trim()) return;
  const second = new Peer();
  try {
    $("answer").value = await second.accept($("code").value);
    use(second);
    $("answer").select();
    say("Copy the reply and paste it on the first device.");
  } catch {
    second.close();
    say("That isn’t a full code. Copy all of it and paste again.");
  }
});
for (const id of ["offer", "answer"]) $(id).addEventListener("focus", () => $(id).select());
