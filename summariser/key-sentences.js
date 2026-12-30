const COMMON = new Set(
  "a about after all also an and any are as at be because been before but by can could did do does for from had has have he her here him his how i if in into is it its just like may me more most my no not of on one only or other our out over please she should so some than that the their them then there these they this to too up us very was we were what when where which while who will with would you your"
    .split(" "),
);

/** The `count` sentences that share the most words with the rest of the text. */
export function keySentences(text, count = 3) {
  const clean = text.replace(/[ \t]+/g, " ").split(/\n+/);
  const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
  const sentences = clean.flatMap((line) =>
    [...segmenter.segment(line)].map(({ segment }) => segment.trim())
  ).filter((sentence) => sentence.split(" ").length > 4);
  if (sentences.length <= count) return sentences;

  const words = (sentence) =>
    (sentence.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [])
      .filter((word) => word.length > 2 && !COMMON.has(word));
  const counts = new Map();
  for (const word of sentences.flatMap(words)) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }

  const rest = sentences.map((sentence, order) => ({ sentence, order }));
  const chosen = [];
  while (chosen.length < count && rest.length) {
    for (const item of rest) {
      const list = [...new Set(words(item.sentence))];
      const sum = list.reduce((total, word) => total + counts.get(word) - 0.5, 0);
      // Dates and times usually matter in a message
      const hasNumber = /\d/.test(item.sentence) ? 1.25 : 1;
      item.score = (sum / Math.sqrt(list.length + 4)) * hasNumber;
    }
    rest.sort((a, b) => b.score - a.score);
    const [best] = rest.splice(0, 1);
    chosen.push(best);
    // Words already covered count for less, so points don't repeat
    for (const word of words(best.sentence)) counts.set(word, 0.6);
  }
  return chosen.sort((a, b) => a.order - b.order).map((item) => item.sentence);
}
