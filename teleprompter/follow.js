const NUMBERS = { 1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six", 7: "seven", 8: "eight", 9: "nine", 10: "ten", 40: "forty" };
export const plain = (word) => {
  const bare = word.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "");
  return NUMBERS[bare] ?? bare;
};

/** Close enough: the same word, or one letter in four heard wrongly. */
export function alike(a, b) {
  if (a === b) return true;
  const longest = Math.max(a.length, b.length), allowed = Math.floor(longest / 4);
  if (!allowed || Math.abs(a.length - b.length) > allowed) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length] <= allowed;
}

/**
 * Where the reader is now. Walks the heard words along the script from where the sentence began.
 * A word may be skipped or said wrongly, but a jump needs two words in a row to match,
 * so a stray “the” never sends the script ahead.
 */
export function follow(script, transcript, base, at) {
  const said = transcript.split(/\s+/).map(plain).filter(Boolean);
  let here = base;
  for (let i = 0; i < said.length; i++) {
    for (let ahead = 0; ahead < 12 && here + ahead < script.length; ahead++) {
      const spot = here + ahead;
      if (!alike(script[spot], said[i])) continue;
      const isSure = ahead < 2 || (i + 1 < said.length && spot + 1 < script.length && alike(script[spot + 1], said[i + 1]));
      if (!isSure) continue;
      here = spot + 1;
      break;
    }
  }
  return Math.max(at, here);
}
