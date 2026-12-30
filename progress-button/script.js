const maps = [
  { name: "Isla Banayad, whole island", size: 48 },
  { name: "Crater lake trails", size: 12 },
  { name: "Harbour and old town", size: 21 },
];
const list = document.getElementById("list");
const status = document.getElementById("status");
const TICK = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2.5 8.5 4 4 7-8.5"/></svg>';

for (const map of maps) {
  const row = document.createElement("li");
  row.className = "file";
  row.innerHTML = `<span>${map.name}<small>${map.size} MB</small></span>
    <button type="button" class="get"><span class="words"></span></button>`;
  list.append(row);
  const button = row.querySelector("button");
  let state = "ready";
  let done = 0;
  let timer = 0;

  const draw = () => {
    button.classList.toggle("is-busy", state === "busy");
    button.classList.toggle("is-done", state === "done");
    button.style.setProperty("--done", state === "busy" ? done : 0);
    if (state === "busy") {
      const percent = `${Math.floor(done * 100)}%`;
      if (!button.querySelector(".level")) {
        button.innerHTML = '<span class="words"></span><span class="level"></span><span class="words-over" aria-hidden="true"></span><span class="stop">Stop</span>';
      }
      // The same number twice: dark on grey, and white where the bar has passed
      button.querySelector(".words").textContent = percent;
      button.querySelector(".words-over").textContent = percent;
      button.setAttribute("aria-label", `Stop saving ${map.name}`);
    } else {
      button.innerHTML = state === "done"
        ? `<span class="words tick">${TICK}Saved</span>`
        : '<span class="words">Save offline</span>';
      button.setAttribute("aria-label", state === "done" ? `Saved: ${map.name}. Remove it.` : `Save offline: ${map.name}`);
    }
  };

  // A pretend download that speeds up and slows down like a real one
  const work = () => {
    const speed = 3 + 5 * Math.abs(Math.sin(performance.now() / 700));
    done = Math.min(1, done + speed * 0.05 / Math.sqrt(map.size) / 3.2);
    const half = done >= 0.5 && !work.saidHalf;
    if (half) {
      work.saidHalf = true;
      status.textContent = `${map.name}, half way`;
    }
    if (done >= 1) {
      clearInterval(timer);
      state = "done";
      status.textContent = `${map.name} saved`;
    }
    draw();
  };

  button.addEventListener("click", () => {
    clearInterval(timer);
    if (state === "ready") {
      state = "busy";
      done = 0;
      work.saidHalf = false;
      timer = setInterval(work, 50);
      status.textContent = `Saving ${map.name}`;
    } else {
      status.textContent = state === "busy" ? "Stopped" : `${map.name} removed`;
      state = "ready";
    }
    draw();
  });
  draw();
}
