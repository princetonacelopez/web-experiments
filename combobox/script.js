import "./combo-box.js";
import { places } from "./places.js";

const $ = (id) => document.getElementById(id);
const form = $("trip"), map = $("map");
const NS = "http://www.w3.org/2000/svg";
const draw = (tag, props) => {
  const element = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(props)) element.setAttribute(key, value);
  return element;
};
// Close to the equator, plain latitude and longitude make a fair map
const spot = ({ lat, lon }) => [(lon - 117.6) * 41 + 16, (20.9 - lat) * 36 + 8];
const dots = new Map(places.map((place) => {
  const [cx, cy] = spot(place);
  return [place, draw("circle", { cx, cy, r: 4 })];
}));
const line = draw("path", { d: "" });
map.append(line, ...dots.values());

for (const field of form.querySelectorAll("combo-box")) {
  // Dots light up while you type
  field.addEventListener("look", ({ detail }) => {
    for (const [place, dot] of dots) dot.classList.toggle("is-near", detail.includes(place));
  });
}

const route = () => ["from", "stops", "to"].flatMap((id) => $(id).chosen);
const kilometres = (a, b) => {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
const names = new Intl.ListFormat("en", { type: "conjunction" });

function clear() {
  $("result").textContent = "";
  line.setAttribute("d", "");
  for (const text of map.querySelectorAll("text")) text.remove();
  for (const dot of dots.values()) {
    dot.classList.remove("is-stop");
    dot.setAttribute("r", 4);
  }
}
function mark() {
  clear();
  for (const place of route()) {
    const dot = dots.get(place);
    dot.classList.add("is-stop");
    dot.setAttribute("r", 6);
  }
}
form.addEventListener("change", mark);
form.addEventListener("reset", () => setTimeout(mark));

form.noValidate = true;
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const wrong = [...form.querySelectorAll("combo-box")].filter((field) => !field.validity.valid);
  for (const field of wrong) field.explain();
  if (wrong.length) return wrong[0].focus();
  mark();
  // Read back from the form itself, the way a server would get it
  const data = new FormData(form);
  const stops = route();
  let total = 0;
  stops.forEach((place, i) => total += i ? kilometres(stops[i - 1], place) : 0);
  const between = data.getAll("stops");
  $("result").textContent = `${data.get("from")} to ${data.get("to")}${between.length ? ` by way of ${names.format(between)}` : ""}. About ${Math.round(total / 10) * 10} km in straight lines.`;
  const points = stops.map(spot);
  line.setAttribute("d", `M${points.map((point) => point.join(" ")).join("L")}`);
  const taken = [];
  stops.forEach((place, i) => {
    const [x, y] = points[i];
    const isRight = x > 270;
    // Beside the dot, or above or below it when a neighbour's name is already there
    const spots = [[isRight ? -12 : 12, 5, isRight ? "end" : "start"], [0, -14, "middle"], [0, 24, "middle"]];
    const [dx, dy, anchor] = spots.find(([, down]) => !taken.some(([a, b]) => Math.abs(a - x) < 110 && Math.abs(b - y - down) < 17)) ?? spots[0];
    taken.push([x, y + dy]);
    const text = draw("text", { x: x + dx, y: y + dy, "text-anchor": anchor });
    text.textContent = place.name;
    map.append(text);
  });
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const length = line.getTotalLength();
  line.animate([{ strokeDasharray: `0 ${length}` }, { strokeDasharray: `${length} ${length}` }], { duration: 500 + length * 1.6, easing: "cubic-bezier(.4,0,.2,1)" });
});
mark();
