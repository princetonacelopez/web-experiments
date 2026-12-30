const $ = (id) => document.getElementById(id);
const NAMES = ["Bottom button", "Right button", "Left button", "Top button", "Left shoulder", "Right shoulder", "Left trigger", "Right trigger", "Back", "Start", "Left stick press", "Right stick press", "Up", "Down", "Left", "Right", "Home"];
const REACH = 26;
const STICKS = [{ x: 218, y: 268, name: "Left stick" }, { x: 422, y: 268, name: "Right stick" }];
const round = (i, x, y, text, r = 23) => `<g class="press" data-button="${i}"><circle class="face" cx="${x}" cy="${y}" r="${r}"/><text x="${x}" y="${y}">${text}</text></g>`;
const plate = (i, d, extra = "") => `<g class="press" data-button="${i}"><path class="face" d="${d}"/>${extra}</g>`;
$("pad").innerHTML = `
  ${plate(6, "M112 62v-22q0-30 44-30 42 0 42 30v22Z", '<clipPath id="clip-6"><path d="M112 62v-22q0-30 44-30 42 0 42 30v22Z"/></clipPath><rect class="level" data-level="6" clip-path="url(#clip-6)" x="112" y="10" width="86" height="0"/>')}
  ${plate(7, "M442 62v-22q0-30 42-30 44 0 44 30v22Z", '<clipPath id="clip-7"><path d="M442 62v-22q0-30 42-30 44 0 44 30v22Z"/></clipPath><rect class="level" data-level="7" clip-path="url(#clip-7)" x="442" y="10" width="86" height="0"/>')}
  ${plate(4, "M92 94q6-24 34-24h74q14 0 14 14v14H92Z")}${plate(5, "M548 94q-6-24-34-24h-74q-14 0-14 14v14h122Z")}
  <path class="shell-shape" d="M140 88h360c64 0 88 44 104 116 14 64 26 148 6 184-16 28-54 26-78-4-24-32-42-62-82-62H190c-40 0-58 30-82 62-24 30-62 32-78 4-20-36-8-120 6-184C52 132 76 88 140 88Z"/>
  <g transform="translate(136 178)"><path class="well" d="M-22-62h44v40h40v44h-40v40h-44v-40h-40v-44h40Z"/>
    ${plate(12, "M-17-57h34v32l-17 14-17-14Z")}${plate(13, "M-17 57h34v-32l-17-14-17 14Z")}${plate(14, "M-57-17v34h32l14-17-14-17Z")}${plate(15, "M57-17v34h-32l-14-17 14-17Z")}</g>
  ${round(3, 504, 134, "4")}${round(2, 460, 178, "3")}${round(1, 548, 178, "2")}${round(0, 504, 222, "1")}
  ${plate(8, "M252 140h30q8 0 8 9t-8 9h-30q-8 0-8-9t8-9Z")}${plate(9, "M358 140h30q8 0 8 9t-8 9h-30q-8 0-8-9t8-9Z")}${round(16, 320, 190, "", 19)}
  ${STICKS.map(({ x, y }, i) => `<circle class="well" cx="${x}" cy="${y}" r="56"/><g class="stick" data-stick="${i}"><circle class="cap" cx="${x}" cy="${y}" r="36"/><circle class="top" cx="${x}" cy="${y}" r="25"/></g>`).join("")}`;

const presses = [...document.querySelectorAll(".press")].map((el) => ({ el, index: Number(el.dataset.button) }));
const sticks = [...document.querySelectorAll(".stick")];
/** What the drawing itself is being told by a pointer or the keyboard. */
const hand = { buttons: new Set(), sticks: [null, null], keys: new Set() };
const button = (el, label) => {
  el.setAttribute("role", "button");
  el.setAttribute("tabindex", "0");
  el.setAttribute("aria-label", label);
};

for (const { el, index } of presses) {
  button(el, NAMES[index]);
  el.addEventListener("pointerdown", (event) => {
    // Let the finger slide off without losing the release
    el.setPointerCapture(event.pointerId);
    hand.buttons.add(index);
    wake();
  });
  for (const type of ["pointerup", "pointercancel"]) el.addEventListener(type, () => hand.buttons.delete(index));
  el.addEventListener("keydown", (event) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    hand.buttons.add(index);
    wake();
  });
  el.addEventListener("keyup", () => hand.buttons.delete(index));
  el.addEventListener("blur", () => hand.buttons.delete(index));
}
sticks.forEach((el, i) => {
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", `${STICKS[i].name}. ${i ? "Arrow keys" : "W A S D"} move it.`);
  let from = null;
  el.addEventListener("pointerdown", (event) => {
    from = { x: event.clientX, y: event.clientY };
    el.setPointerCapture(event.pointerId);
    hand.sticks[i] = [0, 0];
    wake();
  });
  el.addEventListener("pointermove", (event) => {
    if (!from) return;
    const scale = $("pad").getBoundingClientRect().width / 640;
    const x = (event.clientX - from.x) / scale / REACH;
    const y = (event.clientY - from.y) / scale / REACH;
    const far = Math.max(1, Math.hypot(x, y));
    hand.sticks[i] = [x / far, y / far];
  });
  for (const type of ["pointerup", "pointercancel"]) {
    el.addEventListener(type, () => {
      from = null;
      hand.sticks[i] = null;
    });
  }
});
const MOVES = { KeyA: [0, 0, -1], KeyD: [0, 0, 1], KeyW: [0, 1, -1], KeyS: [0, 1, 1], ArrowLeft: [1, 0, -1], ArrowRight: [1, 0, 1], ArrowUp: [1, 1, -1], ArrowDown: [1, 1, 1] };
const PRESSES = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };
addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || !(event.code in MOVES || event.code in PRESSES)) return;
  if (event.code.startsWith("Arrow")) event.preventDefault();
  hand.keys.add(event.code);
  wake();
});
addEventListener("keyup", (event) => hand.keys.delete(event.code));
addEventListener("blur", () => hand.keys.clear());

const pads = () => [...(navigator.getGamepads?.() ?? [])].filter((pad) => pad?.connected);
let active = null;
let frame = 0;
let shown = "";
const rest = [null, null];
function read() {
  // The controller used last wins when there are several
  const all = pads();
  active = all.reduce((best, pad) => (!best || pad.timestamp > best.timestamp ? pad : best), null);
  const values = Array.from({ length: 17 }, (_, i) => active?.buttons[i]?.value || Number(active?.buttons[i]?.pressed ?? 0));
  const axes = [0, 1].map((i) => [active?.axes[i * 2] ?? 0, active?.axes[i * 2 + 1] ?? 0]);
  for (const index of hand.buttons) values[index] = 1;
  for (const code of hand.keys) {
    if (code in PRESSES) values[PRESSES[code]] = 1;
    else axes[MOVES[code][0]][MOVES[code][1]] = MOVES[code][2];
  }
  hand.sticks.forEach((value, i) => value && (axes[i] = value));
  return { values, axes };
}
function draw(now) {
  const { values, axes } = read();
  for (const { el, index } of presses) {
    const isTrigger = index === 6 || index === 7;
    el.classList.toggle("is-on", !isTrigger && values[index] > 0.1);
    if (isTrigger) el.querySelector("[data-level]").setAttribute("height", values[index] * 52);
  }
  const words = values.flatMap((value, i) => (value > 0.1 ? [i === 6 || i === 7 ? `${NAMES[i]} ${Math.round(value * 100)}%` : NAMES[i]] : []));
  axes.forEach(([x, y], i) => {
    sticks[i].setAttribute("transform", `translate(${(x * REACH).toFixed(1)} ${(y * REACH).toFixed(1)})`);
    const far = Math.min(1, Math.hypot(x, y));
    sticks[i].classList.toggle("is-on", far > 0.15 || values[10 + i] > 0.1);
    if (far > 0.15) words.push(`${STICKS[i].name} ${Math.round(far * 100)}% ${way(x, y)}`);
    if (active && !hand.sticks[i] && !hand.keys.size) watchRest(i, x, y, far, now);
  });
  const text = words.join(", ") || "Nothing pressed";
  if (text !== shown) $("now").textContent = shown = text;
  const isBusy = active || hand.buttons.size || hand.keys.size || hand.sticks.some(Boolean);
  frame = isBusy && !document.hidden ? requestAnimationFrame(draw) : 0;
}
const way = (x, y) => ["right", "down right", "down", "down left", "left", "up left", "up", "up right"][(Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8];
/** A stick that stays in one place a little off the middle is drifting, not held. */
function watchRest(i, x, y, far, now) {
  const last = rest[i];
  if (!last || Math.hypot(x - last.x, y - last.y) > 0.015) {
    rest[i] = { x, y, since: now, said: null };
    return;
  }
  if (now - last.since < 1500 || last.said) return;
  last.said = true;
  const isOff = far > 0.05 && far < 0.3;
  drift[i] = isOff ? `${STICKS[i].name} rests ${Math.round(far * 100)}% ${way(x, y)}, so it is drifting.` : far <= 0.05 ? `${STICKS[i].name} rests in the middle.` : drift[i];
  $("drift").textContent = drift.filter(Boolean).join(" ");
}
const drift = [null, null];
function wake() {
  if (!frame) frame = requestAnimationFrame(draw);
}
document.addEventListener("visibilitychange", wake);

function list() {
  const all = pads();
  const canShake = all.some((pad) => pad.vibrationActuator);
  $("shake").disabled = !canShake;
  // Browsers add maker numbers in brackets, which nobody needs to read
  $("found").textContent = all.length ? `Connected: ${all.map((pad) => pad.id.replace(/\s*\(.*$/, "") || "Controller").join(" and ")}` : "Press any button on your controller, or try the drawing";
  if (!all.length) {
    drift.fill(null);
    $("drift").textContent = "";
  }
  wake();
}
addEventListener("gamepadconnected", list);
addEventListener("gamepaddisconnected", list);
$("shake").addEventListener("click", async () => {
  try {
    await (active ?? pads()[0]).vibrationActuator.playEffect("dual-rumble", { duration: 500, strongMagnitude: 0.8, weakMagnitude: 0.6 });
  } catch {
    $("drift").textContent = "This controller can’t shake here.";
  }
});
list();
