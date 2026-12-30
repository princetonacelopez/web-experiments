const $ = (id) => document.getElementById(id);
const PATHS = {
  working: "M12 3a9 9 0 1 0 9 9",
  done: "m5 12.5 4.5 4.5L19 7.5",
  failed: "m6 6 12 12M18 6 6 18",
  waiting: "M8 5v14M16 5v14",
};
const pesos = (n) => `₱${n.toLocaleString("en-PH")}`;

/** What the assistant does. Everything here is made up. */
const PLAN = [
  { name: "Read your dates and budget", time: 1100, asked: "Dates, people and most to spend", got: "12 to 14 February, 2 people, ₱45,000" },
  { name: "Look for flights to Basco", time: 2100, asked: "Manila to Basco, out Friday, back Sunday", got: "3 flights. The 6:15 am is cheapest at ₱11,400 each." },
  { name: "Check the weather on past dates", time: 1300, fails: "The weather service took too long to answer", asked: "Wind and rain, mid February, last 5 years", got: "Dry on 11 of 15 days. Windy most mornings." },
  { name: "Find a stone house to stay in", time: 1800, asked: "2 nights in Ivana or Savidug, under ₱3,000 a night", got: "2 are free. The one in Savidug is by the sea." },
  { name: "Book the flights", time: 1500, asks: { title: `Pay ${pesos(22800)} for two flights?`, text: "Manila to Basco, Friday 6:15 am. Back on Sunday, 9:40 am. These can’t be refunded." }, asked: "2 seats on the 6:15 am flight", got: "Booked. Seats 7A and 7B." },
  { name: "Write the plan", time: 1400, asked: "A plan for three days with costs", got: "Done. It is below." },
];
let run = null;

function mark(step, state) {
  step.el.className = `step is-${state}`;
  step.el.querySelector(".mark path").setAttribute("d", PATHS[state]);
}
function build(plan) {
  const el = document.createElement("li");
  el.innerHTML = `
    <svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><path/></svg>
    <details>
      <summary><span></span><small></small><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></summary>
      <dl class="detail"><dt>Asked for</dt><dd></dd><dt>Got back</dt><dd>Waiting</dd></dl>
    </details>`;
  el.querySelector("summary span").textContent = plan.name;
  const [asked, got] = el.querySelectorAll("dd");
  asked.textContent = plan.asked;
  $("steps").append(el);
  return { plan, el, got, time: el.querySelector("small") };
}
/** Waits, and throws if the run was stopped meanwhile. */
const wait = (ms, signal) => new Promise((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    reject(signal.reason);
  }, { once: true });
});
/** Shows a question under a step and waits for an answer. */
function ask(step, { title, text }, yes, no, signal) {
  const box = document.createElement("div");
  box.className = "ask";
  box.tabIndex = -1;
  box.role = "group";
  box.innerHTML = '<h3></h3><p></p><div><button type="button" class="button button--main"></button><button type="button" class="button"></button></div>';
  box.querySelector("h3").textContent = title;
  box.querySelector("p").textContent = text;
  box.ariaLabel = `${title} ${text}`;
  const [accept, refuse] = box.querySelectorAll("button");
  accept.textContent = yes;
  refuse.textContent = no;
  step.el.append(box);
  mark(step, "waiting");
  $("sum").textContent = "Waiting for you";
  box.focus({ preventScroll: true });
  box.scrollIntoView({ block: "nearest" });
  return new Promise((resolve, reject) => {
    const answer = (value) => {
      box.remove();
      $("stop").focus({ preventScroll: true });
      resolve(value);
    };
    accept.addEventListener("click", () => answer(true));
    refuse.addEventListener("click", () => answer(false));
    signal.addEventListener("abort", () => {
      box.remove();
      reject(signal.reason);
    }, { once: true });
  });
}

async function work(step, signal) {
  const { plan } = step;
  mark(step, "working");
  $("sum").textContent = `Step ${PLAN.indexOf(plan) + 1} of ${PLAN.length}`;
  const began = performance.now();
  const clock = setInterval(() => (step.time.textContent = `${((performance.now() - began) / 1000).toFixed(1)} s`), 100);
  try {
    await wait(plan.time, signal);
  } finally {
    clearInterval(clock);
  }
}
async function start() {
  const stopper = new AbortController();
  const { signal } = stopper;
  run = stopper;
  $("steps").replaceChildren();
  $("result").hidden = true;
  $("start").hidden = true;
  $("stop").hidden = false;
  $("stop").focus({ preventScroll: true });
  let booked = true;
  let weather = true;
  let step;
  try {
    for (const plan of PLAN) {
      step = build(plan);
      step.el.scrollIntoView({ block: "nearest" });
      if (plan.asks) {
        booked = await ask(step, plan.asks, "Pay and book", "Don’t book", signal);
        if (!booked) {
          mark(step, "failed");
          step.got.textContent = "You said no. Nothing was paid.";
          step.time.textContent = "Skipped";
          continue;
        }
      }
      await work(step, signal);
      if (plan.fails) {
        mark(step, "failed");
        step.got.textContent = plan.fails;
        weather = await ask(step, { title: `${plan.fails}.`, text: "The plan works without it, but it won’t say what to pack." }, "Try again", "Carry on without", signal);
        if (weather) await work(step, signal);
        else {
          mark(step, "failed");
          step.time.textContent = "Skipped";
          continue;
        }
      }
      mark(step, "done");
      step.got.textContent = plan.got;
      $("status").textContent = `${plan.name}. ${plan.got}`;
    }
    showResult(booked, weather);
    end("Finished");
  } catch (error) {
    if (error.name !== "AbortError") throw error;
    mark(step, "failed");
    step.time.textContent = "Stopped";
    step.got.textContent = "Stopped before it finished";
    end("Stopped");
  }
}
function showResult(booked, weather) {
  const rows = [
    [booked ? "Flights, booked" : "Flights, not booked yet", 22_800],
    ["Stone house in Savidug, 2 nights", 5_600],
    ["Tricycle tour of the north", 1_500],
    ["Food", 4_200],
  ];
  const total = rows.reduce((sum, row) => sum + row[1], 0);
  $("result").innerHTML = `
    <h2 id="result-heading" tabindex="-1">Your plan</h2>
    <p>${weather ? "Mornings are windy, so bring a jacket for the lighthouse. " : ""}${booked ? "Be at the airport by 4:45 on Friday." : "The 6:15 flight had seats left when it was checked. Book it yourself when you’re ready."}</p>
    <table><tbody>${[...rows, ["Total", total]].map(([name, cost]) => `<tr><th scope="row">${name}</th><td>${pesos(cost)}</td></tr>`).join("")}</tbody></table>`;
  $("result").hidden = false;
  $("result").scrollIntoView({ block: "nearest" });
}
function end(word) {
  run = null;
  $("sum").textContent = word;
  $("stop").hidden = true;
  $("start").hidden = false;
  $("start").textContent = "Start again";
  $("start").focus({ preventScroll: true });
  $("status").textContent = word;
}
$("start").addEventListener("click", start);
$("stop").addEventListener("click", () => run?.abort());
