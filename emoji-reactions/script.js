import { pick as photo } from "../shared/pexels.js";

const $ = (id) => document.getElementById(id);
const chat = $("chat"), tray = $("tray"), any = $("any");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const names = new Intl.ListFormat("en", { type: "conjunction" });
const QUICK = [["👍", "Thumbs up"], ["❤️", "Heart"], ["😂", "Laughing"], ["😮", "Surprised"], ["🙏", "Thank you"], ["🥭", "Mango"]];
const messages = [
  { who: "Ana", text: "Jeep leaves Tanay at 4:30. Bring a headlamp.", got: { "👍": ["Ben", "Tess"] } },
  { who: "Ben", text: "4:30 in the morning??", got: { "😂": ["Ana", "Tess", "Mila"] } },
  { who: "You", text: "I’ll bring breakfast. Pandesal and too many mangoes.", got: { "🥭": ["Ana"], "❤️": ["Tess", "Mila"] } },
  { who: "Tess", text: "Same spot as last year. We’ll make it for sunrise.", image: "taal", got: {} },
];
let open = null; // The message the tray belongs to

const make = (tag, props = {}, ...children) => {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
};
const nameOf = (emoji) => QUICK.find(([e]) => e === emoji)?.[1] ?? emoji;

for (const message of messages) {
  const bubble = make("div", { className: "bubble" });
  if (message.image) {
    const [{ src, alt, width, height }] = photo(message.image);
    // A wide crop of a tall photo
    bubble.append(Object.assign(make("img", { src, alt, width, height }), { style: "aspect-ratio:4/3;object-fit:cover" }));
  }
  bubble.append(message.text);
  const react = make("button", { type: "button", className: "react", ariaLabel: `React to ${message.who === "You" ? "your message" : message.who}` });
  react.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.300 10.500a8.500 8.500 0 1 1-6.800-6.800M8.500 14.200a4.300 4.300 0 0 0 7 0M9 9.500v.6M15 9.500v.6M19 2.500v5M16.500 5h5"/></svg>';
  react.ariaExpanded = "false";
  const chips = make("div", { className: "chips" });
  const item = make("li", { className: "message" }, make("span", { className: "who", textContent: message.who }), make("div", { className: "line" }, bubble, react), chips);
  item.classList.toggle("is-mine", message.who === "You");
  Object.assign(message, { item, bubble, react, chips });
  react.addEventListener("click", () => open === message ? close() : show(message, true));
  holdToReact(message);
  chat.append(item);
  drawChips(message);
}

function drawChips(message) {
  const old = new Map([...message.chips.children].map((chip) => [chip.dataset.emoji, chip]));
  for (const [emoji, people] of Object.entries(message.got)) {
    let chip = old.get(emoji);
    old.delete(emoji);
    if (!chip) {
      chip = make("button", { type: "button", className: "chip" }, make("i", { textContent: emoji }), make("span"));
      chip.dataset.emoji = emoji;
      chip.addEventListener("click", () => toggle(message, emoji, chip));
      message.chips.append(chip);
    }
    chip.lastChild.textContent = people.length;
    const mine = people.includes("You");
    chip.ariaPressed = String(mine);
    const list = names.format([...people.filter((name) => name !== "You"), ...(mine ? ["you"] : [])]);
    chip.title = list;
    chip.ariaLabel = `${nameOf(emoji)}, ${list}`;
  }
  for (const chip of old.values()) {
    // Keep the keyboard's place when the last reaction goes
    if (chip === document.activeElement) message.react.focus();
    chip.remove();
  }
}

function toggle(message, emoji, from) {
  const people = message.got[emoji] ??= [];
  const at = people.indexOf("You");
  if (at < 0) people.push("You");
  else people.splice(at, 1);
  if (!people.length) delete message.got[emoji];
  const start = from.getBoundingClientRect();
  drawChips(message);
  $("said").textContent = at < 0 ? `${nameOf(emoji)} added` : `${nameOf(emoji)} removed`;
  const chip = [...message.chips.children].find((item) => item.dataset.emoji === emoji);
  if (at < 0) land(emoji, start, chip, from !== chip);
}

/** Throw the emoji from the tray to its chip, then burst. */
async function land(emoji, start, chip, flies) {
  if (calm.matches) return;
  const target = chip.firstChild.getBoundingClientRect();
  const to = [target.x + target.width / 2, target.y + target.height / 2];
  const spawn = () => {
    const copy = make("span", { className: "fly", textContent: emoji, ariaHidden: "true" });
    document.body.append(copy);
    return copy;
  };
  const place = (x, y, scale, turn = 0) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale}) rotate(${turn}deg)`;
  if (flies) {
    const from = [start.x + start.width / 2, start.y + start.height / 2];
    const copy = spawn();
    chip.firstChild.style.opacity = 0;
    const top = Math.min(from[1], to[1]) - 46;
    await copy.animate([
      { transform: place(...from, 1.4), easing: "cubic-bezier(.3,0,.6,1)" },
      { transform: place((from[0] + to[0]) / 2, top, 1.7, to[0] < from[0] ? -18 : 18), offset: 0.5, easing: "cubic-bezier(.4,0,.9,.6)" },
      { transform: place(...to, 0.6) },
    ], 460).finished;
    copy.remove();
    chip.firstChild.style.opacity = "";
  }
  chip.animate([{ scale: 1 }, { scale: 1.28, offset: 0.3 }, { scale: 0.94, offset: 0.65 }, { scale: 1 }], { duration: 380, easing: "ease-out" });
  for (let i = 0; i < 9; i++) {
    const copy = spawn();
    const angle = -Math.PI / 2 + (i / 8 - 0.5) * 2.5, far = 46 + Math.random() * 44;
    const x = to[0] + Math.cos(angle) * far, y = to[1] + Math.sin(angle) * far;
    copy.animate([
      { transform: place(...to, 0.2), opacity: 1, easing: "cubic-bezier(.1,.7,.4,1)" },
      { transform: place(x, y, 0.55 + Math.random() * 0.25, (Math.random() - 0.5) * 90), opacity: 1, offset: 0.5, easing: "ease-in" },
      { transform: place(x + (x - to[0]) * 0.2, y + 54, 0.3, (Math.random() - 0.5) * 160), opacity: 0 },
    ], 750 + Math.random() * 250).finished.then(() => copy.remove());
  }
}

/* The tray */
for (const [emoji, name] of QUICK) {
  const button = make("button", { type: "button", className: "pick", ariaLabel: name, tabIndex: -1 }, make("span", { textContent: emoji }));
  button.dataset.emoji = emoji;
  button.addEventListener("click", () => choose(emoji, button));
  $("picks").append(button);
}
const picks = [...$("picks").children];

function show(message, focuses) {
  close();
  open = message;
  message.item.classList.add("is-open");
  message.react.ariaExpanded = "true";
  tray.showPopover();
  for (const button of picks) {
    button.ariaPressed = String(Boolean(message.got[button.dataset.emoji]?.includes("You")));
    button.tabIndex = -1;
  }
  picks[0].tabIndex = 0;
  const bubble = message.bubble.getBoundingClientRect(), size = [tray.offsetWidth, tray.offsetHeight];
  const wanted = message.item.classList.contains("is-mine") ? bubble.right - size[0] : bubble.left;
  const left = Math.max(8, Math.min(document.documentElement.clientWidth - size[0] - 8, wanted));
  const above = bubble.top - size[1] - 8;
  tray.style.left = `${left}px`;
  tray.style.top = `${above > 8 ? above : bubble.bottom + 8}px`;
  if (focuses) picks[0].focus({ preventScroll: true });
  if (calm.matches) return;
  tray.animate([{ opacity: 0, scale: 0.8, translate: "0 8px" }, { opacity: 1, scale: 1, translate: "0 0" }], { duration: 220, easing: "cubic-bezier(.22,1,.36,1)" });
  picks.forEach((button, i) => button.animate([{ scale: 0.3, translate: "0 14px" }, { scale: 1.12, translate: "0 -3px", offset: 0.6 }, { scale: 1, translate: "0 0" }], { duration: 340, delay: i * 28, fill: "backwards", easing: "ease-out" }));
}

function close(returns) {
  if (!open) return;
  const { item, react } = open;
  item.classList.remove("is-open");
  react.ariaExpanded = "false";
  open = null;
  tray.hidePopover();
  any.value = "";
  any.removeAttribute("aria-invalid");
  if (returns) react.focus();
}

function choose(emoji, from) {
  const message = open;
  const inside = tray.contains(document.activeElement);
  // Measured before the tray closes
  const box = from.getBoundingClientRect();
  close(inside);
  toggle(message, emoji, { getBoundingClientRect: () => box });
}

tray.addEventListener("keydown", (event) => {
  if (event.key === "Escape") return close(true);
  const at = picks.indexOf(document.activeElement);
  const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: picks.length - 1 }[event.key];
  if (at < 0 || next === undefined) return;
  event.preventDefault();
  picks[at].tabIndex = -1;
  const target = picks[(next + picks.length) % picks.length];
  target.tabIndex = 0;
  target.focus();
});
tray.addEventListener("focusout", (event) => {
  if (event.relatedTarget && !tray.contains(event.relatedTarget) && event.relatedTarget !== open?.react) close();
});
document.addEventListener("pointerdown", (event) => {
  if (open && !event.target.closest("#tray, .react")) close();
});
addEventListener("scroll", () => close(), { passive: true });
addEventListener("resize", () => {
  if (document.activeElement !== any) close(); // A phone keyboard also resizes the page
});

const EMOJI = (() => {
  try {
    return new RegExp("^\\p{RGI_Emoji}$", "v");
  } catch {
    return /^\p{Extended_Pictographic}[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f]*$/u;
  }
})();
$("other").addEventListener("submit", (event) => {
  event.preventDefault();
  const emoji = any.value.trim();
  if (EMOJI.test(emoji)) return choose(emoji, any);
  any.ariaInvalid = "true";
  $("said").textContent = "Type one emoji";
});
any.addEventListener("input", () => {
  any.removeAttribute("aria-invalid");
  if (EMOJI.test(any.value.trim())) $("other").requestSubmit();
});

/** Hold a message, slide to an emoji and let go. A short tap does nothing. */
function holdToReact(message) {
  const { bubble } = message;
  let timer, start, sliding = false, near = null;
  const mark = (button) => {
    near?.classList.remove("is-near");
    near = button;
    near?.classList.add("is-near");
  };
  const stop = () => {
    clearTimeout(timer);
    bubble.classList.remove("is-held");
    sliding = false;
    mark(null);
  };
  bubble.addEventListener("pointerdown", (event) => {
    if (event.button || !event.isPrimary) return;
    start = [event.clientX, event.clientY];
    bubble.classList.add("is-held");
    timer = setTimeout(() => {
      bubble.classList.remove("is-held");
      sliding = true;
      getSelection().removeAllRanges();
      show(message);
      navigator.vibrate?.(12);
    }, 380);
  });
  addEventListener("pointermove", (event) => {
    if (!start) return;
    if (sliding) mark(document.elementFromPoint(event.clientX, event.clientY)?.closest(".pick") ?? null);
    else if (Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 8) stop();
  });
  addEventListener("pointerup", () => {
    if (!start) return;
    start = null;
    const chosen = near;
    stop();
    if (chosen) choose(chosen.dataset.emoji, chosen);
  });
  addEventListener("pointercancel", () => {
    start = null;
    stop();
  });
  // Once the tray is open the finger is choosing, not scrolling
  bubble.addEventListener("touchmove", (event) => sliding && event.preventDefault(), { passive: false });
  bubble.addEventListener("contextmenu", (event) => (start || sliding) && event.preventDefault());
}
