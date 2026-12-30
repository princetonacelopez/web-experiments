// The theme switch on the list of experiments. toggleTheme comes from shell.js.
const button = document.querySelector(".theme-toggle"), root = document.documentElement;
const system = matchMedia("(prefers-color-scheme: dark)");
const label = () => {
  const isDark = root.dataset.theme ? root.dataset.theme === "dark" : system.matches;
  button.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
};
label();
system.addEventListener("change", label);

button.addEventListener("click", () => {
  const change = () => {
    globalThis.toggleTheme();
    label();
  };
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  const box = button.getBoundingClientRect(), x = box.x + box.width / 2, y = box.y + box.height / 2;
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(change).ready.then(() => {
    root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 540, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" });
  }).catch(() => {}); // A second press cuts the first one short
});
