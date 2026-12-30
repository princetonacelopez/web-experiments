const $ = (id) => document.getElementById(id);
// Kept as variables, because the timer can move to another document
const timer = $("timer");
const dial = $("dial");
const start = $("start");
const less = $("less");
const more = $("more");
const reset = $("reset");
const clock = $("clock");
const ring = $("left");
const knob = $("knob");
const PAGE_TITLE = document.title;
const MAX = 60;

let minutes = 25;
let remaining = minutes * 60_000;
let endsAt = 0; // 0 while stopped
let tick = 0;
let audio = null;

const isFresh = () => !endsAt && remaining === minutes * 60_000;
const timeLeft = () => endsAt ? Math.max(0, endsAt - Date.now()) : remaining;

function render() {
  const left = timeLeft();
  const seconds = Math.ceil(left / 1000);
  const text = `${Math.floor(seconds / 60)}:${
    String(seconds % 60).padStart(2, "0")
  }`;
  clock.textContent = text;
  ring.style.strokeDasharray = `${left / 60_000} ${MAX}`;
  ring.style.opacity = left ? 1 : 0;
  knob.style.transform = `rotate(${minutes * 6}deg)`;
  const fresh = isFresh();
  dial.setAttribute("aria-valuenow", minutes);
  dial.setAttribute(
    "aria-valuetext",
    fresh ? `${minutes} ${minutes === 1 ? "minute" : "minutes"}` : `${text} left`,
  );
  dial.setAttribute("aria-disabled", String(!fresh));
  less.disabled = !fresh || minutes <= 1;
  more.disabled = !fresh || minutes >= MAX;
  reset.hidden = fresh;
  start.textContent = endsAt
    ? "Pause"
    : fresh
    ? "Start"
    : left
    ? "Continue"
    : "Start again";
  document.title = fresh ? PAGE_TITLE : `${text} | Focus timer`;
}

const say = (text) => ($("status").textContent = text);

function setMinutes(next) {
  if (!isFresh()) return;
  minutes = Math.max(1, Math.min(MAX, Math.round(next)));
  remaining = minutes * 60_000;
  render();
}

function toggle() {
  if (endsAt) {
    remaining = timeLeft();
    endsAt = 0;
    clearInterval(tick);
    say("Paused");
  } else {
    if (!remaining) remaining = minutes * 60_000;
    // Sound is only allowed after a press, so get it ready now
    audio ??= new AudioContext();
    audio.resume();
    endsAt = Date.now() + remaining;
    tick = setInterval(check, 200);
    say("Started");
  }
  render();
}

function check() {
  if (timeLeft() === 0) {
    clearInterval(tick);
    endsAt = 0;
    remaining = 0;
    chime();
    say(`${minutes} ${minutes === 1 ? "minute" : "minutes"} finished`);
  }
  render();
}

function chime() {
  [660, 880, 990].forEach((frequency, i) => {
    const at = audio.currentTime + i * 0.22;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(at);
    oscillator.stop(at + 1);
  });
}

start.addEventListener("click", toggle);
less.addEventListener("click", () => setMinutes(minutes - 1));
more.addEventListener("click", () => setMinutes(minutes + 1));
reset.addEventListener("click", () => {
  clearInterval(tick);
  endsAt = 0;
  remaining = minutes * 60_000;
  say(`Reset to ${minutes} minutes`);
  render();
  start.focus();
});

/* Dial */
let turning = null;
function turn(event) {
  const box = dial.getBoundingClientRect();
  const angle = Math.atan2(
    event.clientX - box.left - box.width / 2,
    box.top + box.height / 2 - event.clientY,
  );
  let next = Math.round((angle / (Math.PI * 2)) * MAX);
  if (next <= 0) next += MAX;
  // Stop at the top instead of jumping between 60 and 1
  if (turning.last > 45 && next < 15) next = MAX;
  else if (turning.last < 15 && next > 45) next = 1;
  turning.last = next;
  setMinutes(next);
}
dial.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || turning || !isFresh()) return;
  turning = { id: event.pointerId, last: 30 };
  dial.setPointerCapture(event.pointerId);
  turn(event);
});
dial.addEventListener("pointermove", (event) => {
  if (event.pointerId === turning?.id) turn(event);
});
for (const type of ["pointerup", "pointercancel"]) {
  dial.addEventListener(type, (event) => {
    if (event.pointerId === turning?.id) turning = null;
  });
}
let wheelSum = 0;
dial.addEventListener("wheel", (event) => {
  if (!isFresh()) return;
  event.preventDefault();
  wheelSum += event.deltaY;
  if (Math.abs(wheelSum) < 40) return;
  setMinutes(minutes - Math.sign(wheelSum));
  wheelSum = 0;
}, { passive: false });
dial.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const next = {
    ArrowRight: minutes + 1,
    ArrowUp: minutes + 1,
    ArrowLeft: minutes - 1,
    ArrowDown: minutes - 1,
    PageUp: minutes + 5,
    PageDown: minutes - 5,
    Home: 1,
    End: MAX,
  }[event.key];
  if (next !== undefined) setMinutes(next);
  else if (event.key === " " && !event.repeat) toggle();
  else return;
  event.preventDefault();
});

/* Floating window */
if ("documentPictureInPicture" in globalThis) {
  $("float").addEventListener("click", async () => {
    if (documentPictureInPicture.window) {
      documentPictureInPicture.window.close();
      return;
    }
    let floating;
    try {
      floating = await documentPictureInPicture.requestWindow({
        width: 300,
        height: 380,
      });
    } catch {
      $("float").hidden = true;
      $("float-note").hidden = false;
      return;
    }
    for (const link of document.querySelectorAll('link[rel="stylesheet"]')) {
      const copy = floating.document.createElement("link");
      copy.rel = "stylesheet";
      copy.href = link.href;
      floating.document.head.append(copy);
    }
    const root = floating.document.documentElement;
    root.lang = "en";
    if (document.documentElement.dataset.theme) {
      root.dataset.theme = document.documentElement.dataset.theme;
    }
    floating.document.title = "Focus timer";
    floating.document.body.className = "is-floating";
    floating.document.body.append(timer);
    $("away").hidden = false;
    $("float").textContent = "Bring it back";
    start.focus();
    floating.addEventListener("pagehide", () => {
      $("place").prepend(timer);
      $("away").hidden = true;
      $("float").textContent = "Float over other windows";
    });
  });
} else {
  $("float").hidden = true;
  $("float-note").hidden = false;
}

document.addEventListener("visibilitychange", render);
render();
