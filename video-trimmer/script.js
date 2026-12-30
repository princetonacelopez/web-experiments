import { makeWebM } from "./webm.js";

const $ = (id) => document.getElementById(id);
const video = $("video");
const strip = $("strip");
const LEAST = 0.3; // Seconds
const RATE = 30;
let length = 0;
let from = 0;
let to = 0;
let name = "sample";
let job = null;
const time = (seconds) => `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, "0")}`;

/* The video element that makes pictures, so the one you watch is left alone */
const worker = document.createElement("video");
Object.assign(worker, { muted: true, playsInline: true, preload: "auto" });
const seek = (at) =>
  new Promise((resolve, reject) => {
    const done = () => {
      worker.removeEventListener("seeked", done);
      worker.removeEventListener("error", fail);
      resolve();
    };
    const fail = () => reject(new Error("The video could not be read"));
    worker.addEventListener("seeked", done);
    worker.addEventListener("error", fail);
    worker.currentTime = at;
  });

let loading = 0;
async function load(url, title) {
  const mine = loading += 1;
  job?.abort();
  $("message").textContent = "";
  video.src = worker.src = url;
  try {
    await Promise.all([video, worker].map((el) =>
      new Promise((resolve, reject) => {
        el.addEventListener("loadeddata", resolve, { once: true });
        el.addEventListener("error", () => reject(new Error()), { once: true });
      })
    ));
  } catch {
    if (mine === loading) $("message").textContent = `${title} isn’t a video this browser can play. Try an MP4 or WebM.`;
    return;
  }
  // Files made by MediaRecorder don't say how long they are until you jump to the end
  if (!Number.isFinite(video.duration)) {
    await new Promise((resolve) => {
      video.addEventListener("durationchange", resolve, { once: true });
      video.currentTime = 1e6;
    });
  }
  name = title.replace(/\.[^.]+$/, "");
  length = video.duration;
  from = length * 0.25;
  to = length * 0.75;
  video.currentTime = from;
  update();
  await paintStrip(mine);
}

async function paintStrip(mine) {
  const canvas = $("frames");
  const { clientWidth: w, clientHeight: h } = canvas;
  const dpr = Math.min(2, devicePixelRatio);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const pen = canvas.getContext("2d");
  const wide = h * (worker.videoWidth / worker.videoHeight);
  const count = Math.ceil(w / wide);
  for (let i = 0; i < count; i += 1) {
    await seek(Math.min(length - 0.05, (i + 0.5) * wide / w * length));
    if (mine !== loading) return;
    pen.drawImage(worker, i * wide * dpr, 0, wide * dpr, h * dpr);
  }
}

function update() {
  strip.style.setProperty("--from", from / length);
  strip.style.setProperty("--to", to / length);
  for (const [handle, value, low, high] of [[$("start"), from, 0, to - LEAST], [$("end"), to, from + LEAST, length]]) {
    handle.style.setProperty("--at", value / length);
    handle.setAttribute("aria-valuemin", low.toFixed(1));
    handle.setAttribute("aria-valuemax", high.toFixed(1));
    handle.setAttribute("aria-valuenow", value.toFixed(1));
    handle.setAttribute("aria-valuetext", `${value.toFixed(1)} seconds`);
  }
  $("from").textContent = `Starts ${time(from)}`;
  $("to").textContent = `Ends ${time(to)}`;
  $("length").textContent = `${(to - from).toFixed(1)} seconds`;
  showHead();
}
const showHead = () => strip.style.setProperty("--now", Math.max(0, Math.min(1, video.currentTime / length)));

const setStart = (value) => {
  from = Math.max(0, Math.min(to - LEAST, value));
  video.currentTime = from;
  update();
};
const setEnd = (value) => {
  to = Math.min(length, Math.max(from + LEAST, value));
  video.currentTime = Math.max(from, to - 0.03);
  update();
};
const slide = (value) => {
  const size = to - from;
  from = Math.max(0, Math.min(length - size, value));
  to = from + size;
  video.currentTime = from;
  update();
};

/* Drag either end, or the part in the middle. Elsewhere, a press moves the
   playhead. */
let held = null;
strip.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || held || !length) return;
  const box = strip.getBoundingClientRect();
  const at = (event.clientX - box.left) / box.width * length;
  const kind = event.target.id === "start" || event.target.id === "end" ? event.target.id : event.target.id === "chosen" ? "all" : "head";
  held = { id: event.pointerId, kind, offset: { start: from, end: to, all: from, head: at }[kind] - at, moved: false, x: event.clientX };
  strip.setPointerCapture(event.pointerId);
  video.pause();
  if (kind === "head") video.currentTime = at;
  if (kind === "start" || kind === "end") event.target.focus();
});
strip.addEventListener("pointermove", (event) => {
  if (event.pointerId !== held?.id) return;
  const box = strip.getBoundingClientRect();
  const at = (event.clientX - box.left) / box.width * length + held.offset;
  if (Math.abs(event.clientX - held.x) > 3) held.moved = true;
  if (!held.moved) return;
  if (held.kind === "start") setStart(at);
  else if (held.kind === "end") setEnd(at);
  else if (held.kind === "all") slide(at);
  else video.currentTime = Math.max(0, Math.min(length, at));
});
for (const type of ["pointerup", "pointercancel"]) {
  strip.addEventListener(type, (event) => {
    if (event.pointerId !== held?.id) return;
    if (held.kind === "all" && !held.moved) {
      const box = strip.getBoundingClientRect();
      video.currentTime = (event.clientX - box.left) / box.width * length;
    }
    held = null;
  });
}
for (const [handle, set, get] of [[$("start"), setStart, () => from], [$("end"), setEnd, () => to]]) {
  handle.addEventListener("keydown", (event) => {
    const step = event.shiftKey ? 1 : 0.1;
    const value = {
      ArrowLeft: get() - step, ArrowDown: get() - step, ArrowRight: get() + step, ArrowUp: get() + step,
      PageDown: get() - 1, PageUp: get() + 1, Home: 0, End: length,
    }[event.key];
    if (value === undefined) return;
    event.preventDefault();
    video.pause();
    set(value);
  });
}

/* Playing always stays inside the chosen part */
const watch = () => {
  if (video.currentTime >= to || video.currentTime < from - 0.05) video.currentTime = from;
  showHead();
  if (!video.paused) requestAnimationFrame(watch);
};
video.addEventListener("play", () => {
  $("play").textContent = "Pause";
  watch();
});
video.addEventListener("pause", () => ($("play").textContent = "Play"));
video.addEventListener("ended", () => video.play());
video.addEventListener("timeupdate", showHead);
video.addEventListener("seeked", showHead);
const toggle = () => (video.paused ? video.play().catch(() => {}) : video.pause());
$("play").addEventListener("click", toggle);
video.addEventListener("click", toggle);

/* Saving: draw every frame, let WebCodecs compress it, and wrap it in a file */
async function findCodec(width, height) {
  if (!("VideoEncoder" in globalThis)) return null;
  const settings = { width, height, bitrate: Math.round(width * height * RATE * 0.09), framerate: RATE };
  for (const [codec, id] of [["vp09.00.40.08", "V_VP9"], ["vp8", "V_VP8"]]) {
    const { supported } = await VideoEncoder.isConfigSupported({ ...settings, codec }).catch(() => ({}));
    if (supported) return { config: { ...settings, codec }, id };
  }
  return null;
}
async function save() {
  // Codecs want even sizes. Anything above 1080p is made smaller.
  const scale = Math.min(1, 1920 / Math.max(worker.videoWidth, worker.videoHeight));
  const width = Math.round(worker.videoWidth * scale / 2) * 2;
  const height = Math.round(worker.videoHeight * scale / 2) * 2;
  const found = await findCodec(width, height);
  if (!found) {
    $("message").textContent = "This browser can’t save video. Try a recent Chrome, Edge, Firefox or Safari on a computer.";
    return;
  }
  video.pause();
  job = new AbortController();
  const { signal } = job;
  const start = from;
  const total = Math.max(1, Math.round((to - from) * RATE));
  $("save").textContent = "Stop saving";
  $("progress").hidden = false;
  $("message").textContent = "";
  const frames = [];
  let problem = null;
  const encoder = new VideoEncoder({
    output(chunk) {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      frames.push({ data, time: Math.round(chunk.timestamp / 1000), isKey: chunk.type === "key" });
    },
    error: (error) => (problem = error),
  });
  encoder.configure(found.config);
  const canvas = new OffscreenCanvas(width, height);
  const pen = canvas.getContext("2d");
  try {
    for (let i = 0; i < total; i += 1) {
      signal.throwIfAborted();
      if (problem) throw problem;
      await seek(Math.min(length - 0.001, start + (i + 0.5) / RATE));
      pen.drawImage(worker, 0, 0, width, height);
      const frame = new VideoFrame(canvas, { timestamp: Math.round(i / RATE * 1e6), duration: Math.round(1e6 / RATE) });
      encoder.encode(frame, { keyFrame: i % (RATE * 2) === 0 });
      frame.close();
      // Don't let pictures pile up in memory
      while (encoder.encodeQueueSize > 4) await new Promise((resolve) => setTimeout(resolve, 5));
      $("progress").value = (i + 1) / total;
    }
    await encoder.flush();
    const blob = makeWebM({ frames, width, height, codec: found.id, length: total / RATE * 1000 });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${name}-trimmed.webm`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    $("message").textContent = `Saved ${link.download}, ${(total / RATE).toFixed(1)} seconds, ${(blob.size / 1e6).toFixed(1)} MB. It has no sound.`;
  } catch (error) {
    $("message").textContent = error.name === "AbortError" ? "Stopped. Nothing was saved." : "This video couldn’t be saved. The original is unchanged.";
  }
  if (encoder.state !== "closed") encoder.close();
  job = null;
  $("save").textContent = "Save this part";
  $("progress").hidden = true;
  $("progress").value = 0;
}
$("save").addEventListener("click", () => (job ? job.abort() : save()));

$("choose").addEventListener("click", () => $("file").click());
let link = null;
const open = (file) => {
  if (link) URL.revokeObjectURL(link);
  link = URL.createObjectURL(file);
  load(link, file.name);
};
$("file").addEventListener("change", () => {
  if ($("file").files[0]) open($("file").files[0]);
  $("file").value = "";
});
addEventListener("dragover", (event) => event.preventDefault());
addEventListener("drop", (event) => {
  event.preventDefault();
  if (event.dataTransfer.files[0]) open(event.dataTransfer.files[0]);
});
let width = 0;
new ResizeObserver(() => {
  if (width && width !== strip.clientWidth && length && !job) paintStrip(loading);
  width = strip.clientWidth;
}).observe(strip);
load("./sample.webm", "sample.webm");
