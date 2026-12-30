const segmenter = "Segmenter" in Intl ? new Intl.Segmenter("en", { granularity: "word" }) : null;
const split = (text) => segmenter
  ? [...segmenter.segment(text)].map((part) => part.segment)
  : text.split(/(\s+|\b)/).filter(Boolean);

/**
 * Compares two texts word by word. Returns a list where a string is unchanged
 * text and { cut, add } is an edit.
 */
export function compare(before, after) {
  const a = split(before);
  const b = split(after);
  // Longest shared run of words, counted from the end
  const table = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const parts = [];
  const push = (kind, word) => {
    let last = parts.at(-1);
    if (kind === "same") {
      if (typeof last === "string") parts[parts.length - 1] += word;
      else parts.push(word);
      return;
    }
    if (!last || typeof last === "string") parts.push(last = { cut: "", add: "" });
    last[kind] += word;
  };
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) push("same", (j++, a[i++]));
    else if (j >= b.length || (i < a.length && table[i + 1][j] >= table[i][j + 1])) push("cut", a[i++]);
    else push("add", b[j++]);
  }
  return join(parts);
}

/** Joins edits with only a space or one short word between them, so they read as one. */
function join(parts) {
  const out = [];
  for (const part of parts) {
    const gap = out.at(-1);
    const edit = out.at(-2);
    if (typeof part === "object" && typeof gap === "string" && typeof edit === "object" && gap.length < 5 && !gap.includes(".")) {
      out.pop();
      edit.cut += gap + part.cut;
      edit.add += gap + part.add;
    } else out.push(typeof part === "object" ? { ...part } : part);
  }
  // Spaces shared by both sides stay outside the edit
  return out.flatMap((part) => {
    if (typeof part === "string" || !part.cut || !part.add) return [part];
    const end = part.cut.endsWith(" ") && part.add.endsWith(" ") ? " " : "";
    if (end) {
      part.cut = part.cut.slice(0, -1);
      part.add = part.add.slice(0, -1);
    }
    return end ? [part, end] : [part];
  });
}
