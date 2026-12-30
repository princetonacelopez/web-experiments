const $ = (id) => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)");
const ROOMS = {
  porch: { name: "Porch", box: [20, 320, 560, 60], label: [430, 356], text: "Slippers in a row, two plastic chairs and a dog who pretends not to know you." },
  sala: { name: "Living room", box: [20, 160, 280, 160], label: [84, 192], text: "The good sofa still has its cover on. The fan turns towards whoever arrived last." },
  kitchen: { name: "Kitchen", box: [300, 160, 280, 160], label: [480, 192], text: "Rice is always on. Someone will ask if you have eaten before you sit down." },
  bedroom: { name: "Bedroom", box: [20, 20, 200, 140], text: "One bed, four pillows, and a window that catches the wind after three." },
  bath: { name: "Bathroom", box: [220, 20, 100, 140], text: "A blue pail, a dipper and very cold water. Count to three first." },
  yard: { name: "Back yard", box: [320, 20, 260, 140], text: "Laundry, a calamansi tree and the charcoal stove for fish nobody wants to smell indoors." },
};
/* Two rooms and the point where their door is */
const DOORS = [["porch", "sala", 160, 320], ["sala", "kitchen", 300, 262], ["sala", "bedroom", 130, 160], ["sala", "bath", 270, 160], ["kitchen", "yard", 450, 160], ["porch", "kitchen", 500, 320]];
const middle = ({ box: [x, y, w, h] }) => [x + w / 2, y + h / 2 + (h > 80 ? 26 : 0)];
const link = (room) => `?room=${room}`;
const roomOf = (url) => {
  const room = new URL(url, location.href).searchParams.get("room");
  return ROOMS[room] ? room : "porch";
};
const doorsOf = (room) => DOORS.flatMap(([a, b, x, y]) => (a === room ? [[b, x, y]] : b === room ? [[a, x, y]] : []));

/** The way from one room to another, through doors. */
function walk(from, to) {
  const seen = new Map([[from, []]]);
  for (const room of seen.keys()) {
    if (room === to) break;
    for (const [next, x, y] of doorsOf(room)) {
      if (!seen.has(next)) seen.set(next, [...seen.get(room), [x, y], middle(ROOMS[next])]);
    }
  }
  return [middle(ROOMS[from]), ...seen.get(to)];
}

$("plan").innerHTML = `
  ${Object.entries(ROOMS).map(([id, { name, box: [x, y, w, h], label = [x + w / 2, y + 30] }]) => `
    <a href="${link(id)}" data-room="${id}"><rect class="floor" x="${x}" y="${y}" width="${w}" height="${h}"/><text class="name" x="${label[0]}" y="${label[1]}">${name}</text></a>`).join("")}
  <g class="things" aria-hidden="true">
    <path d="M40 212v88h34v-88Zm0 30h34M40 270h34M120 206h70v44h-70ZM230 176h52v14h-52"/>
    <path d="M318 176h96v28h-96ZM334 190a5 5 0 1 0 .1 0M352 190a5 5 0 1 0 .1 0M540 184h28v120h-28M470 214a26 20 0 1 0 .1 0"/>
    <path d="M36 64h72v80H36Zm0 24h72M44 70h24v12H44Zm32 0h24v12H76ZM176 36h32v56h-32"/>
    <path d="M232 64h22v24h-22ZM286 60a11 9 0 1 0 .1 0M282 118h26v26h-26Z"/>
    <path d="M344 70c40 8 90 8 128 0M366 74v20h14V76M400 76v26h18V76M440 76v18h14V73M540 92a24 24 0 1 0 .1 0M346 122h34v22h-34"/>
    <path d="M52 340h22v22H52ZM88 340h22v22H88ZM200 362h12M220 362h12M240 362h12M260 362h12"/>
  </g>
  <path class="walls" aria-hidden="true" d="M20 20H580V380H20ZM20 160H108M152 160H252M288 160H428M472 160H580M220 20V160M320 20V160M300 160V240M300 284V320M20 320H138M182 320H478M522 320H580"/>
  <circle class="you" id="you" r="11"/>`;

let current = roomOf(location.href);
function show(room, focus) {
  const from = current;
  current = room;
  const { name, text } = ROOMS[room];
  document.title = `${name} | House tour | Web experiments by Princeton Ace Lopez`;
  $("room").textContent = name;
  $("text").textContent = text;
  $("doors").replaceChildren(...doorsOf(room).map(([next]) => {
    const item = document.createElement("li");
    const a = Object.assign(document.createElement("a"), { href: link(next), className: "button", textContent: ROOMS[next].name });
    item.append(a);
    return item;
  }));
  for (const a of $("plan").querySelectorAll("a")) {
    if (a.dataset.room === room) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  const [x, y] = middle(ROOMS[room]);
  $("you").style.translate = `${x}px ${y}px`;
  if (from !== room && !still.matches) {
    const path = walk(from, room);
    const lengths = path.map((point, i) => (i ? Math.hypot(point[0] - path[i - 1][0], point[1] - path[i - 1][1]) : 0));
    const total = lengths.reduce((a, b) => a + b);
    let done = 0;
    $("you").animate(path.map(([px, py], i) => ({ translate: `${px}px ${py}px`, offset: Math.min(1, (done += lengths[i]) / total) })), { duration: 260 + total * 1.5, easing: "cubic-bezier(0.45, 0, 0.3, 1)" });
  }
  if (focus) $("room").focus({ preventScroll: true });
}

function showTrail() {
  const here = navigation.currentEntry.index;
  const steps = navigation.entries().filter((entry) => entry.url && new URL(entry.url).pathname === location.pathname);
  $("trail").replaceChildren(...steps.map((entry) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = ROOMS[roomOf(entry.url)].name;
    if (entry.index === here) button.setAttribute("aria-current", "step");
    else {
      button.ariaLabel = `${entry.index < here ? "Back" : "Forward"} to ${button.textContent}`;
      button.classList.toggle("is-ahead", entry.index > here);
      button.addEventListener("click", () => navigation.traverseTo(entry.key).finished.catch(() => {}));
    }
    item.append(button);
    return item;
  }));
  const now = $("trail").querySelector("[aria-current]");
  if (now) $("trail").scrollLeft = now.offsetLeft - $("trail").clientWidth / 2;
}

if (globalThis.navigation) {
  navigation.addEventListener("navigate", (event) => {
    const to = new URL(event.destination.url);
    // Leave other pages, downloads, reloads and links within the page to the browser
    if (!event.canIntercept || event.hashChange || event.downloadRequest !== null || event.navigationType === "reload" || to.pathname !== location.pathname) return;
    event.intercept({
      focusReset: "manual",
      scroll: "manual",
      async handler() {
        show(roomOf(to), true);
        showTrail();
        $("status").textContent = `You are in the ${ROOMS[current].name.toLowerCase()}`;
      },
    });
  });
  showTrail();
} else $("history").hidden = true;
show(current);
