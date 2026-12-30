import { keySentences } from "./key-sentences.js";

const $ = (id) => document.getElementById(id);
const source = $("source");
const result = $("result");
const run = $("run");

source.value = `Hi everyone,

The water company will replace the main pipe on Acacia Street next week. Work starts on Tuesday 12 January at 7 am and should finish by Thursday evening. There will be no running water between 8 am and 4 pm on all three days.

Please store enough water for the day before 8 am. The building tank will be kept full, but it only covers the toilets on the ground floor. Two water trucks will park outside the sari-sari store from 9 am, and you can fill your own containers for free.

Cars can't use Acacia Street while the road is open. Park on Narra Street or in the church car park, which Father Ben has kindly offered. The school service will pick up children at the corner of Narra and Molave instead of at the gate.

If someone in your home needs water for medical reasons, tell Liza in unit 4 by Sunday so that she can arrange a delivery. When the water comes back, let the tap run for five minutes before you drink it. It may look brown at first.

Thank you for your patience,
Marites`;

const OPTIONS = {
  type: "key-points",
  format: "plain-text",
  length: "short",
  expectedInputLanguages: ["en"],
  outputLanguage: "en",
};
let availability = "unavailable";
let summarizer = null;

async function checkSupport() {
  if ("Summarizer" in globalThis) {
    availability = await Summarizer.availability(OPTIONS)
      .catch(() => null) ?? "unavailable";
  }
  $("how").textContent = {
    available: "Written by a model on this device.",
    downloadable:
      "Written by a model on this device. The first summary downloads it, which can take a few minutes.",
    downloading: "Your browser is downloading the model.",
  }[availability] ??
    "This browser has no built-in summariser, so this picks the key sentences from your text.";
}

function show(points) {
  const list = document.createElement("ul");
  for (const point of points) {
    const item = document.createElement("li");
    item.textContent = point;
    list.append(item);
  }
  result.replaceChildren(list);
}

const toPoints = (text) =>
  text.split("\n").map((line) => line.replace(/^\s*[-*•]\s*/, "").trim())
    .filter(Boolean);

async function summarise(text) {
  await support;
  if (availability === "unavailable") {
    show(keySentences(text));
    return;
  }
  run.textContent = "Preparing";
  summarizer ??= await Summarizer.create({
    ...OPTIONS,
    monitor(monitor) {
      monitor.addEventListener("downloadprogress", ({ loaded }) => {
        run.textContent = `Downloading ${Math.round(loaded * 100)}%`;
      });
    },
  });
  run.textContent = "Summarising";
  let summary = "";
  for await (const chunk of summarizer.summarizeStreaming(text)) {
    summary += chunk;
    show(toPoints(summary));
  }
}

let busy = false;
$("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = source.value.trim();
  if (busy || !text) return;
  busy = true;
  run.setAttribute("aria-disabled", "true");
  $("status").textContent = "";
  try {
    await summarise(text);
  } catch (error) {
    console.warn(error);
    show(keySentences(text));
    $("how").textContent =
      "The built-in summariser stopped, so these are key sentences from your text.";
  }
  $("status").textContent = `Main points: ${
    [...result.querySelectorAll("li")].map((li) => li.textContent).join(" ")
  }`;
  busy = false;
  run.removeAttribute("aria-disabled");
  run.textContent = "Summarise";
});

source.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    $("form").requestSubmit();
  }
});

const count = () => {
  const words = source.value.trim().split(/\s+/).filter(Boolean).length;
  $("count").textContent = `${words} ${words === 1 ? "word" : "words"}`;
};
source.addEventListener("input", count);
count();
const support = checkSupport();
