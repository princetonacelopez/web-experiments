const RATE = 32000;
/** Three short tracks, written as rules and rendered to sound files in the browser. */
export const tracks = [
  { title: "First boat out", photo: "el-nido", beat: 0.44, bars: 20, root: 220, scale: [0, 2, 4, 7, 9, 12, 14, 16], seed: 7, chords: [[0, 7, 16], [-3, 4, 12], [-7, 0, 9], [-5, 2, 11]], bell: 0.62, drum: 0 },
  { title: "Route 9", photo: "jeepney", beat: 0.29, bars: 26, root: 196, scale: [0, 3, 5, 7, 10, 12, 15, 17], seed: 23, chords: [[0, 7, 15], [-2, 5, 14], [-4, 3, 12], [-2, 5, 10]], bell: 0.74, drum: 1 },
  { title: "Lake at dusk", photo: "taal", beat: 0.58, bars: 15, root: 174.6, scale: [0, 2, 3, 7, 8, 12, 14, 15], seed: 41, chords: [[0, 7, 14], [-4, 3, 12], [-7, 0, 8], [-5, 2, 10]], bell: 0.46, drum: 0 },
];
for (const track of tracks) track.length = track.beat * 8 * track.bars / 2 + 3;

/** The same numbers every time, so a track always sounds the same. */
const dice = (seed) => () => {
  seed = Math.imul(seed ^ seed >>> 15, 1 | seed) + 0x6d2b79f5 | 0;
  return ((seed ^ seed >>> 14) >>> 0) / 4294967296;
};

export async function render(track) {
  const context = new OfflineAudioContext(2, Math.ceil(track.length * RATE), RATE);
  const roll = dice(track.seed), pitch = (steps) => track.root * 2 ** (steps / 12);
  const out = context.createGain();
  out.gain.value = 0.8;
  const press = context.createDynamicsCompressor();
  out.connect(press).connect(context.destination);
  // A simple room: two quiet repeats
  const echo = context.createDelay(2), again = context.createGain(), wet = context.createGain();
  echo.delayTime.value = track.beat * 1.5;
  again.gain.value = 0.38;
  wet.gain.value = 0.3;
  echo.connect(again).connect(echo);
  echo.connect(wet).connect(out);

  const tone = (type, frequency, at, attack, length, loud, side = 0, sends = false) => {
    const wave = context.createOscillator(), level = context.createGain(), place = context.createStereoPanner();
    wave.type = type;
    wave.frequency.value = frequency;
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(loud, at + attack);
    level.gain.exponentialRampToValueAtTime(0.0001, at + length);
    place.pan.value = side;
    wave.connect(level).connect(place).connect(out);
    if (sends) place.connect(echo);
    wave.start(at);
    wave.stop(at + length + 0.02);
  };
  // A small gong: a note plus two overtones that don't quite line up
  const gong = (steps, at, loud) => {
    const f = pitch(steps) * 2, side = roll() * 1.2 - 0.6;
    tone("sine", f, at, 0.004, 1.5, loud, side, true);
    tone("sine", f * 2.02, at, 0.003, 0.7, loud * 0.4, side);
    tone("sine", f * 3.97, at, 0.002, 0.25, loud * 0.22, side);
  };
  const half = track.beat * 8 / 2, sections = track.bars;
  let note = 3;
  for (let bar = 0; bar < sections; bar++) {
    const at = bar * half, chord = track.chords[(bar >> 1) % 4];
    const swell = Math.min(1, bar / 3 + 0.3) * (bar > sections - 3 ? 0.6 : 1);
    if (bar % 2 === 0) for (const steps of chord) tone("triangle", pitch(steps), at, half * 0.35, half * 2.2, 0.07 * swell, roll() - 0.5);
    tone("sine", pitch(chord[0] - 12), at, 0.02, half * 0.95, 0.2 * swell);
    for (let step = 0; step < 8; step++) {
      const time = at + step * track.beat / 2;
      if (roll() < track.bell * (step % 2 ? 0.7 : 1)) {
        note = Math.max(0, Math.min(7, note + Math.round(roll() * 4 - 2)));
        gong(track.scale[note], time + roll() * 0.012, (step % 4 ? 0.1 : 0.16) * swell);
      }
      if (track.drum && bar > 1 && step % 2 === 0) tone("sine", step % 4 ? 180 : 68, time, 0.003, step % 4 ? 0.07 : 0.2, step % 4 ? 0.07 : 0.3);
    }
  }
  return context.startRendering();
}

/** Tallest point in each slice, for drawing. */
export function peaks(sound, count = 90) {
  const data = sound.getChannelData(0), width = Math.floor(data.length / count);
  const found = Array.from({ length: count }, (_, i) => {
    let most = 0;
    for (let k = i * width; k < (i + 1) * width; k += 3) most = Math.max(most, Math.abs(data[k]));
    return most;
  });
  const most = Math.max(...found);
  return found.map((value) => value / most);
}

/** Plain 16-bit WAV. Lock screens follow a real audio element, so the sound has to be a file. */
export function toFile(sound) {
  const { length, numberOfChannels: sides, sampleRate } = sound;
  const view = new DataView(new ArrayBuffer(44 + length * sides * 2));
  const words = (at, text) => [...text].forEach((letter, i) => view.setUint8(at + i, letter.charCodeAt(0)));
  words(0, "RIFF");
  view.setUint32(4, view.byteLength - 8, true);
  words(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, sides, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * sides * 2, true);
  view.setUint16(32, sides * 2, true);
  view.setUint16(34, 16, true);
  words(36, "data");
  view.setUint32(40, length * sides * 2, true);
  const channels = Array.from({ length: sides }, (_, i) => sound.getChannelData(i));
  for (let i = 0, at = 44; i < length; i++) for (const channel of channels) view.setInt16(at, Math.max(-1, Math.min(1, channel[i])) * 32767, true), at += 2;
  return new Blob([view], { type: "audio/wav" });
}
