const $ = (id) => document.getElementById(id);
const canAsk = "queryLocalFonts" in globalThis;
const count = new Intl.PluralRules("en");
const many = (n, one, more) => `${n.toLocaleString("en")} ${count.select(n) === "one" ? one : more}`;
let families = []; // { name, styles: [{ style, postscriptName }], row }
const kept = new Set();
let isAll = false;

// Common fonts to look for where the full list isn't available
const COMMON = "Arial,Arial Black,Avenir Next,Baskerville,Bahnschrift,Bodoni 72,Book Antiqua,Calibri,Cambria,Candara,Cantarell,Century Gothic,Chalkboard,Comic Sans MS,Consolas,Constantia,Copperplate,Corbel,Courier New,DejaVu Sans,DejaVu Serif,Didot,Droid Sans,Fira Code,Franklin Gothic Medium,Futura,Gabriola,Garamond,Geneva,Georgia,Gill Sans,Helvetica,Helvetica Neue,Hoefler Text,Impact,Ink Free,Inter,JetBrains Mono,Lato,Liberation Sans,Liberation Serif,Lucida Console,Marker Felt,Menlo,Monaco,Montserrat,Noto Sans,Noto Serif,Open Sans,Optima,Palatino,Papyrus,Roboto,Rockwell,Segoe Print,Segoe UI,Sitka Text,Snell Roundhand,Source Code Pro,Tahoma,Times New Roman,Trebuchet MS,Ubuntu,Verdana,Zapfino".split(",");

/** A font is here if naming it changes how wide a line comes out. */
function isHere(name) {
  const context = isHere.context ??= document.createElement("canvas").getContext("2d");
  return ["monospace", "serif", "sans-serif"].some((plain) => {
    const width = (font) => {
      context.font = `72px ${font}`;
      return context.measureText("mmMWil 0Qq@&").width;
    };
    return width(`"${name}", ${plain}`) !== width(plain);
  });
}

function rowFor(family) {
  const row = document.createElement("li");
  row.className = "font";
  row.innerHTML = '<div class="head"><h2></h2><button type="button" class="more"></button><button type="button" class="copy">Copy name</button><button type="button" class="keep">Keep on top</button></div><p class="words"></p>';
  const [head, words] = row.children, [title, more, copy, keep] = head.children;
  title.textContent = family.name;
  words.style.fontFamily = `"${CSS.escape(family.name).replace(/\\ /g, " ")}", var(--font-sans)`;
  more.hidden = family.styles.length < 2;
  more.textContent = many(family.styles.length, "style", "styles");
  more.ariaExpanded = "false";
  more.ariaLabel = `${more.textContent} of ${family.name}`;
  more.addEventListener("click", () => {
    const open = row.querySelector(".styles");
    more.ariaExpanded = String(!open);
    if (open) open.remove();
    else row.append(stylesOf(family));
  });
  copy.ariaLabel = `Copy the name ${family.name}`;
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(family.name);
      copy.textContent = "Copied";
    } catch {
      copy.textContent = "Copying is blocked";
    }
    setTimeout(() => copy.textContent = "Copy name", 1600);
  });
  keep.ariaLabel = `Keep ${family.name} on top`;
  keep.ariaPressed = "false";
  keep.addEventListener("click", () => {
    if (!kept.delete(family.name)) kept.add(family.name);
    keep.ariaPressed = String(kept.has(family.name));
    row.classList.toggle("is-kept", kept.has(family.name));
    const before = keep.getBoundingClientRect().top;
    show();
    // Moving a row drops its focus, so it is given back. Letting go keeps the page where it was.
    keep.focus({ preventScroll: true });
    if (!kept.has(family.name)) scrollBy({ top: keep.getBoundingClientRect().top - before, behavior: "instant" });
  });
  return row;
}

/** Each weight and slant by its own name, which a family name alone can't always reach. */
function stylesOf(family) {
  const list = document.createElement("ul");
  list.className = "styles";
  list.role = "list";
  for (const { style, postscriptName } of family.styles) {
    const item = document.createElement("li"), name = document.createElement("small"), words = document.createElement("p");
    const alias = `local ${postscriptName}`;
    new FontFace(alias, `local("${postscriptName}")`).load().then((face) => document.fonts.add(face), () => {});
    name.textContent = style;
    words.className = "words";
    words.textContent = sample();
    words.style.fontFamily = `"${alias}", "${family.name}"`;
    item.append(words, name);
    list.append(item);
  }
  return list;
}

const sample = () => $("sample").value || "Abc 123";
function show() {
  const wanted = $("find").value.trim().toLowerCase();
  const list = families.filter(({ name }) => name.toLowerCase().includes(wanted) || kept.has(name));
  list.sort((a, b) => kept.has(b.name) - kept.has(a.name) || a.name.localeCompare(b.name));
  for (const family of list) family.row ??= rowFor(family);
  $("fonts").replaceChildren(...list.map(({ row }) => row));
  write();
  const found = list.filter(({ name }) => name.toLowerCase().includes(wanted)).length;
  $("count").textContent = wanted ? found ? many(found, "font matches", "fonts match") : `No font called “${$("find").value.trim()}”` : `${many(families.length, "font", "fonts")}${isAll ? " on this device" : " found by checking common names"}`;
}
function write() {
  for (const words of $("fonts").querySelectorAll(".words")) words.textContent = sample();
}
$("sample").addEventListener("input", write);
$("find").addEventListener("input", show);
$("size").addEventListener("input", () => $("fonts").style.setProperty("--size", $("size").value));

async function openDrawer() {
  let fonts = [];
  try {
    fonts = await queryLocalFonts();
  } catch {
    // Refused, or the page isn't allowed to ask
  }
  if (!fonts.length) {
    $("offer-words").textContent = "The browser kept the full list back, so these are the common ones it has. You can allow fonts in the site settings.";
    return;
  }
  const byName = new Map();
  for (const { family, style, postscriptName } of fonts) {
    if (family.startsWith(".")) continue; // System parts, not meant to be picked
    if (!byName.has(family)) byName.set(family, { name: family, styles: [] });
    byName.get(family).styles.push({ style, postscriptName });
  }
  families = [...byName.values()];
  isAll = true;
  $("offer").hidden = true;
  show();
}
$("open").addEventListener("click", openDrawer);

$("offer-words").textContent = canAsk ? "These are common fonts found on your device. Your browser can list all of them if you allow it. Nothing is sent anywhere." : "These are common fonts found on your device. This browser doesn’t give pages the full list.";
$("open").hidden = !canAsk;
families = COMMON.filter(isHere).map((name) => ({ name, styles: [] }));
show();
// Already allowed on an earlier visit
const permission = await navigator.permissions?.query({ name: "local-fonts" }).catch(() => null);
if (canAsk && permission?.state === "granted") openDrawer();
