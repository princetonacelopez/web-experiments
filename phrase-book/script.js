const $ = (id) => document.getElementById(id);
const PHRASES = [
  ["Good morning", "Magandang umaga", "Maayong buntag"],
  ["Thank you", "Salamat", "Salamat"],
  ["How much is this?", "Magkano ito?", "Tagpila ni?"],
  ["Stop here, please", "Para po", "Lugar lang", "For jeepneys"],
  ["Here is my fare", "Bayad po", "Plete, palihug", "Pass it forward"],
  ["Where is the toilet?", "Nasaan ang CR?", "Asa ang CR?", "CR is short for comfort room"],
  ["Excuse me, passing through", "Makikiraan po", "Agi ko, palihug"],
  ["Delicious", "Masarap", "Lami"],
  ["Not spicy, please", "Huwag pong maanghang", "Dili halang, palihug"],
  ["Water, please", "Tubig po", "Tubig, palihug"],
  ["I don’t understand", "Hindi ko maintindihan", "Wala ko kasabot"],
  ["How are you?", "Kumusta ka?", "Kumusta ka?"],
  ["See you tomorrow", "Kita tayo bukas", "Kita ta ugma"],
  ["Help!", "Tulong!", "Tabang!"],
];
const KEY = "phrase-book-stars";
const stars = new Set(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
const tongue = () => document.querySelector("[name=tongue]:checked").value;
const wordsOf = (phrase) => phrase[tongue() === "tl" ? 1 : 2];
const plain = (text) => text.toLowerCase().replaceAll("’", "'");
let open = null;

function render() {
  const wanted = plain($("find").value.trim());
  const list = PHRASES.filter((phrase) => plain(`${phrase[0]} ${wordsOf(phrase)}`).includes(wanted)).sort((a, b) => stars.has(b[0]) - stars.has(a[0]));
  $("phrases").replaceChildren(...list.map((phrase) => {
    const item = document.createElement("li");
    item.innerHTML = '<button type="button" class="open"><strong></strong><span></span></button><button type="button" class="star"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.5 2.6 5.400 5.900.8-4.300 4.100 1.100 5.900L12 16.900l-5.300 2.800 1.100-5.900-4.300-4.100 5.900-.8z"/></svg></button>';
    const [show, star] = item.children;
    show.children[0].textContent = wordsOf(phrase);
    show.children[0].lang = tongue();
    show.children[1].textContent = phrase[0];
    star.ariaLabel = `Star ${phrase[0]}`;
    star.ariaPressed = String(stars.has(phrase[0]));
    show.addEventListener("click", () => showBig(phrase));
    star.addEventListener("click", () => {
      if (!stars.delete(phrase[0])) stars.add(phrase[0]);
      localStorage.setItem(KEY, JSON.stringify([...stars]));
      render();
      // The row may have moved, so focus follows the phrase
      [...document.querySelectorAll(".star")].find((button) => button.ariaLabel === star.ariaLabel).focus();
    });
    return item;
  }));
  $("none").hidden = list.length > 0;
  $("none").textContent = `Nothing here for “${$("find").value.trim()}”.`;
}
function showBig(phrase) {
  open = phrase;
  $("english").textContent = phrase[0];
  $("words").textContent = wordsOf(phrase);
  $("words").lang = tongue();
  $("note").textContent = phrase[3] ?? "";
  $("big").showModal();
}
/* The device speaks, so this works offline as well. Filipino voices aren't on every device. */
const voice = () => speechSynthesis.getVoices().find(({ lang }) => /^(fil|tl)/i.test(lang));
$("say").addEventListener("click", () => {
  if (!globalThis.speechSynthesis) return;
  speechSynthesis.cancel();
  const speech = new SpeechSynthesisUtterance(wordsOf(open));
  const own = voice();
  if (own) speech.voice = own;
  else $("note").textContent = "This device has no Filipino voice, so the accent will be off.";
  speech.lang = own?.lang ?? "fil-PH";
  speech.rate = 0.85;
  speechSynthesis.speak(speech);
});
$("say").hidden = !globalThis.speechSynthesis;
globalThis.speechSynthesis?.getVoices();
$("close").addEventListener("click", () => $("big").close());
$("big").addEventListener("close", () => globalThis.speechSynthesis?.cancel());
$("big").addEventListener("click", (event) => {
  if ("closedBy" in $("big") || event.target !== $("big")) return;
  const box = $("big").getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) $("big").close();
});
$("find").addEventListener("input", render);
for (const input of document.querySelectorAll("[name=tongue]")) input.addEventListener("change", render);
render();

/* Offline */
let isSaved = false;
function say() {
  if (!("serviceWorker" in navigator)) $("state").textContent = "This browser can’t save the page for offline use.";
  else if (!isSaved) $("state").textContent = "Saving for offline use";
  else $("state").textContent = navigator.onLine ? "Saved on this device. It opens without a connection." : "You’re offline. Everything here still works.";
}
addEventListener("online", say);
addEventListener("offline", say);
say();
if ("serviceWorker" in navigator) {
  const hadOne = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register("./sw.js").then((registration) => {
    // A new version waits until you ask, so the page never changes under your hands
    const offer = () => {
      if (!registration.waiting || !navigator.serviceWorker.controller) return;
      $("update").hidden = false;
      $("update").onclick = () => registration.waiting.postMessage("use");
    };
    offer();
    registration.addEventListener("updatefound", () => registration.installing?.addEventListener("statechange", offer));
    return navigator.serviceWorker.ready;
  }).then(() => {
    isSaved = true;
    say();
  }).catch(() => ($("state").textContent = "Couldn’t save the page for offline use."));
  navigator.serviceWorker.addEventListener("controllerchange", () => hadOne && location.reload());
}
