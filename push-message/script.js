import { commandFor, makeSender, publicBytes } from "./push.js";

const $ = (id) => document.getElementById(id);
const say = (words) => $("said").textContent = words;
const message = () => ({ title: $("title").value.trim(), body: $("body").value.trim(), actions: [$("one").value.trim(), $("two").value.trim()].filter(Boolean) });
const canNotify = "Notification" in globalThis && "serviceWorker" in navigator;
const canPush = canNotify && "PushManager" in globalThis;

/* The preview */
function preview() {
  const { title, body, actions } = message();
  $("p-title").textContent = title || "No title yet";
  $("p-body").textContent = body;
  $("p-buttons").replaceChildren(...actions.map((words) => Object.assign(document.createElement("span"), { textContent: words })));
}
$("form").addEventListener("input", () => {
  preview();
  refresh();
});
preview();

/* What came back */
function log(words) {
  const row = document.createElement("li");
  const time = document.createElement("time");
  time.textContent = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date());
  row.append(words, time);
  $("log").prepend(row);
  $("quiet").hidden = true;
  say("");
}
if (location.hash.length > 1) {
  // The page was closed when the notification was pressed
  try {
    log(decodeURIComponent(location.hash.slice(1)).slice(0, 80));
  } catch {
    // A damaged address says nothing useful
  }
  history.replaceState(null, "", location.pathname);
}

/* Permission is asked for only after a press, never on arrival */
async function allowed() {
  if (!canNotify) {
    // On iPhone and iPad this exists only for pages on the Home Screen
    say(navigator.maxTouchPoints > 1 && /Mac|iPhone|iPad/.test(navigator.userAgent) ? "Add this page to your Home Screen first. Notifications only work from there." : "This browser doesn’t offer notifications here.");
    return false;
  }
  const answer = await Notification.requestPermission();
  if (answer === "granted") return true;
  say(answer === "denied" ? "Notifications are blocked for this site. You can allow them in the site settings, next to the address." : "Nothing was sent, because the question was left open.");
  return false;
}
const ready = canNotify ? navigator.serviceWorker.register("./sw.js", { scope: "./" }).then(() => navigator.serviceWorker.ready).catch(() => null) : Promise.resolve(null);
if (canNotify) {
  navigator.serviceWorker.addEventListener("message", ({ data }) => {
    if (data.came) log(data.came);
    if (data.sent) {
      say("Sent. If nothing appeared, your system may be on do not disturb.");
      const note = document.querySelector(".note");
      note.classList.remove("is-sent");
      requestAnimationFrame(() => note.classList.add("is-sent"));
    }
  });
}

$("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const wait = Number(event.submitter?.value ?? 0);
  if (!await allowed()) return;
  const registration = await ready;
  if (!registration?.active) return say("The background script didn’t start, so nothing was sent.");
  registration.active.postMessage({ send: message(), wait });
  if (wait) say("On its way in ten seconds. Switch to something else.");
});

/* The sender's key stays in this browser, and can't be read out of it */
const store = (mode, act) => new Promise((resolve, reject) => {
  const open = indexedDB.open("push-message", 1);
  open.onupgradeneeded = () => open.result.createObjectStore("keys");
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const request = act(open.result.transaction("keys", mode).objectStore("keys"));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  };
});
let subscription = null, sender = null, turn = 0;

async function refresh() {
  const isOn = Boolean(subscription && sender);
  $("listen").hidden = isOn;
  $("stop").hidden = $("command-box").hidden = !isOn;
  if (!isOn) return;
  const mine = ++turn;
  const words = await commandFor(subscription, sender, message());
  if (mine === turn) $("command").textContent = words;
}
$("listen").addEventListener("click", async () => {
  if (!await allowed()) return;
  $("listen").disabled = true;
  say("Asking the push service for an address");
  try {
    const registration = await ready;
    sender = await makeSender();
    await store("readwrite", (keys) => keys.put(sender, "sender"));
    // An address made with an older key can't be used with a new one
    await (await registration.pushManager.getSubscription())?.unsubscribe();
    subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: await publicBytes(sender) });
    await refresh();
    say("Ready. The command holds the message above and works for 12 hours.");
    $("copy").focus();
  } catch {
    say("The push service didn’t answer. Some browsers turn it off, and private windows never have it.");
  }
  $("listen").disabled = false;
});
$("stop").addEventListener("click", async () => {
  await subscription.unsubscribe();
  subscription = null;
  await store("readwrite", (keys) => keys.delete("sender")).catch(() => {});
  await refresh();
  say("Address removed. Old commands no longer work.");
  $("listen").focus();
});
$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("command").textContent);
    say("Command copied. Close this page if you like, then run it.");
  } catch {
    getSelection().selectAllChildren($("command"));
    say("Copying is blocked here, so the command is selected instead.");
  }
});

if (!canPush) {
  $("listen").hidden = true;
  $("far-words").textContent = "This browser can’t receive messages from outside the page.";
} else {
  const registration = await ready;
  subscription = await registration?.pushManager.getSubscription().catch(() => null) ?? null;
  if (subscription) sender = await store("readonly", (keys) => keys.get("sender")).catch(() => null);
  refresh();
}
