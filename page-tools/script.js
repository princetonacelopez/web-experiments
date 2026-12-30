const $ = (id) => document.getElementById(id);
const PORTS = ["Calapan", "Puerto Galera", "Romblon"];
/* A made-up timetable */
const trips = [
  { id: "cal-0600", to: "Calapan", leaves: "06:00", hours: 1.5, fare: 420, seats: 38 },
  { id: "cal-0930", to: "Calapan", leaves: "09:30", hours: 1.5, fare: 420, seats: 4 },
  { id: "cal-1600", to: "Calapan", leaves: "16:00", hours: 2, fare: 340, seats: 71 },
  { id: "gal-0700", to: "Puerto Galera", leaves: "07:00", hours: 1, fare: 500, seats: 12 },
  { id: "gal-1100", to: "Puerto Galera", leaves: "11:00", hours: 1, fare: 500, seats: 0 },
  { id: "rom-1700", to: "Romblon", leaves: "17:00", hours: 8, fare: 1100, seats: 26 },
];
let hold = null;
const people = (n) => `${n} ${n === 1 ? "seat" : "seats"}`;

/* The page itself. People and tools go through the same functions. */
function render(touched = []) {
  const rows = trips.filter((trip) => trip.to === $("to").value).map((trip) => {
    const row = document.createElement("li");
    row.className = "trip";
    row.innerHTML = '<strong></strong><span><span></span><small></small></span><button type="button" class="button">Hold</button>';
    row.querySelector("strong").textContent = trip.leaves;
    row.querySelector("span span").textContent = `₱${trip.fare}, ${trip.hours} ${trip.hours === 1 ? "hour" : "hours"}`;
    row.querySelector("small").textContent = trip.seats ? `${people(trip.seats)} left` : "Full";
    const button = row.querySelector("button");
    button.disabled = !trip.seats;
    button.ariaLabel = `Hold a seat on the ${trip.leaves}`;
    button.addEventListener("click", () => {
      holdSeats(trip.id, 1);
      $("book").focus();
    });
    row.classList.toggle("is-touched", touched.includes(trip.id));
    return row;
  });
  $("list").replaceChildren(...rows);
  $("hold").hidden = !hold;
  if (hold) $("held").textContent = `Holding ${people(hold.seats)} on the ${hold.trip.leaves} to ${hold.trip.to}, ₱${hold.seats * hold.trip.fare}`;
}
function letGo() {
  if (hold) hold.trip.seats += hold.seats;
  hold = null;
}
function holdSeats(id, seats) {
  const trip = trips.find((item) => item.id === id);
  letGo();
  trip.seats -= seats;
  hold = { trip, seats };
  $("to").value = trip.to;
  render([id]);
}
$("to").append(...PORTS.map((port) => new Option(`To ${port}`, port)));
$("to").addEventListener("change", () => render());
$("release").addEventListener("click", () => {
  letGo();
  render();
  $("to").focus();
});
$("book").addEventListener("click", () => {
  $("held").textContent = `This is a demo, so the ${hold.trip.leaves} wasn’t booked. The seats are free again.`;
  letGo();
  setTimeout(render, 3500);
});

/* The tools */
const tools = [
  {
    name: "find_ferries",
    description: "Finds ferries from Batangas to one port. Use it before holding a seat.",
    inputSchema: {
      type: "object",
      properties: {
        to: { type: "string", enum: PORTS, description: "Where the person is going." },
        seats: { type: "integer", minimum: 1, default: 1, description: "How many people travel together." },
      },
      required: ["to"],
    },
    execute({ to, seats = 1 }) {
      if (!PORTS.includes(to)) return { error: "No ferries go there.", ports: PORTS };
      if (!Number.isInteger(seats) || seats < 1) return { error: "seats has to be a whole number, 1 or more." };
      const found = trips.filter((trip) => trip.to === to && trip.seats >= seats);
      $("to").value = to;
      render(found.map((trip) => trip.id));
      return { ferries: found.map(({ id, leaves, hours, fare, seats: left }) => ({ id, leaves, hours, fare_php: fare, seats_left: left })) };
    },
    annotations: { readOnlyHint: true },
    example: { to: "Calapan", seats: 2 },
  },
  {
    name: "hold_seats",
    description: "Holds seats on one ferry so the person can check and book them. Replaces an earlier hold.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "The ferry's id from find_ferries." },
        seats: { type: "integer", minimum: 1, description: "How many seats to hold." },
      },
      required: ["id", "seats"],
    },
    execute({ id, seats }) {
      const trip = trips.find((item) => item.id === id);
      if (!trip) return { error: "There is no ferry with that id. Call find_ferries first." };
      if (!Number.isInteger(seats) || seats < 1) return { error: "seats has to be a whole number, 1 or more." };
      const free = trip.seats + (hold?.trip === trip ? hold.seats : 0);
      if (free < seats) return { error: `Only ${free} left on that ferry.` };
      holdSeats(id, seats);
      return { held: seats, ferry: id, total_php: seats * trip.fare, next: "The person has to press Book." };
    },
    example: { id: "cal-0930", seats: 2 },
  },
  {
    name: "release_seats",
    description: "Lets go of the seats being held.",
    inputSchema: { type: "object", properties: {} },
    execute() {
      if (!hold) return { error: "Nothing is being held." };
      const { id } = hold.trip;
      letGo();
      render([id]);
      return { released: true };
    },
    example: {},
  },
];

/* Offer them to agents where the browser can */
async function register() {
  const context = document.modelContext;
  let count = 0;
  for (const { example, execute, ...tool } of tools) {
    try {
      await context.registerTool({
        ...tool,
        execute: (input) => {
          const result = execute(input ?? {});
          show(tool.name, input, result, "An agent called");
          return result;
        },
      });
      count += 1;
    } catch (error) {
      console.info(`${tool.name} was not registered: ${error.message}`);
    }
  }
  $("support").textContent = count
    ? "This browser has WebMCP, so an agent can call these tools right now."
    : "This browser has WebMCP but didn’t accept the tools. You can still call them here.";
}
if (document.modelContext?.registerTool) register();
else $("support").textContent = "This browser has no WebMCP yet, so only this panel can call the tools.";

/* The panel */
let picked = tools[0];
function pick(tool) {
  picked = tool;
  for (const button of $("tools").children) button.ariaPressed = String(button.textContent === tool.name);
  $("about").textContent = tool.description;
  $("input").value = JSON.stringify(tool.example, null, 2);
}
function show(name, input, result, who) {
  $("answer").textContent = `${who} ${name}(${JSON.stringify(input ?? {})})\n\n${JSON.stringify(result, null, 2)}`;
  $("answer").scrollTop = 0;
  $("status").textContent = result.error ?? `${name} answered: ${JSON.stringify(result)}`;
}
for (const tool of tools) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "button";
  button.textContent = tool.name;
  button.addEventListener("click", () => pick(tool));
  $("tools").append(button);
}
$("form").addEventListener("submit", (event) => {
  event.preventDefault();
  let input;
  try {
    input = JSON.parse($("input").value || "{}");
    if (typeof input !== "object" || !input) throw new Error();
  } catch {
    $("answer").textContent = $("status").textContent = "The input isn’t valid JSON. Check the quotes and commas.";
    return $("input").focus();
  }
  show(picked.name, input, picked.execute(input), "You called");
});
$("input").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    $("form").requestSubmit();
  }
});
pick(picked);
render();
