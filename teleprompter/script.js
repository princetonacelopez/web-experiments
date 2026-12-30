import { follow, plain } from "./follow.js";
const $ = (id) => document.getElementById(id);
const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const FIRST = `Good evening, and thank you all for coming.

When my grandmother opened this bakery, she had one oven, two trays and a radio that only got one station. She said bread doesn’t care what is playing.

Forty years later the oven is new, the trays are new, and the radio is still on that station.

Tonight we are opening the second shop. It is across the river, next to the school, and yes, it will open at five in the morning.

So please eat something, take a loaf home, and if you see my grandmother, don’t tell her about the new radio.

Thank you.`;
const glass = $("glass"), words = $("words");
let text = FIRST, spans = [], heard = [], at = 0, mode = "", recognition = null, frame = 0;
try {
  text = localStorage.getItem("teleprompter") || FIRST;
} catch { /* Storage can be blocked, and the first script still works */ }

function lay() {
  words.replaceChildren();
  spans = [];
  for (const [i, part] of text.trim().split(/\n\s*\n/).entries()) {
    if (i) words.append(Object.assign(document.createElement("span"), { className: "gap" }));
    for (const word of part.split(/\s+/)) {
      const span = Object.assign(document.createElement("span"), { textContent: word, className: "word" });
      spans.push(span);
      words.append(span, " ");
    }
  }
  heard = spans.map((span) => plain(span.textContent));
  move(0, true);
}

/* The current word sits a third of the way down, close to the camera */
let target = 0, top = 0, glide = 0;
function move(to, now = false) {
  at = Math.min(spans.length, Math.max(0, to));
  spans.forEach((span, i) => {
    span.classList.toggle("is-said", i < at);
    span.classList.toggle("is-next", i === at);
  });
  const span = spans[Math.min(at, spans.length - 1)];
  target = span ? span.offsetTop - glass.clientHeight * 0.3 : 0;
  if (now || calm.matches) {
    cancelAnimationFrame(glide);
    glide = 0;
    glass.scrollTop = top = target;
  } else if (!glide) {
    top = glass.scrollTop;
    let last = performance.now();
    const tick = (time) => {
      top += (target - top) * (1 - Math.exp(-(time - last) / 260));
      last = time;
      glass.scrollTop = top;
      glide = Math.abs(target - top) > 0.5 ? requestAnimationFrame(tick) : 0;
    };
    glide = requestAnimationFrame(tick);
  }
  if (at === spans.length && mode) {
    halt();
    $("said").textContent = "That’s the end of the script";
  }
}

function halt() {
  mode = "";
  cancelAnimationFrame(frame);
  const old = recognition;
  recognition = null;
  old?.abort();
  $("listen").textContent = "Follow my voice";
  $("roll").textContent = "Roll at a steady pace";
}

/* Following a voice */
const PROBLEMS = {
  "not-allowed": "The microphone is blocked for this page. The steady pace still works.",
  "service-not-allowed": "Speech recognition is switched off in this browser. The steady pace still works.",
  "audio-capture": "No microphone was found. The steady pace still works.",
  network: "The browser couldn’t reach its speech service. The steady pace still works.",
  "language-not-supported": "This browser can’t recognise English yet. The steady pace still works.",
};
async function listen() {
  if (at === spans.length) move(0);
  mode = "voice";
  $("listen").textContent = "Stop following";
  $("said").textContent = "Waiting for the microphone";
  // Keep the sound on this device when the browser can
  const local = await Recognition.available?.({ langs: ["en-US"], processLocally: true }).catch(() => "") === "available";
  if (mode !== "voice") return;
  const start = () => {
    const mine = recognition = new Recognition();
    mine.lang = "en-US";
    mine.continuous = true;
    mine.interimResults = true;
    if (local) mine.processLocally = true;
    let base = at; // Where the script was when the current sentence began
    mine.onstart = () => $("said").textContent = `Listening. ${local ? "Your voice stays on this device." : "Your browser may send the sound to its own speech service."}`;
    mine.onresult = (event) => {
      if (mine !== recognition) return;
      const latest = event.results[event.results.length - 1];
      const to = follow(heard, latest[0].transcript, base, at);
      if (to > at) move(to);
      if (latest.isFinal) base = at;
    };
    mine.onerror = ({ error }) => {
      if (mine !== recognition || !PROBLEMS[error]) return; // Silence is not a problem, onend starts again
      halt();
      $("said").textContent = PROBLEMS[error];
    };
    // Browsers stop listening after a pause, so start again while following
    mine.onend = () => mine === recognition && setTimeout(() => mine === recognition && start(), 200);
    try {
      mine.start();
    } catch {
      halt();
      $("said").textContent = "Speech recognition didn’t start. The steady pace still works.";
    }
  };
  start();
}
$("listen").addEventListener("click", () => {
  if (mode === "voice") {
    halt();
    $("said").textContent = "Stopped";
    return;
  }
  halt();
  listen();
});
if (!Recognition) {
  $("listen").hidden = true;
  $("roll").classList.add("button--main");
  $("said").textContent = "This browser can’t recognise speech, so the script rolls at the pace you choose.";
}

/* A steady pace, with a breath after each sentence */
function roll() {
  if (at === spans.length) move(0);
  mode = "roll";
  $("roll").textContent = "Stop rolling";
  $("said").textContent = "";
  let last = performance.now(), wait = 0;
  const tick = (now) => {
    if (mode !== "roll") return;
    frame = requestAnimationFrame(tick);
    wait += Math.min(200, now - last);
    last = now;
    const beat = 60000 / $("pace").valueAsNumber, word = spans[at - 1]?.textContent ?? "";
    if (wait < beat * (/[.!?]$/.test(word) ? 2.2 : /,$/.test(word) ? 1.4 : 0.9)) return;
    wait = 0;
    move(at + 1);
  };
  frame = requestAnimationFrame(tick);
}
$("roll").addEventListener("click", () => {
  const was = mode;
  halt();
  if (was !== "roll") roll();
});

/* Moving by hand */
$("top").addEventListener("click", () => {
  move(0);
  $("said").textContent = mode ? $("said").textContent : "At the top";
});
words.addEventListener("click", (event) => {
  const i = spans.indexOf(event.target);
  if (i >= 0) move(i);
});
glass.addEventListener("keydown", (event) => {
  const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (by) move(at + by);
  else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    const down = event.key === "ArrowDown" ? 1 : -1, from = spans[Math.min(at, spans.length - 1)].offsetTop;
    let i = Math.min(at, spans.length - 1);
    while (spans[i] && spans[i].offsetTop === from) i += down;
    if (down < 0 && spans[i]) while (spans[i - 1]?.offsetTop === spans[i].offsetTop) i--;
    move(Math.min(spans.length - 1, i));
  } else if (event.key === "Home") move(0);
  else if (event.key === " ") $("roll").click();
  else return;
  event.preventDefault();
  if (event.key !== " ") $("said").textContent = spans[at] ? `Next word: ${spans[at].textContent}` : "End";
});
$("pace").addEventListener("input", () => $("pace-now").value = $("pace").value);
$("flip").addEventListener("change", () => glass.classList.toggle("is-flipped", $("flip").checked));

/* Editing */
$("write").addEventListener("click", () => {
  const isOpen = $("edit").hidden;
  halt();
  $("edit").hidden = !isOpen;
  glass.hidden = isOpen;
  $("write").setAttribute("aria-expanded", isOpen);
  $("write").textContent = isOpen ? "Use this script" : "Edit script";
  for (const id of ["listen", "roll", "top"]) $(id).disabled = isOpen;
  if (isOpen) {
    $("script").value = text;
    $("script").focus();
    return;
  }
  text = $("script").value.trim() || FIRST;
  try {
    localStorage.setItem("teleprompter", text);
  } catch { /* It lasts until the page closes */ }
  lay();
});
new ResizeObserver(() => glass.hidden || move(at, true)).observe(glass);
lay();
document.fonts?.ready.then(() => move(at, true));
