const $ = (id) => document.getElementById(id);
const NAME = "Unread badge";
const letters = [
  ["Lola Ising", "The guava tree is full again. Come before the birds do.", "7:42"],
  ["Pier 4 Ferries", "Your Saturday crossing moved from 6:00 to 7:30.", "7:15"],
  ["Tess", "Photos from the ridge. You blinked in all of them.", "Mon"],
  ["Barangay library", "The book you asked for is on the hold shelf.", "Mon"],
  ["Ben", "Whose turn is it to bring the rice cooker?", "Sun"],
  ["Mila", "Found your umbrella. It has seen things.", "Sat"],
].map(([from, words, time], i) => ({ from, words, time, isRead: i > 2 }));
const LATER = [["Ana", "Running late. Start without me, but not the food."], ["Dr. Reyes", "Your check-up is on the 14th at 9:30."], ["Ben", "It was my turn. Sorry."], ["Tess", "Same time next Saturday?"]];
let later = 0;

/* The list */
function row(letter) {
  const item = document.createElement("li");
  item.innerHTML = '<button type="button" class="letter"><strong></strong><time></time><span></span></button>';
  const button = letter.button = item.firstChild;
  button.children[0].textContent = letter.from;
  button.children[1].textContent = letter.time;
  button.children[2].textContent = letter.words;
  button.ariaPressed = String(letter.isRead);
  button.ariaLabel = `Read: ${letter.from}. ${letter.words}`;
  button.addEventListener("click", () => {
    letter.isRead = !letter.isRead;
    update();
  });
  return item;
}
$("letters").append(...letters.map(row));
$("all").addEventListener("click", () => {
  for (const letter of letters) letter.isRead = true;
  update();
});
$("more").addEventListener("click", () => {
  const [from, words] = LATER[later++ % LATER.length];
  const letter = { from, words, isRead: false, time: new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date()).replace(/ [AP]M/, "") };
  letters.unshift(letter);
  const item = row(letter);
  $("letters").prepend(item);
  $("letters").scrollTop = 0;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) item.animate([{ height: "0px", opacity: 0 }, { height: `${item.offsetHeight}px`, opacity: 1 }], { duration: 320, easing: "cubic-bezier(.22,1,.36,1)" });
  update(`New letter from ${from}. `);
});
$("dot").addEventListener("change", () => update());

/* The number, everywhere it can go */
const icon = new Image();
icon.src = "./icon-192.png";
const link = document.querySelector("link[rel=icon]");

function drawTab(count) {
  // Drawn large, since the browser scales it for its own tabs
  const canvas = Object.assign(document.createElement("canvas"), { width: 64, height: 64 });
  const context = canvas.getContext("2d");
  context.beginPath();
  context.roundRect(0, 0, 64, 64, 14);
  context.save();
  context.clip();
  context.drawImage(icon, 0, 0, 64, 64);
  context.restore();
  if (count) {
    const words = $("dot").checked ? "" : count > 9 ? "9+" : String(count);
    const r = words ? 21 : 15, x = 64 - r, y = 64 - r;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fillStyle = "#d92d20";
    context.fill();
    context.fillStyle = "#fff";
    context.font = `700 ${words.length > 1 ? 24 : 34}px system-ui, sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(words, x, y + 2);
  }
  link.href = $("tab-icon").src = canvas.toDataURL();
}

const isInstalled = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
async function update(before = "") {
  const count = letters.filter((letter) => !letter.isRead).length, isDot = $("dot").checked;
  for (const letter of letters) letter.button.ariaPressed = String(letter.isRead);
  const bubble = $("bubble");
  if (count && !isDot) bubble.textContent = count > 99 ? "99+" : count;
  if (isDot) bubble.textContent = "";
  bubble.classList.toggle("is-none", !count);
  bubble.classList.toggle("is-dot", isDot);
  $("all").disabled = !count;
  document.title = $("tab-title").textContent = `${count && !isDot ? `(${count}) ` : ""}${NAME}`;
  drawTab(count);
  $("said").textContent = `${before}${count ? `${count} unread` : "Nothing unread"}`;

  let words = "This browser has no badges for app icons, so the number goes on the tab.";
  if ("setAppBadge" in navigator) {
    // Without a number it shows a dot. Zero clears it.
    await (count ? navigator.setAppBadge(...(isDot ? [] : [count])) : navigator.clearAppBadge()).catch(() => {});
    words = isInstalled() ? "The icon in your dock or taskbar has the same number." : "The number is on this tab now. Install the page from your browser’s menu to get it on the app icon too.";
  }
  $("state").textContent = words;
}
matchMedia("(display-mode: standalone)").addEventListener("change", () => update());
await icon.decode().catch(() => {});
update();
