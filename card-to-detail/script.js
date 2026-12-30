const moons = [
  {
    id: "moon",
    name: "The Moon",
    text: "The only other world people have walked on. The dark patches are plains of old lava.",
    alt: "The Moon, grey with dark plains and bright craters.",
    facts: { Orbits: "Earth", Diameter: "3,475 km", "One orbit": "27.3 days" },
  },
  {
    id: "io",
    name: "Io",
    text: "The most volcanic place we know of. Sulphur from its eruptions colours the ground yellow.",
    alt: "Io, bright yellow with dark volcanic spots.",
    facts: { Orbits: "Jupiter", Diameter: "3,643 km", "One orbit": "1.8 days" },
  },
  {
    id: "ganymede",
    name: "Ganymede",
    text: "The largest moon in the Solar System, wider than the planet Mercury.",
    alt: "Ganymede, brown and grey with bright craters.",
    facts: { Orbits: "Jupiter", Diameter: "5,268 km", "One orbit": "7.2 days" },
  },
  {
    id: "enceladus",
    name: "Enceladus",
    text: "Water from an ocean under the ice sprays out through long cracks near its south pole.",
    alt: "Enceladus, white ice crossed by pale blue cracks.",
    facts: { Orbits: "Saturn", Diameter: "504 km", "One orbit": "1.4 days" },
  },
  {
    id: "titan",
    name: "Titan",
    text: "The only moon with a thick atmosphere. This infrared picture looks through the haze to the ground.",
    alt: "Titan in false colour, green with dark dune fields.",
    facts: { Orbits: "Saturn", Diameter: "5,150 km", "One orbit": "15.9 days" },
  },
  {
    id: "mimas",
    name: "Mimas",
    text: "One crater is 130 km wide, about a third of the way across the whole moon.",
    alt: "Mimas, grey and pitted, with one very large crater.",
    facts: { Orbits: "Saturn", Diameter: "396 km", "One orbit": "0.9 days" },
  },
];

const $ = (id) => document.getElementById(id);
const photo = $("photo");

const cards = new Map(moons.map((moon) => {
  const item = document.createElement("li");
  item.innerHTML =
    `<a class="card" href="#${moon.id}"><img src="./images/${moon.id}.webp" width="900" height="900" alt=""><span>${moon.name}</span></a>`;
  $("cards").append(item);
  return [moon.id, item.firstElementChild];
}));

const getMoon = () => moons.find(({ id }) => id === location.hash.slice(1));
let current = null;

function render(moon) {
  $("gallery").hidden = Boolean(moon);
  $("detail").hidden = !moon;
  document.title = `${
    moon?.name ?? "Card to detail"
  } | Web experiments by Princeton Ace Lopez`;
  if (!moon) return;
  photo.src = `./images/${moon.id}.webp`;
  photo.alt = moon.alt;
  $("name").textContent = moon.name;
  $("text").textContent = moon.text;
  $("facts").innerHTML = Object.entries(moon.facts)
    .map(([term, value]) => `<dt>${term}</dt><dd>${value}</dd>`).join("");
  const index = moons.indexOf(moon);
  for (const [id, step] of [["previous", -1], ["next", 1]]) {
    const other = moons[(index + step + moons.length) % moons.length];
    $(id).href = `#${other.id}`;
    $(id).textContent = other.name;
    $(id).setAttribute(
      "aria-label",
      `${step < 0 ? "Previous" : "Next"}: ${other.name}`,
    );
  }
}

async function follow() {
  const from = current;
  const to = getMoon() ?? null;
  if (from === to) return;
  current = to;
  const thumb = (moon) => cards.get(moon.id).querySelector("img");
  const setFocus = () => {
    if (current !== to) return;
    if (to) $("name").focus({ preventScroll: true });
    else cards.get(from.id).focus({ preventScroll: true });
  };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || still) {
    render(to);
    setFocus();
    return;
  }
  // The new picture must be ready, or it would pop in halfway
  if (to) {
    const image = new Image();
    image.src = `./images/${to.id}.webp`;
    await image.decode().catch(() => {});
    if (current !== to) return;
  }
  // Only one picture may carry the name on each side of the change
  if (from) photo.style.viewTransitionName = "photo";
  else thumb(to).style.viewTransitionName = "photo";
  const transition = document.startViewTransition(() => {
    if (!from) thumb(to).style.viewTransitionName = "";
    photo.style.viewTransitionName = to ? "photo" : "";
    render(to);
    if (!to) thumb(from).style.viewTransitionName = "photo";
    setFocus();
  });
  transition.ready.catch(() => {});
  await transition.finished.catch(() => {});
  if (!to) thumb(from).style.viewTransitionName = "";
}

addEventListener("hashchange", follow);

document.addEventListener("keydown", (event) => {
  if (
    !current || event.altKey || event.ctrlKey || event.metaKey ||
    document.querySelector(":popover-open")
  ) return;
  if (event.key === "ArrowLeft") $("previous").click();
  else if (event.key === "ArrowRight") $("next").click();
  else if (event.key === "Escape") location.hash = "";
});

let swipe = null;
photo.addEventListener("pointerdown", (event) => {
  if (event.pointerType !== "mouse") {
    swipe = { id: event.pointerId, x: event.clientX };
  }
});
photo.addEventListener("pointerup", (event) => {
  if (event.pointerId !== swipe?.id) return;
  const moved = event.clientX - swipe.x;
  swipe = null;
  if (Math.abs(moved) > 48) $(moved > 0 ? "previous" : "next").click();
});
photo.addEventListener("pointercancel", () => (swipe = null));

current = getMoon() ?? null;
render(current);
