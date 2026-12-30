const days = {
  Monday: [["Pan de sal", "Soft rolls, by the dozen", "5:30 am"], ["Milk loaf", "Sliced on request", "7:00 am"], ["Cheese rolls", "With sugar on top", "9:00 am"]],
  Tuesday: [["Pan de sal", "Soft rolls, by the dozen", "5:30 am"], ["Rye", "Dense, keeps for a week", "8:00 am"], ["Ube buns", "Purple yam filling", "10:00 am"]],
  Wednesday: [["Pan de sal", "Soft rolls, by the dozen", "5:30 am"], ["Sourdough", "Two-day dough", "8:30 am"], ["Banana bread", "Whole or by the slice", "11:00 am"]],
  Thursday: [["Pan de sal", "Soft rolls, by the dozen", "5:30 am"], ["Coconut pie", "Eight slices", "10:00 am"], ["Raisin loaf", "Lightly spiced", "10:30 am"]],
  Friday: [["Pan de sal", "Soft rolls, by the dozen", "5:30 am"], ["Focaccia", "Olive oil and salt", "11:00 am"], ["Cinnamon rolls", "Six to a tray", "1:00 pm"]],
  Saturday: [["Pan de sal", "Soft rolls, by the dozen", "6:00 am"], ["Ensaymada", "Butter, sugar and cheese", "8:00 am"], ["Birthday cakes", "Order by Thursday", "2:00 pm"]],
};
const list = document.getElementById("tabs");
const panel = document.getElementById("panel");
const names = Object.keys(days);

const tabs = names.map((name) => {
  const tab = document.createElement("button");
  tab.type = "button";
  tab.id = `tab-${name}`;
  tab.setAttribute("role", "tab");
  tab.setAttribute("aria-controls", "panel");
  tab.textContent = name;
  tab.addEventListener("click", () => select(names.indexOf(name)));
  list.append(tab);
  return tab;
});

let current = -1;
function select(index, focus = false) {
  list.dataset.towards = index > current ? "right" : "left";
  current = index;
  tabs.forEach((tab, i) => {
    tab.setAttribute("aria-selected", String(i === index));
    tab.tabIndex = i === index ? 0 : -1;
  });
  panel.setAttribute("aria-labelledby", tabs[index].id);
  panel.innerHTML = `<h2>${names[index]}</h2><ul role="list">${
    days[names[index]].map(([bread, note, time]) =>
      `<li><span>${bread}<small>${note}</small></span><time>${time}</time></li>`
    ).join("")
  }</ul>`;
  if (focus) tabs[index].focus({ preventScroll: true });
  const tab = tabs[index];
  if (list.scrollWidth > list.clientWidth) {
    list.scrollTo({
      left: tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }
}

list.addEventListener("keydown", (event) => {
  const target = {
    ArrowRight: current + 1,
    ArrowLeft: current - 1,
    Home: 0,
    End: names.length - 1,
  }[event.key];
  if (target === undefined || event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  select((target + names.length) % names.length, true);
});

/* Swipe the panel to the next or previous day */
let swipe = null;
panel.addEventListener("pointerdown", (event) => {
  if (event.pointerType !== "mouse") swipe = { id: event.pointerId, x: event.clientX };
});
panel.addEventListener("pointerup", (event) => {
  if (event.pointerId !== swipe?.id) return;
  const moved = event.clientX - swipe.x;
  swipe = null;
  const next = current - Math.sign(moved);
  if (Math.abs(moved) > 48 && tabs[next]) select(next);
});
panel.addEventListener("pointercancel", () => (swipe = null));

select(1);
