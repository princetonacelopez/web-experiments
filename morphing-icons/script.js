/* Each icon is a list of strokes, and each stroke a list of points. Both ends of
   a pair have the same strokes with the same number of points, so every point
   knows where to go. `fill` strokes are closed shapes, `curve` ones bend. */
const pairs = [
  {
    names: ["Play", "Pause"],
    kind: "fill",
    from: [[6.5, 5, 12.5, 8.5, 12.5, 15.5, 6.5, 19], [12.5, 8.5, 18.5, 12, 18.5, 12, 12.5, 15.5]],
    to: [[6.5, 5.5, 9.5, 5.5, 9.5, 18.5, 6.5, 18.5], [14.5, 5.5, 17.5, 5.5, 17.5, 18.5, 14.5, 18.5]],
  },
  {
    names: ["Menu", "Close"],
    kind: "line",
    from: [[4, 6.5, 20, 6.5], [4, 12, 20, 12], [4, 17.5, 20, 17.5]],
    to: [[6, 6, 18, 18], [12, 12, 12, 12], [6, 18, 18, 6]],
  },
  {
    names: ["Add", "Added"],
    kind: "line",
    from: [[12, 5, 12, 19], [5, 12, 19, 12]],
    to: [[10, 17.5, 4.5, 12], [10, 17.5, 19.5, 7]],
  },
  {
    names: ["Mute", "Unmute"],
    kind: "curve",
    solid: "M4 9.5v5h3.5l4.5 4v-13L7.5 9.5Z",
    from: [[15.5, 9, 17.8, 12, 15.5, 15], [18, 6.5, 22.2, 12, 18, 17.5]],
    to: [[16, 9.5, 18.5, 12, 21, 14.5], [21, 9.5, 18.5, 12, 16, 14.5]],
  },
];

const draw = {
  fill: (p) => `M${p[0]} ${p[1]}L${p[2]} ${p[3]}L${p[4]} ${p[5]}L${p[6]} ${p[7]}Z`,
  line: (p) => `M${p[0]} ${p[1]}L${p[2]} ${p[3]}`,
  curve: (p) => `M${p[0]} ${p[1]}Q${p[2]} ${p[3]} ${p[4]} ${p[5]}`,
};
const holder = document.getElementById("icons");
const slider = document.getElementById("mix");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

const icons = pairs.map((pair) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "icon";
  button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">${
    pair.solid ? `<path d="${pair.solid}" fill="currentColor"/>` : ""
  }<path class="moving"${pair.kind === "fill" ? ' fill="currentColor"' : ""}/></svg><span></span>`;
  holder.append(button);
  const path = button.querySelector(".moving");
  const label = button.querySelector("span");
  const icon = { mix: 0, speed: 0, goal: 0 };
  icon.render = () => {
    path.setAttribute(
      "d",
      pair.from.map((stroke, i) =>
        draw[pair.kind](stroke.map((n, j) => (n + (pair.to[i][j] - n) * icon.mix).toFixed(2)))
      ).join(""),
    );
    label.textContent = pair.names[icon.goal];
  };
  button.addEventListener("click", () => {
    icon.goal = 1 - icon.goal;
    start();
  });
  icon.render();
  return icon;
});

/* A spring moves every icon towards its goal, so a second click mid-way turns
   it round without a jump. */
let frame = 0;
let last = 0;
function start() {
  if (reduced.matches) {
    for (const icon of icons) Object.assign(icon, { mix: icon.goal, speed: 0 });
    for (const icon of icons) icon.render();
    return;
  }
  if (frame) return;
  last = performance.now();
  frame = requestAnimationFrame(tick);
}
function tick(now) {
  let busy = false;
  let time = Math.min(0.05, Math.max(0, now - last) / 1000);
  last = now;
  for (; time > 0; time -= 0.004) {
    const dt = Math.min(0.004, time);
    for (const icon of icons) {
      icon.speed += (420 * (icon.goal - icon.mix) - 26 * icon.speed) * dt;
      icon.mix += icon.speed * dt;
    }
  }
  for (const icon of icons) {
    if (Math.abs(icon.goal - icon.mix) > 0.001 || Math.abs(icon.speed) > 0.01) busy = true;
    else icon.mix = icon.goal;
    icon.render();
  }
  frame = busy ? requestAnimationFrame(tick) : 0;
}

slider.addEventListener("input", () => {
  cancelAnimationFrame(frame);
  frame = 0;
  for (const icon of icons) {
    icon.mix = Number(slider.value) / 100;
    icon.speed = 0;
    icon.goal = Math.round(icon.mix);
    icon.render();
  }
});
slider.addEventListener("change", () => {
  if (Number(slider.value) % 100) return; // Leave it where it was put
  start();
});
