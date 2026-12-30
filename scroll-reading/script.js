import { stills } from "../shared/pexels.js";

for (const paragraph of document.querySelectorAll("[data-text]")) {
  const text = paragraph.textContent;
  const parts = text.split(/\s+/);
  // Screen readers get one plain sentence. The separate words are only for the eyes.
  const plain = document.createElement("span");
  plain.className = "sr-only";
  plain.textContent = text.replace(/\{[^}]*\} /g, "");
  const show = document.createElement("span");
  show.ariaHidden = "true";
  show.style.setProperty("--n", parts.length);
  parts.forEach((part, i) => {
    const id = part.match(/^\{(.+)\}$/)?.[1];
    const word = document.createElement("span");
    word.className = id ? "picture" : "word";
    if (id) word.style.backgroundImage = `url("${stills.find((item) => item.id === id).src}")`;
    else word.textContent = part;
    word.style.setProperty("--i", i);
    show.append(word, " ");
  });
  paragraph.replaceChildren(plain, show);
}
