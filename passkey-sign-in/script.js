/* A real site does the checks below on its server, with a library that is made
   for it. Here the browser plays both parts, so nothing leaves the page. */
const $ = (id) => document.getElementById(id);
const STORE = "passkey-demo";
// A real server sends this as a fixed value instead of reading the address
const RP_ID = location.hostname;
const account = JSON.parse(localStorage.getItem(STORE) ?? "null") ?? {};
const persist = () => localStorage.setItem(STORE, JSON.stringify(account));

const toText = (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer))).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const toBytes = (text) => Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (char) => char.charCodeAt(0));
const isSame = (a, b) => a.length === b.length && a.every((byte, i) => byte === b[i]);

const ALGORITHMS = {
  "-8": { name: "Ed25519", key: { name: "Ed25519" }, verify: { name: "Ed25519" } },
  "-7": { name: "ECDSA on P-256", key: { name: "ECDSA", namedCurve: "P-256" }, verify: { name: "ECDSA", hash: "SHA-256" } },
  "-257": { name: "RSA", key: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, verify: { name: "RSASSA-PKCS1-v1_5" } },
};
/** Only offer what this browser can check afterwards. */
async function offered() {
  const list = [];
  for (const alg of [-8, -7, -257]) {
    if (alg === -8) {
      try {
        await crypto.subtle.generateKey({ name: "Ed25519" }, false, ["sign", "verify"]);
      } catch {
        continue;
      }
    }
    list.push({ type: "public-key", alg });
  }
  return list;
}
/** ECDSA signatures arrive as two DER numbers. WebCrypto wants 64 plain bytes. */
function fromDer(der) {
  const out = new Uint8Array(64);
  let at = 2;
  for (const end of [32, 64]) {
    const size = der[at + 1];
    const number = der.slice(at + 2, at + 2 + size);
    const plain = number.slice(Math.max(0, number.length - 32));
    out.set(plain, end - plain.length);
    at += 2 + size;
  }
  return out;
}

/** What both answers have in common. Returns the checks that passed, or throws. */
async function checkAnswer({ clientData, authData, type, challenge }) {
  const client = JSON.parse(new TextDecoder().decode(clientData));
  const expect = (isTrue, reason) => {
    if (!isTrue) throw new Error(reason);
  };
  expect(client.type === type, "The answer is for something else");
  expect(isSame(toBytes(client.challenge), challenge), "The answer belongs to an older question");
  expect(client.origin === location.origin, "The answer was made for another site");
  const bytes = new Uint8Array(authData);
  const site = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(RP_ID)));
  expect(isSame(bytes.slice(0, 32), site), "The passkey belongs to another site");
  expect(bytes[32] & 1, "Nobody confirmed the request");
  const isVerified = Boolean(bytes[32] & 4);
  return [
    ["The question is ours", `${toText(challenge).slice(0, 22)}, random and used once`],
    ["The address is right", client.origin],
    [isVerified ? "You unlocked the device" : "You touched the device", isVerified ? "By fingerprint, face or PIN. The site never sees which." : "This device didn’t ask for a fingerprint, face or PIN"],
  ];
}

const TICK = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.250" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 10.500 4 4 8-9"/></svg>';
function showChecks(title, checks) {
  $("checks-title").textContent = title;
  $("checks").replaceChildren(...checks.map(([name, detail]) => {
    const item = document.createElement("li");
    item.innerHTML = `${TICK}<strong></strong><small></small>`;
    item.querySelector("strong").textContent = name;
    item.querySelector("small").textContent = detail;
    return item;
  }));
  $("about").hidden = checks.length > 0;
}
function show(view) {
  for (const id of ["create", "enter", "inside"]) $(id).hidden = id !== view;
  document.querySelectorAll("[data-name]").forEach((el) => (el.textContent = account.name ?? ""));
  document.querySelectorAll("[role=alert]").forEach((el) => (el.textContent = ""));
}
const fail = (id, error) => {
  const message = {
    NotAllowedError: "Cancelled, or it took too long. Nothing was changed.",
    InvalidStateError: "This device already has a passkey for this demo. Sign in with it instead.",
    SecurityError: "Passkeys need a secure address, and this one isn’t.",
    NotSupportedError: "This device can’t make the kind of passkey this demo can check.",
    AbortError: "Stopped. Nothing was changed.",
  }[error.name] ?? `Not accepted. ${error.message}.`;
  document.querySelector(`#${id} [role=alert]`).textContent = message;
};
const busy = async (button, work) => {
  button.disabled = true;
  try {
    await work();
  } finally {
    button.disabled = false;
  }
};

async function create(name) {
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const userId = crypto.getRandomValues(new Uint8Array(16));
  let credential;
  try {
    credential = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { id: RP_ID, name: "Passkey demo" },
        user: { id: userId, name, displayName: name },
        pubKeyCredParams: await offered(),
        // Kept on the device, so signing in doesn't need a user name
        authenticatorSelection: { residentKey: "required", requireResidentKey: true, userVerification: "preferred" },
        excludeCredentials: account.id ? [{ type: "public-key", id: toBytes(account.id), transports: account.transports }] : [],
      },
    });
  } catch (error) {
    return fail("create", error);
  }
  try {
    const { response } = credential;
    const checks = await checkAnswer({ clientData: response.clientDataJSON, authData: response.getAuthenticatorData(), type: "webauthn.create", challenge });
    const alg = response.getPublicKeyAlgorithm();
    if (!ALGORITHMS[alg] || !response.getPublicKey()) throw new Error("The key is of an unknown kind");
    Object.assign(account, { name, id: toText(credential.rawId), userId: toText(userId), key: toText(response.getPublicKey()), alg, transports: response.getTransports?.() ?? [] });
    persist();
    show("enter");
    showChecks("Passkey created", [...checks, ["We kept the public half", `${ALGORITHMS[alg].name}. The private half never leaves your device or password manager.`]]);
    $("sign-in").focus();
  } catch (error) {
    // The device now has a passkey that we refused, so tell it to forget that one
    await forget(toText(credential.rawId));
    fail("create", error);
  }
}

async function signIn() {
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  let credential;
  try {
    // An empty list means: any passkey the person has for this site
    credential = await navigator.credentials.get({ publicKey: { challenge, rpId: RP_ID, allowCredentials: [], userVerification: "preferred" } });
  } catch (error) {
    return fail("enter", error);
  }
  try {
    const { response } = credential;
    if (toText(credential.rawId) !== account.id) {
      await forget(toText(credential.rawId));
      throw new Error("That passkey is from an earlier visit and is no longer known here");
    }
    const checks = await checkAnswer({ clientData: response.clientDataJSON, authData: response.authenticatorData, type: "webauthn.get", challenge });
    const { key, verify, name } = ALGORITHMS[account.alg];
    const publicKey = await crypto.subtle.importKey("spki", toBytes(account.key), key, false, ["verify"]);
    // The device signs what it saw, followed by a digest of what the browser saw
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", response.clientDataJSON));
    const signed = new Uint8Array([...new Uint8Array(response.authenticatorData), ...hash]);
    const signature = new Uint8Array(response.signature);
    const isGood = await crypto.subtle.verify(verify, publicKey, account.alg === -7 ? fromDer(signature) : signature, signed);
    if (!isGood) throw new Error("The signature doesn’t match the key we kept");
    show("inside");
    showChecks("What was checked", [...checks, ["The signature matches", `${name}, checked with the public half we kept`]]);
    $("sign-out").focus();
  } catch (error) {
    fail("enter", error);
  }
}
/** Lets the password manager remove a passkey that will not work any more. */
async function forget(credentialId) {
  try {
    await PublicKeyCredential.signalUnknownCredential?.({ rpId: RP_ID, credentialId });
  } catch {
    // Only a courtesy, so a failure doesn't matter
  }
}

$("create").addEventListener("submit", (event) => {
  event.preventDefault();
  busy(event.submitter ?? $("make"), () => create($("user").value.trim()));
});
$("sign-in").addEventListener("click", () => busy($("sign-in"), signIn));
$("sign-out").addEventListener("click", () => {
  show("enter");
  showChecks("", []);
  $("sign-in").focus();
});
document.querySelectorAll("[data-remove]").forEach((button) =>
  button.addEventListener("click", async () => {
    const { id } = account;
    for (const key of Object.keys(account)) delete account[key];
    localStorage.removeItem(STORE);
    show("create");
    showChecks("", []);
    $("user").focus();
    if (id) await forget(id);
  })
);

show(account.id ? "enter" : "create");
showChecks("", []);
if (!globalThis.PublicKeyCredential || !navigator.credentials) {
  $("make").disabled = $("sign-in").disabled = true;
  document.querySelector("#create [role=alert]").textContent = "This browser doesn’t support passkeys.";
}
