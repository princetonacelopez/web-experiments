/**
 * Match the letters of `query`, in order, anywhere in `text`.
 * Returns null, or a score and the matched positions. Consecutive letters and
 * letters that start a word score higher, so "nd" finds "New document" first.
 */
export function fuzzy(query, text) {
  const q = query.toLowerCase().replace(/\s+/g, "");
  const t = text.toLowerCase();
  if (!q) return { score: 0, positions: [] };

  const isStart = (i) => i === 0 || /[\s\-/]/.test(t[i - 1]);
  const NONE = -Infinity;
  // best[j] = best score for the letters so far, with the last one at t[j]
  let best = Array.from(t, (ch, j) =>
    ch === q[0] ? (isStart(j) ? 8 : 1) - j * 0.05 : NONE);
  const back = [];

  for (let i = 1; i < q.length; i += 1) {
    const next = new Array(t.length).fill(NONE);
    const from = new Array(t.length).fill(-1);
    let top = NONE;
    let topAt = -1;
    for (let j = 1; j < t.length; j += 1) {
      // Best earlier position that leaves a gap before j
      if (j >= 2 && best[j - 2] > top) {
        top = best[j - 2];
        topAt = j - 2;
      }
      if (t[j] !== q[i]) continue;
      const joined = best[j - 1] + 6;
      const apart = top + (isStart(j) ? 8 : 0) - 1;
      if (joined === NONE && apart === NONE) continue;
      next[j] = Math.max(joined, apart);
      from[j] = joined >= apart ? j - 1 : topAt;
    }
    back.push(from);
    best = next;
  }

  const score = Math.max(...best);
  if (score === NONE) return null;
  const positions = [best.indexOf(score)];
  for (let i = back.length - 1; i >= 0; i -= 1) {
    positions.unshift(back[i][positions[0]]);
  }
  return { score: score - t.length * 0.02, positions };
}
