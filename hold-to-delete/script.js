const $ = (id) => document.getElementById(id);
const HOLD = 1200;
let playlists = [
  { name: "Songs for long bus rides", count: 84 },
  { name: "Karaoke, do not judge", count: 31 },
  { name: "Rainy Sunday", count: 46 },
  { name: "Kitchen, loud", count: 58 },
  { name: "2019", count: 112 },
];
let removed = null;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

function render() {
  $("list").replaceChildren(...playlists.map((playlist) => {
    const row = document.createElement("li");
    row.innerHTML = `<span>${playlist.name}<small>${playlist.count} songs</small></span>`;
    row.append(makeHold(playlist, row));
    return row;
  }));
  $("none").hidden = playlists.length > 0;
  $("undo").hidden = !removed;
  if (removed) $("gone").textContent = `${removed.playlist.name} deleted`;
}

function makeHold(playlist, row) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "button hold";
  button.innerHTML = 'Hold to delete<span class="fill" aria-hidden="true">Hold to delete</span>';
  button.setAttribute("aria-label", `Hold to delete ${playlist.name}, or press once for a choice`);
  const fill = button.querySelector(".fill");
  let run = null;
  let began = 0;
  let wasShort = false;

  const press = () => {
    if (run) return;
    began = performance.now();
    wasShort = false;
    run = fill.animate(
      { clipPath: ["inset(0 100% 0 0)", "inset(0 0 0 0)"] },
      { duration: HOLD, easing: "linear", fill: "forwards" },
    );
    run.onfinish = () => {
      run = null;
      navigator.vibrate?.(20);
      remove(playlist);
    };
  };
  const release = () => {
    if (!run) return;
    const held = performance.now() - began;
    const progress = Math.min(1, held / HOLD);
    run.onfinish = null;
    run.cancel();
    run = null;
    wasShort = held < 300;
    // Let go early: the red runs back out, much faster than it came
    fill.animate(
      { clipPath: [`inset(0 ${100 - progress * 100}% 0 0)`, "inset(0 100% 0 0)"] },
      { duration: reduced.matches ? 0 : 200, easing: "ease-out" },
    );
  };

  button.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    button.setPointerCapture(event.pointerId);
    press();
  });
  button.addEventListener("pointermove", (event) => {
    const box = button.getBoundingClientRect();
    const outside = event.clientX < box.left - 24 || event.clientX > box.right + 24 ||
      event.clientY < box.top - 24 || event.clientY > box.bottom + 24;
    if (outside) {
      release();
      wasShort = false;
    }
  });
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("contextmenu", (event) => event.preventDefault());
  button.addEventListener("keydown", (event) => {
    if (event.key === "Escape") release();
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (!event.repeat) press();
  });
  button.addEventListener("keyup", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      release();
      if (wasShort) ask(playlist, row, button);
      wasShort = false;
    }
  });
  button.addEventListener("blur", release);
  // Wait for the click, not the release. Otherwise the same tap would land on the
  // buttons that take this one's place. A click with no press before it comes
  // from a screen reader or voice control.
  button.addEventListener("click", (event) => {
    if (event.detail === 0 || wasShort) ask(playlist, row, button);
  });
  return button;
}

/** A short press asks in place, for anyone who can't hold. */
function ask(playlist, row, button) {
  const choice = document.createElement("span");
  choice.className = "ask";
  choice.innerHTML =
    `<button type="button" class="button">Keep</button><button type="button" class="button is-danger">Delete</button>`;
  const [keep, yes] = choice.children;
  keep.setAttribute("aria-label", `Keep ${playlist.name}`);
  yes.setAttribute("aria-label", `Delete ${playlist.name}`);
  const back = () => {
    choice.replaceWith(button);
    button.focus();
  };
  keep.addEventListener("click", back);
  yes.addEventListener("click", () => remove(playlist));
  choice.addEventListener("keydown", (event) => {
    if (event.key === "Escape") back();
  });
  button.replaceWith(choice);
  keep.focus();
}

function remove(playlist) {
  const index = playlists.indexOf(playlist);
  const before = tops();
  removed = { playlist, index };
  playlists = playlists.filter((item) => item !== playlist);
  render();
  slide(before);
  $("status").textContent = `${playlist.name} deleted. You can bring it back.`;
  $("back").focus({ preventScroll: true });
}

$("back").addEventListener("click", () => {
  const { playlist, index } = removed;
  const before = tops();
  removed = null;
  playlists.splice(index, 0, playlist);
  render();
  slide(before);
  $("status").textContent = `${playlist.name} is back`;
  $("list").children[index].querySelector("button").focus();
});

/* Rows close the gap instead of jumping */
const tops = () =>
  new Map([...$("list").children].map((row, i) => [playlists[i], row.getBoundingClientRect().top]));
function slide(before) {
  if (reduced.matches) return;
  [...$("list").children].forEach((row, i) => {
    const was = before.get(playlists[i]);
    const shift = was === undefined ? 0 : was - row.getBoundingClientRect().top;
    if (shift) row.animate({ translate: [`0 ${shift}px`, "0 0"] }, { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  });
}
render();
