// The accordion itself is only HTML and CSS. This adds one button.
const all = [...document.querySelectorAll("details")];
const button = document.getElementById("all");
button.hidden = false;

const allOpen = () => all.every((item) => item.open);

button.addEventListener("click", () => {
  const open = !allOpen();
  // Details that share a name close each other, so let go of it first
  for (const item of all) item.removeAttribute("name");
  for (const item of all) item.open = open;
  if (!open) for (const item of all) item.name = "cabin";
});

for (const item of all) {
  item.addEventListener("toggle", () => {
    button.textContent = allOpen() ? "Close all" : "Open all";
  });
}
