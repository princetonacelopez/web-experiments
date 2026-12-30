import { clips, pick } from "../shared/pexels.js";

const deck = document.getElementById("deck");
const status = document.getElementById("status");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const PHOTO = 5;
const story = (id, words, isClip = true) => ({ photo: pick(id)[0], clip: isClip && clips[id], words });
const PEOPLE = [
  { name: "Mila", stories: [story("orchid", "Six months of waiting, then all at once", false), story("palms", "Windy enough to leave the washing in"), story("dandelion", "Found one the kids hadn’t blown yet", false)] },
  { name: "Paolo", stories: [story("el-nido", "Day two. Nobody has asked about the time."), story("reef", "The deep part is colder than it looks"), story("sunset", "Last boat back")] },
  { name: "Tess", stories: [story("jeepney", "Two rides and a short walk"), story("market", "Early, before it gets loud", false), story("taal", "Worth the fog")] },
];
const PLAY = '<path d="M7 4.5v15l12-7.5z"/>';
const PAUSE = '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>';
let person = 1;
let isPaused = still.matches;
let isHeld = false;
let shownAt = 0; // Seconds the current photo has been seen
let last = 0;

for (const who of PEOPLE) {
  who.at = 0;
  const card = document.createElement("section");
  card.className = "card";
  card.setAttribute("aria-label", `Stories by ${who.name}`);
  card.innerHTML = `<div class="media"></div><div class="shade"></div>
    <div class="bars" aria-hidden="true">${who.stories.map(() => "<i></i>").join("")}</div>
    <div class="who"><h2>${who.name}</h2><button type="button" class="pause"><svg viewBox="0 0 24 24" aria-hidden="true"></svg></button></div>
    <button type="button" class="tap" aria-label="Previous story"></button><button type="button" class="tap" aria-label="Next story"></button>
    <p class="words"></p>
    <button type="button" class="like" aria-label="Like" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5 4.6 13a4.8 4.8 0 0 1 6.8-6.8l.6.6.6-.6a4.8 4.8 0 0 1 6.8 6.8z"/></svg></button>
    <button type="button" class="jump">${who.name}</button>`;
  who.card = card;
  const [back, next] = card.querySelectorAll(".tap");
  back.addEventListener("click", () => wasGesture || step(-1));
  next.addEventListener("click", () => wasGesture || step(1));
  card.querySelector(".pause").addEventListener("click", () => pause(!isPaused));
  card.querySelector(".jump").addEventListener("click", () => {
    go(PEOPLE.indexOf(who));
    card.querySelector(".tap + .tap").focus({ preventScroll: true });
  });
  card.querySelector(".like").addEventListener("click", ({ currentTarget }) => {
    const item = who.stories[who.at];
    item.isLiked = !item.isLiked;
    currentTarget.ariaPressed = String(item.isLiked);
    if (item.isLiked && !still.matches) currentTarget.firstChild.animate({ scale: [0.6, 1.3, 1] }, { duration: 380, easing: "ease-out" });
  });
  deck.append(card);
}

const now = () => PEOPLE[person].stories[PEOPLE[person].at];
const video = () => PEOPLE[person].card.querySelector("video");
/** Puts the right picture on a card. Only the open card gets a video. */
function fill(who, isOpen) {
  const item = who.stories[who.at];
  const media = who.card.querySelector(".media");
  const key = `${item.photo.id} ${isOpen}`;
  if (media.dataset.key === key) return;
  media.dataset.key = key;
  media.innerHTML = `<img src="${item.photo.src}" alt="${item.photo.alt}">${isOpen && item.clip ? `<video src="${item.clip}" muted playsinline preload="auto" aria-hidden="true" tabindex="-1"></video>` : ""}`;
  who.card.querySelector(".words").textContent = item.words;
  who.card.querySelector(".like").ariaPressed = String(Boolean(item.isLiked));
}
function render() {
  shownAt = 0;
  PEOPLE.forEach((who, i) => {
    who.card.style.setProperty("--from", i - person);
    who.card.classList.toggle("is-current", i === person);
    fill(who, i === person);
    who.card.querySelectorAll(".bars i").forEach((bar, k) => bar.style.setProperty("--done", k < who.at ? 1 : 0));
  });
  const clip = video();
  if (clip) clip.currentTime = 0;
  sync();
  status.textContent = `${PEOPLE[person].name}, story ${PEOPLE[person].at + 1} of ${PEOPLE[person].stories.length}. ${now().photo.alt} ${now().words}`;
}
function go(to) {
  if (!PEOPLE[to]) return false;
  person = to;
  render();
  return true;
}
function step(by) {
  const who = PEOPLE[person];
  if (who.stories[who.at + by]) {
    who.at += by;
    return render();
  }
  if (go(person + by)) return;
  // At either end the story starts over and waits
  if (by > 0) pause(true);
  else render();
}
function pause(next) {
  isPaused = next;
  sync();
}
function sync() {
  const stop = isPaused || isHeld || document.hidden;
  const clip = video();
  if (stop) clip?.pause();
  else clip?.play().catch(() => {});
  for (const { card } of PEOPLE) {
    const button = card.querySelector(".pause");
    button.ariaLabel = isPaused ? "Play" : "Pause";
    button.firstChild.innerHTML = isPaused ? PLAY : PAUSE;
  }
}
function tick(time) {
  const passed = Math.min(0.1, (time - last) / 1000);
  last = time;
  const clip = video();
  if (!isPaused && !isHeld) shownAt += passed;
  // A clip sets its own pace. If it can't play, its photo stays up like any other.
  const isClip = clip?.duration > 0 && !clip.error;
  const done = isClip ? clip.currentTime / clip.duration : shownAt / PHOTO;
  PEOPLE[person].card.querySelectorAll(".bars i")[PEOPLE[person].at].style.setProperty("--done", Math.min(1, done).toFixed(4));
  if (!isPaused && !isHeld && (isClip ? clip.ended : done >= 1)) step(1);
  requestAnimationFrame(tick);
}

/* Hold to stop, swipe to change person. A quick tap falls through to the two halves. */
let hold = null;
let wasGesture = false;
deck.addEventListener("pointerdown", (event) => {
  wasGesture = false;
  if (event.button || !event.target.closest(".tap")) return;
  hold = { x: event.clientX, id: event.pointerId, dx: 0, timer: setTimeout(() => {
    wasGesture = true;
    held(true);
  }, 220) };
});
function held(next) {
  isHeld = next;
  deck.classList.toggle("is-held", next);
  sync();
}
addEventListener("pointermove", (event) => {
  if (hold?.id !== event.pointerId) return;
  hold.dx = event.clientX - hold.x;
  if (Math.abs(hold.dx) < 10 && !hold.isSwipe) return;
  hold.isSwipe = wasGesture = true;
  clearTimeout(hold.timer);
  deck.classList.add("is-dragging");
  const isEnd = !PEOPLE[person - Math.sign(hold.dx)];
  deck.style.setProperty("--drag", `${hold.dx * (isEnd ? 0.25 : 1)}px`);
});
for (const type of ["pointerup", "pointercancel"]) {
  addEventListener(type, (event) => {
    if (hold?.id !== event.pointerId) return;
    clearTimeout(hold.timer);
    const { dx, isSwipe } = hold;
    hold = null;
    deck.classList.remove("is-dragging");
    deck.style.removeProperty("--drag");
    if (isHeld) held(false);
    if (isSwipe && Math.abs(dx) > 60) go(person - Math.sign(dx));
  });
}
deck.addEventListener("contextmenu", (event) => hold && event.preventDefault());
addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (by) event.shiftKey ? go(person + by) : step(by);
  else if (event.key === " " && !event.target.closest("button")) {
    event.preventDefault();
    pause(!isPaused);
  }
});
document.addEventListener("visibilitychange", sync);
render();
requestAnimationFrame((time) => tick((last = time)));
