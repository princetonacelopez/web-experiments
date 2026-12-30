import { pick } from "../shared/pexels.js";

const $ = (id) => document.getElementById(id);
const view = $("view");
const curtain = $("curtain");
const strips = [...curtain.querySelectorAll("i")];
const still = matchMedia("(prefers-reduced-motion: reduce)");
const PLACES = [
  ["el-nido", "El Nido", "Go early. By nine the lagoons fill with boats, and by three the wind picks up and nobody wants to paddle home.", "#123a4d"],
  ["taal", "Taal", "The lake is inside an old crater, and the small volcano sits in the lake. Best seen from the ridge, with something hot to drink.", "#23424a"],
  ["palms", "The palms", "Coconut trees lean toward the light over the water. The ones on the beach lean the most.", "#1d4a41"],
  ["reef", "The lagoon", "Pale green means you can stand. Dark blue means you can’t.", "#062b33"],
  ["market", "The market", "Come before seven, bring small bills, and don’t ask for a discount on the first sale of the day.", "#3f3733"],
].map(([id, name, words, cloth]) => ({ id, name, words, cloth, photo: pick(id)[0] }));
const placeOf = (url) => PLACES.find(({ id }) => id === new URL(url).searchParams.get("place"));

/** Fetches what the page needs. The signal stops it when you go somewhere else first. */
async function load(place, signal) {
  if ($("slow").checked) {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, 1600);
      signal?.addEventListener("abort", () => {
        clearTimeout(timer);
        reject(signal.reason);
      });
    });
  }
  if (!place) return;
  await fetch(place.photo.src, { signal });
  await Object.assign(new Image(), { src: place.photo.src }).decode();
  signal?.throwIfAborted();
}
function render(place) {
  document.title = `${place ? `${place.name}, Page curtain` : "Page curtain"} | Web experiments by Princeton Ace Lopez`;
  if (!place) {
    view.innerHTML = `<h2 class="sr-only" tabindex="-1">Places</h2><ul class="places" role="list">${PLACES.map(({ id, name, photo }) => `<li><a href="?place=${id}"><strong>${name}</strong><img src="${photo.src}" alt="" width="${photo.width}" height="${photo.height}"></a></li>`).join("")}</ul>`;
    return;
  }
  const next = PLACES[(PLACES.indexOf(place) + 1) % PLACES.length];
  view.innerHTML = `<article class="place"><div><h2 tabindex="-1">${place.name}</h2><p>${place.words}</p><nav aria-label="Places"><a class="button button--main" href="?place=${next.id}">Next, ${next.name}</a><a class="button" href="./">All places</a></nav></div><img src="${place.photo.src}" alt="${place.photo.alt}" width="${place.photo.width}" height="${place.photo.height}"></article>`;
}

/* The curtain */
let isDown = false;
async function move(from, to, way, easing) {
  await Promise.all(strips.map((strip, i) => strip.animate({ transform: [`translateY(${from})`, `translateY(${to})`] }, { duration: 460, delay: (way > 0 ? i : strips.length - 1 - i) * 55, easing, fill: "both" }).finished));
}
async function drop(place, way) {
  curtain.style.setProperty("--cloth", place?.cloth ?? "#140700");
  $("label").textContent = place?.name ?? "All places";
  // Already covered by a visit that was cut short, so only the name changes
  if (isDown) return;
  isDown = true;
  curtain.classList.add("is-down");
  if (still.matches) return void curtain.animate({ opacity: [0, 1] }, { duration: 120 });
  $("label").animate({ opacity: [0, 1], translate: ["0 24px", "0 0"] }, { duration: 420, delay: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both" });
  await move("101%", "0", way, "cubic-bezier(0.65, 0, 0.2, 1)");
}
async function lift(way) {
  if (!still.matches) {
    $("label").animate({ opacity: [1, 0] }, { duration: 160, fill: "both" });
    await move("0", "-101%", way, "cubic-bezier(0.65, 0, 0.2, 1)");
  }
  isDown = false;
  curtain.classList.remove("is-down");
  for (const item of [...strips, $("label")]) item.getAnimations().forEach((animation) => animation.cancel());
}

/* One listener sees every link, the Back button and script navigations. Without it, the links simply load the page. */
let visit = 0;
globalThis.navigation?.addEventListener("navigate", (event) => {
  const from = new URL(location.href);
  const to = new URL(event.destination.url);
  if (!event.canIntercept || event.hashChange || event.downloadRequest !== null || event.navigationType === "reload" || to.pathname !== from.pathname) return;
  const place = placeOf(to);
  // Going back runs the strips the other way
  const way = event.navigationType === "traverse" && event.destination.index < navigation.currentEntry.index ? -1 : 1;
  const own = ++visit;
  event.intercept({
    focusReset: "manual",
    scroll: "manual",
    async handler() {
      try {
        // The photo loads while the curtain falls, so a fast connection never waits
        await Promise.all([drop(place, way), load(place, event.signal)]);
      } catch (error) {
        // A newer visit has taken over the curtain
        if (own !== visit) throw error;
        // Stopped by hand or offline. The page is still worth showing.
      }
      if (own !== visit) return;
      render(place);
      // Links start at the top. Back and Forward return to where you were.
      if (event.navigationType === "traverse") event.scroll();
      else scrollTo({ top: 0, behavior: "instant" });
      view.querySelector("h2").focus({ preventScroll: true });
      $("status").textContent = place ? place.name : "All places";
      await lift(way);
    },
  });
});
render(placeOf(location.href));
