const $ = (id) => document.getElementById(id);
const region = $("toasts");
const stack = $("stack");
const LIFETIME = 6000;
const VISIBLE = 3;

const errands = [
  "Return library books",
  "Pick up dry cleaning",
  "Post birthday card to Lola",
  "Refill water jugs",
  "Buy light bulbs, E27",
  "Drop off spare keys",
].map((name) => ({ name, done: false }));

/* The two lists */
function renderErrands() {
  for (const [id, done] of [["todo", false], ["done", true]]) {
    $(id).replaceChildren(
      ...errands.filter((errand) => errand.done === done).map((errand) => {
        const row = document.createElement("li");
        const name = document.createElement("span");
        name.textContent = errand.name;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "button";
        button.textContent = done ? "Put back" : "Done";
        button.setAttribute(
          "aria-label",
          done ? `Put back: ${errand.name}` : `Done: ${errand.name}`,
        );
        button.addEventListener("click", () => {
          const index = [...$(id).children].indexOf(row);
          setDone(errand, !done);
          // The button is gone, so carry on from the same place in the list
          const rows = $(id).children;
          const next = rows[Math.min(index, rows.length - 1)];
          (next?.querySelector("button") ??
            $(done ? "todo-heading" : "done-heading")).focus();
        });
        row.append(name, button);
        return row;
      }),
    );
  }
  $("todo-none").hidden = errands.some((errand) => !errand.done);
  $("done-section").hidden = !errands.some((errand) => errand.done);
}

function setDone(errand, done) {
  errand.done = done;
  renderErrands();
  if (done) addToast(errand);
  else {
    const toast = toasts.find((item) => item.errand === errand);
    if (toast) dismiss(toast);
  }
}

/* Messages, newest first */
let toasts = [];
let returnTo = null;

function announce(text) {
  if ("ariaNotify" in document) document.ariaNotify(text);
  else {
    $("status").textContent = "";
    setTimeout(() => ($("status").textContent = text), 50);
  }
}

function addToast(errand) {
  const el = document.createElement("li");
  el.className = "toast";
  const text = document.createElement("span");
  text.textContent = `${errand.name}: done`;
  const undo = Object.assign(document.createElement("button"), {
    type: "button",
    className: "button",
    textContent: "Undo",
  });
  undo.setAttribute("aria-label", `Undo: ${errand.name}`);
  const close = Object.assign(document.createElement("button"), {
    type: "button",
    className: "button",
    textContent: "Close",
  });
  close.setAttribute("aria-label", `Close message: ${errand.name}`);
  el.append(text, undo, close);

  const toast = { el, close, errand, left: LIFETIME };
  undo.addEventListener("click", () => setDone(errand, false));
  close.addEventListener("click", () => dismiss(toast));
  addSwipe(toast);
  toasts.unshift(toast);
  stack.prepend(el);
  if (!region.matches(":popover-open")) region.showPopover();
  layout();
  announce(`${text.textContent}. Actions available.`);
}

function dismiss(toast, direction = 0) {
  if (!toasts.includes(toast)) return;
  const index = toasts.indexOf(toast);
  const hadFocus = toast.el.contains(document.activeElement);
  toasts = toasts.filter((item) => item !== toast);
  toast.el.classList.add("is-leaving");
  toast.el.inert = true;
  if (direction) toast.el.style.setProperty("--x", `${direction * 120}%`);
  if (hadFocus) {
    const next = toasts[Math.min(index, toasts.length - 1)];
    if (next) next.close.focus();
    else leaveStack();
  }
  setTimeout(() => {
    toast.el.remove();
    if (!toasts.length && region.matches(":popover-open")) {
      region.hidePopover();
      setSpread(false);
    }
  }, 300);
  layout();
}

function leaveStack() {
  if (returnTo?.isConnected) returnTo.focus();
  else (document.querySelector("#todo button") ?? $("todo-heading")).focus();
  returnTo = null;
}

let isSpread = false;
function setSpread(next) {
  isSpread = next;
  region.classList.toggle("is-spread", next);
  layout();
}

function layout() {
  let lift = 0;
  toasts.forEach(({ el }, i) => {
    el.style.setProperty("--i", isSpread ? i : Math.min(i, VISIBLE));
    el.style.setProperty("--lift", `${lift}px`);
    el.classList.toggle("is-buried", !isSpread && i >= VISIBLE);
    // Covered messages can't be used until the stack is spread
    el.inert = !isSpread && i > 0;
    lift += el.offsetHeight + 8;
  });
  const front = toasts[0]?.el.offsetHeight ?? 0;
  stack.style.setProperty("--height", `${isSpread ? lift : front}px`);
}

/* Spread on hover, focus or tap */
let hovered = false;
const refresh = () =>
  setSpread(
    toasts.length > 0 && (hovered || region.contains(document.activeElement)),
  );
region.addEventListener("pointerenter", (event) => {
  if (event.pointerType === "touch") return;
  hovered = true;
  refresh();
});
region.addEventListener("pointerleave", (event) => {
  if (event.pointerType === "touch") return;
  hovered = false;
  refresh();
});
region.addEventListener("focusin", (event) => {
  if (!region.contains(event.relatedTarget)) returnTo = event.relatedTarget;
  refresh();
});
region.addEventListener("focusout", () => setTimeout(refresh));
document.addEventListener("pointerdown", (event) => {
  if (event.pointerType !== "touch") return;
  hovered = region.contains(event.target);
  refresh();
});

/* Swipe away */
function addSwipe(toast) {
  const { el } = toast;
  let start = null;
  el.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || start || event.target.closest("button")) return;
    start = { id: event.pointerId, x: event.clientX, at: event.timeStamp };
    el.setPointerCapture(event.pointerId);
    el.classList.add("is-held");
  });
  el.addEventListener("pointermove", (event) => {
    if (event.pointerId !== start?.id) return;
    el.style.setProperty("--x", `${event.clientX - start.x}px`);
  });
  const end = (event) => {
    if (event.pointerId !== start?.id) return;
    const moved = event.clientX - start.x;
    const speed = Math.abs(moved) / Math.max(1, event.timeStamp - start.at);
    start = null;
    el.classList.remove("is-held");
    if (
      event.type === "pointerup" &&
      (Math.abs(moved) > 110 || (Math.abs(moved) > 24 && speed > 0.5))
    ) dismiss(toast, Math.sign(moved));
    else el.style.setProperty("--x", "0px");
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
}

/* Keyboard */
document.addEventListener("keydown", (event) => {
  if (event.key === "F8" && toasts.length) {
    event.preventDefault();
    toasts[0].close.focus();
  } else if (
    event.key.toLowerCase() === "z" && (event.ctrlKey || event.metaKey) &&
    !event.shiftKey && toasts.length
  ) {
    event.preventDefault();
    const { errand } = toasts[0];
    setDone(errand, false);
    announce(`${errand.name}: put back`);
  } else if (region.contains(document.activeElement)) {
    if (event.key === "Escape") leaveStack();
    else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      dismiss(
        toasts.find(({ el }) => el.contains(document.activeElement)),
        1,
      );
    }
  }
});

/* One clock for every message, stopped while someone is reading */
let last = performance.now();
setInterval(() => {
  const now = performance.now();
  const passed = now - last;
  last = now;
  if (isSpread || document.hidden) return;
  for (const toast of [...toasts]) {
    toast.left -= passed;
    if (toast.left <= 0) dismiss(toast);
  }
}, 250);

addEventListener("resize", layout);
renderErrands();
