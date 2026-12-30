/** Everything a server would normally do for Web Push, with the browser's own cryptography. */
const text = new TextEncoder();
const join = (...parts) => new Uint8Array(parts.flatMap((part) => [...new Uint8Array(part.buffer ?? part)]));
export const toBase64Url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
export const fromBase64Url = (words) => Uint8Array.from(atob(words.replaceAll("-", "+").replaceAll("_", "/")), (letter) => letter.charCodeAt(0));

/** The key pair that proves who is sending (RFC 8292). */
export const makeSender = () => crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
export const publicBytes = async ({ publicKey }) => new Uint8Array(await crypto.subtle.exportKey("raw", publicKey));

async function pass(sender, endpoint) {
  const part = (object) => toBase64Url(text.encode(JSON.stringify(object)));
  const claims = { aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://princetonacelopez.github.io/web-experiments/" };
  const words = `${part({ typ: "JWT", alg: "ES256" })}.${part(claims)}`;
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, sender.privateKey, text.encode(words));
  return `vapid t=${words}.${toBase64Url(signature)}, k=${toBase64Url(await publicBytes(sender))}`;
}

async function derive(secret, salt, info, length) {
  const key = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8));
}

/** Lock a message so only this browser can read it, not the push service in between (RFC 8291). */
export async function lock(message, theirKey, auth, pair, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const curve = { name: "ECDH", namedCurve: "P-256" };
  pair ??= await crypto.subtle.generateKey(curve, false, ["deriveBits"]);
  const ours = await publicBytes(pair);
  const shared = await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", theirKey, curve, false, []) }, pair.privateKey, 256);
  const secret = await derive(shared, auth, join(text.encode("WebPush: info\0"), theirKey, ours), 32);
  const key = await derive(secret, salt, text.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await derive(secret, salt, text.encode("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", key, "AES-GCM", false, ["encrypt"]);
  // The 2 marks the last, and here the only, record
  const locked = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, join(text.encode(message), [2]));
  return join(salt, [0, 0, 16, 0], [ours.length], ours, locked);
}

export async function commandFor(subscription, sender, message) {
  const body = await lock(JSON.stringify(message), new Uint8Array(subscription.getKey("p256dh")), new Uint8Array(subscription.getKey("auth")));
  return `echo ${btoa(String.fromCharCode(...body))} | base64 --decode | \\
curl --data-binary @- \\
  -H "Content-Type: application/octet-stream" \\
  -H "Content-Encoding: aes128gcm" \\
  -H "TTL: 3600" \\
  -H "Authorization: ${await pass(sender, subscription.endpoint)}" \\
  "${subscription.endpoint}"`;
}
