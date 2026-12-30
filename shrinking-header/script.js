// Only for browsers without scroll-driven animations
if (!CSS.supports("animation-timeline: scroll()")) {
  const top = document.querySelector(".top");
  new IntersectionObserver(([entry]) => {
    top.classList.toggle("is-small", entry.intersectionRatio < 0.6);
  }, { threshold: [0.6] }).observe(top);
}
