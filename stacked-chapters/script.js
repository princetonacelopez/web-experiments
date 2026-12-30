import { photos } from "../shared/photos.js";

const CHAPTERS = [
  ["andromeda", "2.5 million years", "Andromeda", "The light in this photo set out before there were people to see it.", "#1c2340"],
  ["horsehead", "1,400 years", "Horsehead Nebula", "When it left, nobody had printed a book yet in Europe.", "#4a1f2b"],
  ["ganymede", "About 40 minutes", "Ganymede", "Jupiter’s largest moon. The wait changes as the planets move around the Sun.", "#3d372f"],
  ["corona", "8 minutes", "The Sun", "If it went out, you would have time to make coffee before you noticed.", "#26303a"],
  ["bahamas", "A thousandth of a second", "The Bahamas, from orbit", "Close enough that it hardly counts as a journey.", "#0c4a5c"],
];
const stack = document.getElementById("stack");
stack.style.setProperty("--n", CHAPTERS.length);
CHAPTERS.forEach(([id, time, name, words, colour], i) => {
  const { src, alt, width, height } = photos.find((photo) => photo.id === id);
  const item = document.createElement("li");
  item.className = "chapter";
  item.style.cssText = `--i: ${i}; --card: ${colour}`;
  item.innerHTML = `<div class="card"><div class="words"><h2>${time}</h2><div><strong>${name}</strong><p>${words}</p></div></div><img src="${src}" alt="${alt}" width="${width}" height="${height}"></div>`;
  stack.append(item);
});
