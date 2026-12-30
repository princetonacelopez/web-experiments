// Days are whole numbers since 1970 in UTC, so clock changes can't move them.
const DAY = 86_400_000;
const toDay = (y, m, d) => Math.round(Date.UTC(y, m, d) / DAY);
const toDate = (day) => new Date(day * DAY);
const format = (options) => {
  const formatter = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options });
  return (day) => formatter.format(toDate(day));
};
const long = format({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
const short = format({ weekday: "short", day: "numeric", month: "short" });
const monthName = format({ month: "long", year: "numeric" });
const money = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 });

const $ = (id) => document.getElementById(id);
const now = new Date();
const today = toDay(now.getFullYear(), now.getMonth(), now.getDate());
const lastDay = today + 365;

// Made-up bookings: a few nights at a time, the same on every visit that day
const booked = new Set();
for (const [from, nights] of [[4, 2], [13, 3], [24, 1], [31, 4], [47, 2], [58, 5], [75, 3], [96, 2], [120, 7]]) {
  for (let i = 0; i < nights; i += 1) booked.add(today + from + i);
}
const rate = (night) => [5, 6].includes(toDate(night).getUTCDay()) ? 3200 : 2400;
const isFree = (day) => day >= today && day <= lastDay && !booked.has(day);
/** Every night from the first up to, not including, the last must be free. */
const canStay = (from, to) => {
  for (let night = from; night < to; night += 1) if (!isFree(night)) return false;
  return to > from && to <= lastDay;
};

let start = null;
let end = null;
let preview = null; // Day under the pointer or focus, while choosing the end
let focusDay = today;
let shown = { y: now.getFullYear(), m: now.getMonth() };

const isAllowed = (day) =>
  isFree(day) || (start !== null && end === null && canStay(start, day));

function choose(day) {
  if (!isAllowed(day)) return;
  if (start === null || end !== null || day <= start || !canStay(start, day)) {
    if (!isFree(day)) return;
    start = day;
    end = null;
  } else end = day;
  preview = null;
  paint();
  $("status").textContent = end === null
    ? `Arrive ${long(start)}. Now choose the day you leave.`
    : `${summary()}.`;
}
const summary = () => {
  const nights = end - start;
  return `${short(start)} to ${short(end)}, ${nights} ${nights === 1 ? "night" : "nights"}, ${money.format(total())}`;
};
const total = () => {
  let sum = 0;
  for (let night = start; night < end; night += 1) sum += rate(night);
  return sum;
};

/* Draw two months */
const chevron = (d) => `<svg width="8" height="14" viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
function draw() {
  $("months").innerHTML = [0, 1].map((offset) => {
    const first = toDay(shown.y, shown.m + offset, 1);
    const length = toDay(shown.y, shown.m + offset + 1, 1) - first;
    const lead = (toDate(first).getUTCDay() + 6) % 7; // Weeks start on Monday
    const cells = [...Array(lead).fill(null), ...Array.from({ length }, (_, i) => first + i)];
    while (cells.length % 7) cells.push(null);
    const rows = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return `<div class="month">
      <div class="head">
        ${offset ? "" : `<button type="button" id="before" aria-label="Previous month">${chevron("M7 1 1 7l6 6")}</button>`}
        <h2 id="month-${offset}" aria-live="polite">${monthName(first)}</h2>
        <button type="button" class="after" aria-label="Next month">${chevron("m1 1 6 6-6 6")}</button>
      </div>
      <table role="grid" aria-labelledby="month-${offset}">
        <thead><tr>${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => `<th scope="col">${d}</th>`).join("")}</tr></thead>
        <tbody>${rows.map((row) => `<tr>${row.map((day) => `<td role="gridcell">${day === null ? "" : `<button type="button" class="day" data-day="${day}">${toDate(day).getUTCDate()}</button>`}</td>`).join("")}</tr>`).join("")}</tbody>
      </table>
    </div>`;
  }).join("");
  const [firstAfter] = document.querySelectorAll(".after");
  // The arrow sits beside the last month that is showing
  const twoUp = matchMedia("(min-width: 48.01rem)").matches;
  firstAfter.hidden = twoUp;
  $("before").disabled = shown.y * 12 + shown.m <= now.getFullYear() * 12 + now.getMonth();
  paint();
}

function paint() {
  const until = end ?? (preview !== null && start !== null && canStay(start, preview) ? preview : null);
  for (const button of document.querySelectorAll(".day")) {
    const day = Number(button.dataset.day);
    const isStart = day === start;
    const isEnd = day === until;
    button.classList.toggle("is-start", isStart);
    button.classList.toggle("is-only", isStart && until === null);
    button.classList.toggle("is-end", isEnd);
    button.classList.toggle("is-in", start !== null && until !== null && day > start && day < until);
    button.classList.toggle("is-past", day < today);
    button.setAttribute("aria-disabled", String(!isAllowed(day)));
    button.tabIndex = day === focusDay ? 0 : -1;
    button.parentElement.setAttribute("aria-selected", String(day === start || (end !== null && day > start && day <= end)));
    const state = day < today ? "past" : booked.has(day) ? "booked" : money.format(rate(day));
    button.setAttribute("aria-label", `${long(day)}, ${isStart ? "arrive" : day === end ? "leave" : state}`);
  }
  $("arrive").textContent = start === null ? "Choose a day" : short(start);
  $("leave").textContent = end === null ? (start === null ? "Then a later day" : "Choose a day") : short(end);
  $("total").textContent = end === null ? "0 nights" : `${money.format(total())} for ${end - start} ${end - start === 1 ? "night" : "nights"}`;
  $("clear").disabled = start === null;
}

function turn(by) {
  const month = new Date(Date.UTC(shown.y, shown.m + by, 1));
  shown = { y: month.getUTCFullYear(), m: month.getUTCMonth() };
  draw();
}

/** Move keyboard focus to a day, turning the page if it is not showing. */
function goTo(day) {
  focusDay = Math.max(today, Math.min(lastDay, day));
  const find = () => [...document.querySelectorAll(`[data-day="${focusDay}"]`)].find((el) => el.offsetParent);
  if (!find()) {
    const date = toDate(focusDay);
    const by = (date.getUTCFullYear() - shown.y) * 12 + date.getUTCMonth() - shown.m;
    const twoUp = matchMedia("(min-width: 48.01rem)").matches;
    turn(by > 0 && twoUp ? by - 1 : by);
  }
  preview = focusDay;
  paint();
  find()?.focus();
}

const months = $("months");
months.addEventListener("click", (event) => {
  const day = event.target.closest(".day");
  if (day) {
    if (dragged) return void (dragged = false);
    focusDay = Number(day.dataset.day);
    choose(focusDay);
  } else if (event.target.closest("#before")) {
    turn(-1);
    ($("before").disabled ? [...document.querySelectorAll(".after")].find((el) => el.offsetParent) : $("before")).focus();
  } else if (event.target.closest(".after")) {
    turn(1);
    [...document.querySelectorAll(".after")].find((el) => el.offsetParent).focus();
  }
});
months.addEventListener("keydown", (event) => {
  const button = event.target.closest(".day");
  if (!button || event.ctrlKey || event.metaKey || event.altKey) return;
  const day = Number(button.dataset.day);
  const date = toDate(day);
  const monthAway = (by) => {
    const y = date.getUTCFullYear();
    const m = date.getUTCMonth() + by;
    const length = toDay(y, m + 1, 1) - toDay(y, m, 1);
    return toDay(y, m, Math.min(date.getUTCDate(), length));
  };
  const weekday = (date.getUTCDay() + 6) % 7;
  const target = {
    ArrowLeft: day - 1,
    ArrowRight: day + 1,
    ArrowUp: day - 7,
    ArrowDown: day + 7,
    Home: day - weekday,
    End: day + 6 - weekday,
    PageUp: monthAway(-1),
    PageDown: monthAway(1),
  }[event.key];
  if (event.key === "Escape" && start !== null && end === null) $("clear").click();
  if (target === undefined) return;
  event.preventDefault();
  goTo(target);
});

/* Hover shows the range. Dragging picks both ends in one go. */
let drag = null;
let dragged = false;
months.addEventListener("pointerdown", (event) => {
  const button = event.target.closest(".day");
  dragged = false;
  if (!button || event.button !== 0) return;
  if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId);
  drag = { id: event.pointerId, from: Number(button.dataset.day), was: [start, end] };
});
addEventListener("pointermove", (event) => {
  const button = document.elementFromPoint(event.clientX, event.clientY)?.closest?.(".day");
  const day = button ? Number(button.dataset.day) : null;
  if (drag?.id === event.pointerId && day !== null && day !== drag.from && isFree(drag.from)) {
    dragged = true;
    [start, end] = [drag.from, null];
  }
  if (day === preview || start === null || end !== null) return;
  if (event.pointerType === "touch" && !dragged) return;
  preview = day;
  paint();
});
addEventListener("pointerup", (event) => {
  if (event.pointerId !== drag?.id) return;
  if (dragged && preview !== null) choose(preview);
  drag = null;
  setTimeout(() => (dragged = false));
});
addEventListener("pointercancel", () => {
  if (dragged) [start, end] = drag.was;
  drag = null;
  dragged = false;
  paint();
});

$("clear").addEventListener("click", () => {
  start = end = preview = null;
  paint();
  $("status").textContent = "Dates cleared";
  goTo(focusDay);
});
matchMedia("(min-width: 48.01rem)").addEventListener("change", draw);
while (!isFree(focusDay)) focusDay += 1;
draw();
