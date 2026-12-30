// The parts move with scroll in CSS. This only marks the part being described.
const figure = document.getElementById("figure");
const parts = figure.querySelectorAll(".part");

const watcher = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    const name = target.dataset.part;
    if (name) figure.dataset.part = name;
    else delete figure.dataset.part;
    for (const part of parts) part.classList.toggle("is-named", part.dataset.name === name);
  }
}, { rootMargin: matchMedia("(max-width: 48rem)").matches ? "-60% 0px -35%" : "-48% 0px -48%" });

for (const step of document.querySelectorAll(".step")) watcher.observe(step);
