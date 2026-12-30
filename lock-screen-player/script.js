import { pick } from "../shared/pexels.js";
import { peaks, render, toFile, tracks } from "./music.js";

const $ = (id) => document.getElementById(id);
const audio = $("audio"), player = $("player"), canvas = $("wave"), context = canvas.getContext("2d");
const ALBUM = "Small gongs";
const session = navigator.mediaSession;
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
let at = -1, turn = 0;

for (const [i, track] of tracks.entries()) {
  const [photo] = pick(track.photo);
  track.image = Object.assign(new Image(), { src: photo.src, alt: "" });
  track.photoSrc = photo.src;
  $("art").append(track.image);
  const item = document.createElement("li"), button = document.createElement("button"), length = document.createElement("span");
  button.type = "button";
  length.textContent = clock(track.length);
  button.append(track.title, length);
  button.addEventListener("click", () => load(i, true));
  item.append(button);
  $("tracks").append(item);
  track.button = button;
}

/** Tracks are made the first time they are needed, then kept. */
const made = (track) => track.made ??= render(track).then((sound) => ({ url: URL.createObjectURL(toFile(sound)), peaks: peaks(sound), length: sound.duration }));

async function load(index, plays) {
  at = (index + tracks.length) % tracks.length;
  const track = tracks[at], mine = ++turn;
  $("title").textContent = track.title;
  $("set").textContent = ALBUM;
  $("length").textContent = clock(track.length);
  for (const other of tracks) {
    other.image.classList.toggle("is-on", other === track);
    other.button.ariaCurrent = String(other === track);
  }
  if (session) {
    session.metadata = new MediaMetadata({ title: track.title, artist: "Web experiments", album: ALBUM, artwork: [{ src: track.photoSrc, sizes: "900x1600", type: "image/webp" }] });
  }
  audio.pause();
  try {
    const ready = await made(track);
    if (mine !== turn) return; // Another track was chosen while this one was being made
    track.peaks = ready.peaks;
    track.length = ready.length;
    audio.src = ready.url;
    $("seek").max = ready.length;
    show();
    if (plays) await play();
    made(tracks[(at + 1) % tracks.length]);
  } catch {
    if (mine === turn) $("state").textContent = "This browser couldn’t make the track.";
  }
}

async function play() {
  try {
    await audio.play();
  } catch (error) {
    if (error.name !== "AbortError") $("state").textContent = "Press Play to start the sound.";
  }
}
const seekTo = (time) => {
  audio.currentTime = Math.max(0, Math.min(audio.duration || 0, time));
  show();
  tell();
};
const back = () => audio.currentTime > 3 ? seekTo(0) : load(at - 1, !audio.paused);

/* What the lock screen, headphones and media keys can press */
const actions = {
  play, pause: () => audio.pause(), stop: () => (audio.pause(), seekTo(0)),
  previoustrack: back, nexttrack: () => load(at + 1, !audio.paused || session.playbackState === "playing"),
  seekbackward: ({ seekOffset = 10 }) => seekTo(audio.currentTime - seekOffset),
  seekforward: ({ seekOffset = 10 }) => seekTo(audio.currentTime + seekOffset),
  seekto: ({ seekTime }) => seekTo(seekTime),
};
if (session) {
  for (const [name, act] of Object.entries(actions)) {
    try {
      session.setActionHandler(name, act);
    } catch {
      // Not every browser knows every button
    }
  }
}
/** The system draws its own progress bar from these three numbers. */
function tell() {
  if (!session?.setPositionState || !Number.isFinite(audio.duration)) return;
  session.setPositionState({ duration: audio.duration, position: Math.min(audio.currentTime, audio.duration), playbackRate: audio.playbackRate });
}

/* The page's own controls */
$("play").addEventListener("click", () => audio.paused ? play() : audio.pause());
$("prev").addEventListener("click", back);
$("next").addEventListener("click", () => load(at + 1, !audio.paused));
$("seek").addEventListener("input", () => seekTo($("seek").valueAsNumber));
$("seek").addEventListener("keydown", (event) => {
  const by = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[event.key];
  if (!by) return;
  event.preventDefault();
  seekTo(audio.currentTime + by);
});
document.addEventListener("keydown", (event) => {
  if (event.key !== " " || event.target.closest("button, a")) return;
  event.preventDefault();
  $("play").click();
});
let frame = 0;
const loop = () => {
  show();
  frame = audio.paused ? 0 : requestAnimationFrame(loop);
};
for (const type of ["play", "pause"]) {
  audio.addEventListener(type, () => {
    const isOn = !audio.paused;
    player.classList.toggle("is-playing", isOn);
    $("play").ariaLabel = isOn ? "Pause" : "Play";
    if (session) session.playbackState = isOn ? "playing" : "paused";
    tell();
    if (isOn && !frame) loop();
  });
}
audio.addEventListener("loadedmetadata", tell);
audio.addEventListener("playing", () => {
  $("state").textContent = session ? "Lock your screen, or use the media keys. The controls are there too." : "This browser doesn’t share its controls with the lock screen.";
});
audio.addEventListener("ended", () => load(at + 1, true));

function show() {
  const track = tracks[at], length = audio.duration || track.length, part = audio.currentTime / length;
  $("now").textContent = clock(audio.currentTime);
  $("length").textContent = clock(length);
  if (document.activeElement !== $("seek") || !$("seek").matches(":active")) $("seek").value = audio.currentTime;
  $("seek").setAttribute("aria-valuetext", `${clock(audio.currentTime)} of ${clock(length)}`);
  const ratio = devicePixelRatio, w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * ratio)) Object.assign(canvas, { width: Math.round(w * ratio), height: Math.round(h * ratio) });
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, w, h);
  if (!track.peaks) return;
  const step = w / track.peaks.length, ink = getComputedStyle(canvas).color;
  context.fillStyle = ink;
  track.peaks.forEach((peak, i) => {
    const tall = Math.max(3, peak ** 1.4 * h);
    // The bar being played fills from the left
    const done = Math.max(0, Math.min(1, part * track.peaks.length - i));
    context.globalAlpha = 0.24 + done * 0.76;
    context.beginPath();
    context.roundRect(i * step, (h - tall) / 2, step * 0.6, tall, step * 0.3);
    context.fill();
  });
  context.globalAlpha = 1;
}
new ResizeObserver(() => at >= 0 && show()).observe(canvas);
new MutationObserver(() => show()).observe(document.documentElement, { attributeFilter: ["data-theme"] });
load(0, false);
