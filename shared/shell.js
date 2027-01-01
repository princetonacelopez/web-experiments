// Loaded in <head> without defer, so a saved theme applies before first paint.
(() => {
  const root = document.documentElement;
  const KEY = "theme";
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark") root.dataset.theme = saved;
  } catch {
    // Storage can be blocked; the system theme still applies
  }

  const system = matchMedia("(prefers-color-scheme: dark)");
  const isDark = () => root.dataset.theme ? root.dataset.theme === "dark" : system.matches;

  // The name stays "Dark mode". Only the state changes.
  const describe = () => {
    for (const button of document.querySelectorAll("[data-theme-toggle]")) {
      button.setAttribute("aria-pressed", String(isDark()));
    }
  };
  document.addEventListener("DOMContentLoaded", describe);
  system.addEventListener("change", describe);

  globalThis.toggleTheme = () => {
    root.dataset.theme = isDark() ? "light" : "dark";
    describe();
    try {
      localStorage.setItem(KEY, root.dataset.theme);
    } catch {
      // The choice lasts until the page closes
    }
  };

  // The new colours open in a circle from the switch
  const toggleFrom = (button) => {
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      globalThis.toggleTheme();
      return;
    }
    const box = button.getBoundingClientRect();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const change = root.dataset.themeChange = String(performance.now());
    const transition = document.startViewTransition(() => globalThis.toggleTheme());
    transition.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
        {
          duration: 540,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          pseudoElement: "::view-transition-new(root)",
        },
      );
    }).catch(() => {}); // A second press cuts the first one short
    transition.finished.finally(() => {
      if (root.dataset.themeChange === change) delete root.dataset.themeChange;
    });
  };

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-theme-toggle]");
    if (button) toggleFrom(button);
  });
})();
