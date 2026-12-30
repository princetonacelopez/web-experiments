const NOTES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "G♯", "A", "B♭", "B"];
export const nameNote = (note, aloud = false) => {
  const name = NOTES[note % 12];
  return aloud ? `${name.replace("♯", " sharp").replace("♭", " flat")} ${Math.floor(note / 12) - 1}` : name;
};
// Steps above the root, simplest first
const SHAPES = [
  ["", [0, 4, 7]], ["m", [0, 3, 7]], ["7", [0, 4, 7, 10]], ["maj7", [0, 4, 7, 11]], ["m7", [0, 3, 7, 10]], ["dim", [0, 3, 6]], ["aug", [0, 4, 8]],
  ["sus4", [0, 5, 7]], ["sus2", [0, 2, 7]], ["6", [0, 4, 7, 9]], ["m6", [0, 3, 7, 9]], ["m7♭5", [0, 3, 6, 10]], ["dim7", [0, 3, 6, 9]], ["9", [0, 2, 4, 7, 10]], ["maj9", [0, 2, 4, 7, 11]],
  ["m9", [0, 2, 3, 7, 10]], ["add9", [0, 2, 4, 7]], ["7", [0, 4, 10]], ["m7", [0, 3, 10]], ["maj7", [0, 4, 11]], ["5", [0, 7]],
];

/** Notes from low to high. The lowest is tried as the root first, then the rest. */
export function nameChord(notes) {
  const tones = [...new Set(notes.map((note) => note % 12))];
  if (tones.length === 1) return nameNote(notes[0]);
  const bass = notes[0] % 12;
  for (const root of [bass, ...tones.filter((tone) => tone !== bass)]) {
    const steps = tones.map((tone) => (tone - root + 12) % 12).sort((a, b) => a - b).join();
    const found = SHAPES.find(([, shape]) => shape.join() === steps);
    if (found) return `${NOTES[root]}${found[0]}${root === bass ? "" : `/${NOTES[bass]}`}`;
  }
  return tones.map((tone) => NOTES[tone]).join(" ");
}
