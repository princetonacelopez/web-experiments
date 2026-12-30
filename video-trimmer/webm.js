/* The smallest WebM file that every player can seek in. WebM is a tree of
   elements, each one an ID, a length and then its content. */
const join = (parts) => {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
};
const number = (value) => {
  const bytes = [];
  do {
    bytes.unshift(value % 256);
    value = Math.floor(value / 256);
  } while (value);
  return Uint8Array.from(bytes);
};
const float = (value) => new Uint8Array(new Float64Array([value]).buffer).reverse();
const text = (value) => new TextEncoder().encode(value);
/** Lengths are always written in 8 bytes. That wastes a little and is simple. */
const element = (id, ...content) => {
  const body = join(content);
  const size = new Uint8Array(8);
  new DataView(size.buffer).setBigUint64(0, BigInt(body.length) | (1n << 56n));
  return join([number(id), size, body]);
};

/** `frames` are { data, time, isKey } with the time in milliseconds. */
export function makeWebM({ frames, width, height, codec, length }) {
  const info = element(
    0x1549a966,
    element(0x2ad7b1, number(1_000_000)), // One tick is a millisecond
    element(0x4489, float(length)),
    element(0x4d80, text("web-experiments")),
    element(0x5741, text("web-experiments")),
  );
  const tracks = element(
    0x1654ae6b,
    element(
      0xae,
      element(0xd7, number(1)),
      element(0x73c5, number(1)),
      element(0x9c, number(0)),
      element(0x83, number(1)), // Video
      element(0x86, text(codec)),
      element(0xe0, element(0xb0, number(width)), element(0xba, number(height))),
    ),
  );
  // Start a new cluster at every key frame, and note where it is
  const clusters = [];
  const cues = [];
  let at = info.length + tracks.length;
  for (let i = 0; i < frames.length;) {
    let end = i + 1;
    while (end < frames.length && !frames[end].isKey) end += 1;
    const start = frames[i].time;
    const cluster = element(
      0x1f43b675,
      element(0xe7, number(start)),
      ...frames.slice(i, end).map(({ data, time, isKey }) => {
        const head = new Uint8Array(4);
        head[0] = 0x81;
        new DataView(head.buffer).setInt16(1, time - start);
        head[3] = isKey ? 0x80 : 0;
        return element(0xa3, head, data);
      }),
    );
    cues.push(element(0xbb, element(0xb3, number(start)), element(0xb7, element(0xf7, number(1)), element(0xf1, number(at)))));
    clusters.push(cluster);
    at += cluster.length;
    i = end;
  }
  const header = element(
    0x1a45dfa3,
    element(0x4286, number(1)),
    element(0x42f7, number(1)),
    element(0x42f2, number(4)),
    element(0x42f3, number(8)),
    element(0x4282, text("webm")),
    element(0x4287, number(4)),
    element(0x4285, number(2)),
  );
  return new Blob([header, element(0x18538067, info, tracks, ...clusters, element(0x1c53bb6b, ...cues))], { type: "video/webm" });
}
