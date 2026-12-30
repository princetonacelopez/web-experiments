const $ = (id) => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)");
const OPEN = { duration: 480, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };
const SHUT = { duration: 300, easing: "cubic-bezier(0.4, 0, 0.2, 1)" };
let opener = null;

/**
 * The dialog is moved so that its middle sits on the button, then cut down to the
 * button's size and corners. Letting both go makes it look as if the button grew.
 */
function shapes(dialog, button) {
  const from = button.getBoundingClientRect();
  const to = dialog.getBoundingClientRect();
  const { borderRadius, backgroundColor } = getComputedStyle(button);
  const x = Math.max(0, (to.width - from.width) / 2);
  const y = Math.max(0, (to.height - from.height) / 2);
  const own = getComputedStyle(dialog);
  return {
    small: {
      translate: `${from.x + from.width / 2 - to.x - to.width / 2}px ${from.y + from.height / 2 - to.y - to.height / 2}px`,
      clipPath: `inset(${y}px ${x}px round ${borderRadius})`,
      backgroundColor,
    },
    full: { translate: "0px 0px", clipPath: `inset(0px 0px round ${own.borderRadius})`, backgroundColor: own.backgroundColor },
  };
}
function shade(dialog, keyframes, options) {
  return dialog.animate({ opacity: keyframes }, { ...options, pseudoElement: "::backdrop" });
}
function open(button) {
  const dialog = $(button.dataset.opens);
  opener = button;
  dialog.returnValue = "";
  if (dialog.id === "rename") $("new-name").value = $("trip-name").textContent;
  if (dialog.id === "invite") $("guest").value = "";
  dialog.showModal();
  if (still.matches) return;
  const { small, full } = shapes(dialog, button);
  button.classList.add("is-away");
  dialog.animate([small, full], OPEN);
  shade(dialog, [0, 1], OPEN);
  // What is inside arrives a moment later, one part after another
  const parts = dialog.querySelectorAll("form > *, .is-photo .button");
  parts.forEach((part, i) => part.animate({ opacity: [0, 1], translate: ["0 10px", "0 0"] }, { duration: 320, delay: 90 + i * 40, easing: OPEN.easing, fill: "backwards" }));
}
let isClosing = false;
async function close(dialog, value) {
  if (isClosing) return;
  const button = opener;
  if (!still.matches && button) {
    isClosing = true;
    const { small, full } = shapes(dialog, button);
    const parts = [...dialog.querySelectorAll("form > *")].map((part) => part.animate({ opacity: [1, 0] }, { duration: 120, fill: "forwards" }));
    const fade = shade(dialog, [1, 0], { ...SHUT, fill: "forwards" });
    const move = dialog.animate([full, small], { ...SHUT, fill: "forwards" });
    await move.finished;
    dialog.close(value);
    for (const animation of [move, fade, ...parts]) animation.cancel();
    button.classList.remove("is-away");
    isClosing = false;
  } else dialog.close(value);
  button?.classList.remove("is-away");
  button?.focus({ preventScroll: true });
}

for (const button of document.querySelectorAll("[data-opens]")) button.addEventListener("click", () => open(button));
for (const dialog of document.querySelectorAll("dialog")) {
  // Escape, the phone's back gesture and a click outside all arrive here
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    close(dialog);
  });
  dialog.addEventListener("click", (event) => {
    if (event.target.closest("[data-close]")) return close(dialog);
    // For browsers without closedby
    if (event.target !== dialog || "closedBy" in dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close(dialog);
  });
  dialog.querySelector("form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    save(dialog.id);
    close(dialog, "ok");
  });
}
function save(id) {
  if (id === "rename") $("trip-name").textContent = $("new-name").value.trim() || $("trip-name").textContent;
  if (id === "dates") $("when").textContent = document.querySelector("[name=week]:checked").value;
  if (id === "invite") $("going").textContent += `, ${$("guest").value.trim()}`;
  $("said").textContent = id === "cancel-trip" ? "This is a demo, so the trip is still on." : "";
}
