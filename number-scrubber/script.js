import { pick } from "../shared/pexels.js";
const $ = (id) => document.getElementById(id);
const tile = $("tile"), hand = $("hand"), form = $("fields");
tile.src = pick("surf")[0].src;

// name, unit, from, to, start, decimals, how much one pixel of dragging is worth
const FIELDS = {
  width: ["Width", "px", 40, 520, 340, 0, 1],
  height: ["Height", "px", 40, 440, 260, 0, 1],
  corner: ["Corner", "px", 0, 260, 28, 0, 0.5],
  turn: ["Turn", "°", -180, 180, -6, 1, 0.5],
  zoom: ["Photo zoom", "%", 100, 400, 120, 0, 1],
  shadow: ["Shadow", "px", 0, 120, 40, 0, 0.5],
};
const values = {};
const clamp = (value, from, to) => Math.min(to, Math.max(from, value));

function paint() {
  tile.style.cssText = `width:${values.width}px;height:${values.height}px;border-radius:${values.corner}px;rotate:${values.turn}deg;object-view-box:inset(${50 - 5000 / values.zoom}%);box-shadow:0 ${values.shadow / 2}px ${values.shadow}px rgb(20 7 0 / ${values.shadow ? 0.35 : 0})`;
}

/** Small sums such as 340/2 + 10. Returns NaN for anything else. */
function sum(text) {
  const parts = text.replace(/[−–]/g, "-").replace(/×/g, "*").replace(/[px%°\s]/g, "").match(/\d*\.?\d+|[-+*/()]/g) ?? [];
  if (parts.join("") !== text.replace(/[−–]/g, "-").replace(/×/g, "*").replace(/[px%°\s]/g, "")) return NaN;
  let at = 0;
  const atom = () => {
    const part = parts[at++];
    if (part === "-") return -atom();
    if (part === "+") return atom();
    if (part === "(") {
      const inside = add();
      return parts[at++] === ")" ? inside : NaN;
    }
    return part === undefined ? NaN : Number(part);
  };
  const times = () => {
    let left = atom();
    while (parts[at] === "*" || parts[at] === "/") left = parts[at++] === "*" ? left * atom() : left / atom();
    return left;
  };
  const add = () => {
    let left = times();
    while (parts[at] === "+" || parts[at] === "-") left = parts[at++] === "+" ? left + times() : left - times();
    return left;
  };
  const result = add();
  return at === parts.length ? result : NaN;
}

const stepOf = (event) => event.shiftKey ? 10 : event.altKey ? 0.1 : 1;

for (const [key, [name, unit, from, to, start, digits, pace]] of Object.entries(FIELDS)) {
  const row = document.createElement("div");
  row.className = "field";
  row.innerHTML = `<label for="${key}"></label><input id="${key}" type="text" inputmode="text" role="spinbutton" spellcheck="false" aria-valuemin="${from}" aria-valuemax="${to}"><span aria-hidden="true">${unit}</span>`;
  const [label, input] = row.children;
  label.textContent = name;
  form.append(row);

  const show = () => {
    const text = values[key].toFixed(digits).replace(/\.0$/, "").replace(/^-(?=0$)/, "").replace("-", "−");
    if (document.activeElement !== input || !input.dataset.typing) input.value = text;
    input.setAttribute("aria-valuenow", values[key]);
    input.setAttribute("aria-valuetext", `${text} ${{ px: "pixels", "%": "percent", "°": "degrees" }[unit]}`);
  };
  const set = (value) => {
    values[key] = clamp(Number(value.toFixed(digits)), from, to);
    show();
    paint();
  };
  values[key] = start;
  show();

  /* Typing */
  const commit = () => {
    if (!input.dataset.typing) return;
    delete input.dataset.typing;
    const value = sum(input.value);
    if (Number.isFinite(value)) set(value);
    else {
      show();
      $("said").textContent = `That wasn’t a number. ${name} is still ${input.value}`;
    }
  };
  input.addEventListener("input", () => input.dataset.typing = "1");
  input.addEventListener("focus", () => input.select());
  input.addEventListener("blur", commit);
  input.addEventListener("keydown", (event) => {
    const move = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[event.key];
    if (move) {
      event.preventDefault();
      commit();
      set(values[key] + move * (event.key.startsWith("Page") ? 1 : Math.max(stepOf(event), 10 ** -digits)));
      input.select();
    } else if (event.key === "Enter") {
      event.preventDefault();
      commit();
      input.select();
    } else if (event.key === "Escape") {
      delete input.dataset.typing;
      show();
      input.select();
    }
  });

  /* Dragging the name. A mouse is locked in place, so the screen edge never stops it. */
  let drag = null;
  const locked = () => document.pointerLockElement === label;
  const place = () => {
    // The real pointer is hidden while locked. This one leaves by one side and comes back by the other.
    drag.x = ((drag.x % innerWidth) + innerWidth) % innerWidth;
    hand.style.translate = `${drag.x - 12}px ${drag.y - 12}px`;
  };
  const end = (keep) => {
    if (!drag) return;
    const { moved, before } = drag;
    drag = null;
    row.classList.remove("is-held");
    hand.toggleAttribute("hidden", true);
    if (locked()) document.exitPointerLock();
    if (!keep) set(before);
    if (moved) $("said").textContent = `${name} ${input.getAttribute("aria-valuetext")}`;
  };
  label.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    label.setPointerCapture(event.pointerId);
    drag = { exact: values[key], before: values[key], x: event.clientX, y: event.clientY, last: event.clientX, moved: false, far: 0 };
  });
  label.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const by = locked() ? event.movementX : event.clientX - drag.last;
    drag.last = event.clientX;
    drag.far += by;
    if (!drag.moved) {
      if (Math.abs(drag.far) < 3) return;
      drag.moved = true;
      row.classList.add("is-held");
      input.blur();
      if (event.pointerType === "mouse" && label.requestPointerLock) {
        // Raw movement where the system has it, then ordinary movement, then a plain drag
        Promise.resolve(label.requestPointerLock({ unadjustedMovement: true }))
          .catch((error) => error.name === "NotSupportedError" ? label.requestPointerLock() : null)
          .catch(() => {});
      }
    }
    drag.exact = clamp(drag.exact + by * pace * stepOf(event), from, to);
    set(drag.exact);
    if (locked()) {
      drag.x += by;
      place();
    }
  });
  label.addEventListener("pointerup", () => end(true));
  label.addEventListener("pointercancel", () => end(true));
  label.addEventListener("giveback", () => end(false));
  document.addEventListener("pointerlockchange", () => {
    if (locked()) {
      if (!drag) return document.exitPointerLock();
      drag.wasLocked = true;
      hand.toggleAttribute("hidden", false);
      place();
    } else if (drag?.wasLocked) end(false); // Escape gives the pointer back, and the old number with it
  });
}
addEventListener("keydown", (event) => {
  // Without a lock the browser leaves Escape to the page
  if (event.key === "Escape") document.querySelector(".is-held label")?.dispatchEvent(new Event("giveback"));
});
form.addEventListener("submit", (event) => event.preventDefault());
paint();
