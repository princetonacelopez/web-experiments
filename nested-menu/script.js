const $ = (id) => document.getElementById(id);
const trigger = $("trigger");
const tree = [
  { label: "Rename" },
  { label: "Duplicate" },
  { label: "Move to", done: "Moved to", items: ["Recipes", "House", "Travel", "Letters", "Old projects"] },
  { label: "Share with", done: "Shared with", items: ["Ana Reyes", "Ben Lim", { label: "A group", done: "Shared with", items: ["Family", "Book club", "Neighbours"] }] },
  { label: "Export as", done: "Exported as", items: ["PDF", "Plain text", "Web page"] },
  { label: "Archive" },
];

/* Build every menu once. Each submenu is its own popover, so nothing clips it. */
let count = 0;
function buildMenu(items, label, parent) {
  const menu = document.createElement("div");
  menu.className = `menu${parent ? " is-sub" : ""}`;
  menu.popover = "manual";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", label);
  document.body.append(menu);
  for (const entry of items) {
    const data = typeof entry === "string" ? { label: entry } : entry;
    const item = document.createElement("button");
    item.type = "button";
    item.className = "item";
    item.tabIndex = -1;
    item.setAttribute("role", "menuitem");
    item.textContent = data.label;
    menu.append(item);
    if (data.items) {
      item.setAttribute("aria-haspopup", "menu");
      item.setAttribute("aria-expanded", "false");
      item.insertAdjacentHTML(
        "beforeend",
        '<svg width="7" height="12" viewBox="0 0 7 12" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m1 1 5 5-5 5"/></svg>',
      );
      item.sub = buildMenu(data.items, data.label, item);
      const name = `--item-${count += 1}`;
      item.style.anchorName = name;
      item.sub.style.positionAnchor = name;
      item.sub.owner = item;
    } else {
      item.run = () => {
        const verb = parent && tree.concat(tree.flatMap((t) => t.items ?? []))
          .find((t) => t.label === label)?.done;
        $("last").textContent = verb
          ? `${verb} ${data.label}`
          : `${data.label}: chosen`;
      };
    }
  }
  return menu;
}
const root = buildMenu(tree, "Actions");
root.style.positionAnchor = "--trigger";
trigger.style.anchorName = "--trigger";

let open = []; // Menus from the root to the deepest
const itemsOf = (menu) => [...menu.querySelectorAll(":scope > .item")];

function openMenu(menu, focusFirst) {
  menu.showPopover();
  open.push(menu);
  (menu.owner ?? trigger).setAttribute("aria-expanded", "true");
  if (focusFirst) itemsOf(menu)[0].focus();
}
function closeFrom(level) {
  for (const menu of open.splice(level)) {
    menu.hidePopover();
    (menu.owner ?? trigger).setAttribute("aria-expanded", "false");
  }
  hideSafe();
}
function closeAll(focus = true) {
  closeFrom(0);
  if (focus) trigger.focus();
}

/** Point at or move to an item: focus it, and show its submenu if it has one. */
function activate(item) {
  const level = open.indexOf(item.parentElement);
  if (level < 0) return;
  if (open[level + 1] !== item.sub) closeFrom(level + 1);
  item.focus({ preventScroll: true });
  if (item.sub && !open.includes(item.sub)) openMenu(item.sub);
}

/* The safe area: a triangle from the pointer to the near side of the submenu */
const safe = $("safe");
const shape = safe.querySelector("polygon");
let corner = null; // Last place the pointer was on the item that owns the submenu
let waiting = 0;

function triangle(sub) {
  const box = sub.getBoundingClientRect();
  const near = corner.x < box.left + box.width / 2 ? box.left : box.right;
  const back = near === box.left ? -6 : 6;
  return [[corner.x + back, corner.y], [near, box.top], [near, box.bottom]];
}
function isInside([a, b, c], x, y) {
  const side = (p, q) => (x - q[0]) * (p[1] - q[1]) - (p[0] - q[0]) * (y - q[1]);
  const signs = [side(a, b), side(b, c), side(c, a)];
  return !(signs.some((s) => s < 0) && signs.some((s) => s > 0));
}
function hideSafe() {
  clearTimeout(waiting);
  if (safe.matches(":popover-open")) safe.hidePopover();
}

document.addEventListener("pointermove", (event) => {
  if (event.pointerType === "touch" || !open.length) return;
  const item = event.target.closest?.(".item");
  const { clientX: x, clientY: y } = event;
  if (!item) return;
  const level = open.indexOf(item.parentElement);
  const sub = open[level + 1];
  if (item.sub && item.sub === sub) {
    clearTimeout(waiting);
    corner = { x, y };
    const points = triangle(sub);
    shape.setAttribute("points", points.join(" "));
    if ($("show").checked && !safe.matches(":popover-open")) safe.showPopover();
    return;
  }
  if (sub && corner && isInside(triangle(sub), x, y)) {
    // Probably on the way to the submenu. Give up if the pointer stops here.
    clearTimeout(waiting);
    waiting = setTimeout(() => activate(item), 280);
    return;
  }
  clearTimeout(waiting);
  if (level === open.length - 1 || !sub) hideSafe();
  if (document.activeElement !== item || (item.sub && !sub)) {
    activate(item);
    corner = { x, y };
  }
});

trigger.addEventListener("click", () => {
  if (open.length) closeAll();
  else openMenu(root, true);
});
trigger.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowDown" || open.length) return;
  event.preventDefault();
  openMenu(root, true);
});

let isTouch = false;
document.addEventListener("pointerdown", (event) => {
  isTouch = event.pointerType === "touch";
  if (open.length && !event.target.closest(".menu, #trigger")) closeAll(false);
});
document.addEventListener("click", (event) => {
  const item = event.target.closest(".item");
  if (!item) return;
  if (item.sub) {
    const isOpen = open.includes(item.sub);
    if (isOpen && isTouch) closeFrom(open.indexOf(item.sub));
    else {
      activate(item);
      if (event.detail === 0) itemsOf(item.sub)[0].focus();
    }
    return;
  }
  item.run();
  closeAll();
});

let typed = "";
let typedTimer = 0;
document.addEventListener("keydown", (event) => {
  const item = document.activeElement?.closest(".item");
  if (!item || event.ctrlKey || event.metaKey || event.altKey) return;
  const items = itemsOf(item.parentElement);
  const at = items.indexOf(item);
  const level = open.indexOf(item.parentElement);
  const go = (index) => {
    closeFrom(level + 1);
    items[(index + items.length) % items.length].focus();
  };
  if (event.key === "ArrowDown") go(at + 1);
  else if (event.key === "ArrowUp") go(at - 1);
  else if (event.key === "Home") go(0);
  else if (event.key === "End") go(-1);
  else if (event.key === "ArrowRight" && item.sub) {
    if (!open.includes(item.sub)) openMenu(item.sub);
    itemsOf(item.sub)[0].focus();
  } else if (event.key === "ArrowLeft" && level > 0) {
    const { owner } = item.parentElement;
    closeFrom(level);
    owner.focus();
  } else if (event.key === "Escape") {
    if (level > 0) {
      const { owner } = item.parentElement;
      closeFrom(level);
      owner.focus();
    } else closeAll();
  } else if (event.key === "Tab") {
    closeAll();
    return;
  } else if (event.key.length === 1 && event.key !== " ") {
    clearTimeout(typedTimer);
    typed += event.key.toLowerCase();
    typedTimer = setTimeout(() => (typed = ""), 500);
    const order = [...items.slice(at + (typed.length === 1 ? 1 : 0)), ...items];
    order.find((el) => el.textContent.toLowerCase().startsWith(typed))?.focus();
  } else return;
  event.preventDefault();
});
