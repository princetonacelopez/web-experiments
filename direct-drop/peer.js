const PIECE = 16 * 1024;
const FULL = 1024 * 1024;

/** One end of a connection that sends and receives files. */
export class Peer extends EventTarget {
  // No servers listed, so browsers find each other on the same machine or network
  connection = new RTCPeerConnection();
  #channel = null;
  #queue = Promise.resolve();
  #incoming = null;

  constructor() {
    super();
    this.connection.addEventListener("datachannel", ({ channel }) => this.#use(channel));
    this.connection.addEventListener("connectionstatechange", () => {
      if (["failed", "closed", "disconnected"].includes(this.connection.connectionState)) this.#tell("lost");
    });
  }
  get isOpen() {
    return this.#channel?.readyState === "open";
  }
  #tell(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }
  open() {
    this.#use(this.connection.createDataChannel("files"));
  }
  close() {
    this.connection.close();
  }
  #use(channel) {
    this.#channel = channel;
    channel.binaryType = "arraybuffer";
    channel.bufferedAmountLowThreshold = FULL / 2;
    channel.addEventListener("open", () => this.#tell("ready"));
    channel.addEventListener("message", ({ data }) => this.#receive(data));
  }
  /* A file is one line of JSON and then its bytes in pieces */
  #receive(data) {
    if (typeof data === "string") {
      const { name, type, size } = JSON.parse(data);
      this.#incoming = { name: String(name), type: String(type), size: Number(size), parts: [], got: 0, began: performance.now() };
    } else {
      this.#incoming.parts.push(data);
      this.#incoming.got += data.byteLength;
    }
    const file = this.#incoming;
    if (file.got < file.size) return;
    this.#incoming = null;
    this.#tell("file", { name: file.name, blob: new Blob(file.parts, { type: file.type }), time: performance.now() - file.began });
  }
  /** Sends files one after another. */
  send(file, onProgress = () => {}) {
    const job = this.#queue.then(() => this.#send(file, onProgress));
    this.#queue = job.catch(() => {});
    return job;
  }
  async #send(file, onProgress) {
    const channel = this.#channel;
    if (!this.isOpen) throw new Error("Not connected");
    channel.send(JSON.stringify({ name: file.name, type: file.type, size: file.size }));
    for (let at = 0; at < file.size; at += PIECE) {
      if (channel.bufferedAmount > FULL) {
        await new Promise((resolve, reject) => {
          channel.addEventListener("bufferedamountlow", resolve, { once: true });
          channel.addEventListener("close", () => reject(new Error("Closed")), { once: true });
        });
      }
      channel.send(await file.slice(at, at + PIECE).arrayBuffer());
      onProgress(Math.min(1, (at + PIECE) / file.size));
    }
    onProgress(1);
  }

  /** Waits until every way to reach this device is known, then packs it as a code. */
  async #code() {
    const { connection } = this;
    if (connection.iceGatheringState !== "complete") {
      await Promise.race([
        new Promise((resolve) => connection.addEventListener("icegatheringstatechange", () => connection.iceGatheringState === "complete" && resolve())),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ]);
    }
    return pack(connection.localDescription);
  }
  async invite() {
    this.open();
    await this.connection.setLocalDescription();
    return this.#code();
  }
  async accept(code) {
    await this.connection.setRemoteDescription(await unpack(code, "offer"));
    await this.connection.setLocalDescription();
    return this.#code();
  }
  async finish(code) {
    await this.connection.setRemoteDescription(await unpack(code, "answer"));
  }
}

const through = (data, stream) => new Response(new Blob([data]).stream().pipeThrough(stream));
async function pack({ type, sdp }) {
  const bytes = new Uint8Array(await through(JSON.stringify({ type, sdp }), new CompressionStream("deflate-raw")).arrayBuffer());
  return btoa(String.fromCharCode(...bytes));
}
async function unpack(code, type) {
  const bytes = Uint8Array.from(atob(code.replace(/\s/g, "")), (letter) => letter.charCodeAt(0));
  const description = JSON.parse(await through(bytes, new DecompressionStream("deflate-raw")).text());
  if (description.type !== type) throw new Error("This is the other kind of code");
  return description;
}

/** Joins two peers on the same page by handing each the other's messages. */
export async function join(a, b) {
  for (const [from, to] of [[a, b], [b, a]]) {
    from.connection.addEventListener("icecandidate", ({ candidate }) => to.connection.addIceCandidate(candidate).catch(() => {}));
  }
  a.open();
  await a.connection.setLocalDescription();
  await b.connection.setRemoteDescription(a.connection.localDescription);
  await b.connection.setLocalDescription();
  await a.connection.setRemoteDescription(b.connection.localDescription);
}
