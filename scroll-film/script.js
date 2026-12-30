const film = document.getElementById("film");
const video = document.getElementById("video");
const loading = document.getElementById("loading");
const lines = [...document.querySelectorAll(".line")];
const still = matchMedia("(prefers-reduced-motion: reduce)");
let shown = 0;
let isAsleep = true;

const place = () => {
  const box = film.getBoundingClientRect();
  return Math.min(1, Math.max(0, -box.top / (box.height - innerHeight)));
};
function frame() {
  const target = place();
  // With reduced motion the film jumps between a few stills instead of running
  const goal = still.matches ? Math.round(target * 6) / 6 : target;
  // Wheels move in jumps. Closing part of the gap each frame smooths them out.
  shown = still.matches || Math.abs(goal - shown) < 0.0005 ? goal : shown + (goal - shown) * 0.18;
  for (const line of lines) line.classList.toggle("is-now", target >= line.dataset.from - 0.001 && target <= Number(line.dataset.to) + 0.001);
  if (video.duration) {
    const time = shown * (video.duration - 0.06);
    // A new seek before the last one lands would only pile up
    if (!video.seeking && Math.abs(video.currentTime - time) > 0.02) video.currentTime = time;
  }
  const isSettled = shown === goal && !video.seeking && Math.abs(video.currentTime - shown * ((video.duration || 0.06) - 0.06)) <= 0.02;
  isAsleep = isSettled || !video.duration;
  if (!isAsleep) requestAnimationFrame(frame);
}
function wake() {
  if (!isAsleep) return;
  isAsleep = false;
  requestAnimationFrame(frame);
}
/** The whole film is fetched first, so every moment is ready no matter how fast you scroll. */
async function load() {
  const response = await fetch("./dandelion.webm");
  if (!response.ok) throw new Error(response.status);
  const size = Number(response.headers.get("content-length"));
  const parts = [];
  let got = 0;
  for (const reader = response.body.getReader(); ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    if (size) loading.textContent = `Loading the film, ${Math.min(100, Math.round((got / size) * 100))}%`;
  }
  video.src = URL.createObjectURL(new Blob(parts, { type: "video/webm" }));
  video.preload = "auto";
  video.load();
}
video.addEventListener("loadeddata", () => {
  loading.hidden = true;
  wake();
});
video.addEventListener("error", fail);
function fail() {
  loading.hidden = false;
  loading.textContent = "The film didn’t load. The story still scrolls.";
}
addEventListener("scroll", wake, { passive: true });
addEventListener("resize", wake);
frame();
load().catch(fail);
