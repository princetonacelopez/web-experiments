let context = null;
let output = null;
let noise = null;

/** Browsers only allow sound after a click or key press, so start it lazily. */
export function getAudio() {
  if (!context) {
    context = new AudioContext();
    output = context.createDynamicsCompressor();
    output.connect(context.destination);
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  }
  if (context.state === "suspended") context.resume();
  return context;
}

/** A gain that starts at `level` and dies away over `length` seconds. */
function envelope(at, level, length) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(level, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(output);
  return gain;
}

function tone(at, { type = "sine", from, to = from, fall = 0.1, level, length }) {
  const oscillator = context.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, at);
  oscillator.frequency.exponentialRampToValueAtTime(to, at + fall);
  oscillator.connect(envelope(at, level, length));
  oscillator.start(at);
  oscillator.stop(at + length);
}

function hiss(at, { filter, frequency, level, length }) {
  const source = context.createBufferSource();
  source.buffer = noise;
  const shape = context.createBiquadFilter();
  shape.type = filter;
  shape.frequency.value = frequency;
  source.connect(shape).connect(envelope(at, level, length));
  source.start(at, Math.random() * 0.4);
  source.stop(at + length);
}

export const sounds = [
  {
    name: "Kick",
    color: "#e4572e",
    play: (at) => tone(at, { from: 150, to: 44, level: 1, length: 0.42 }),
  },
  {
    name: "Snare",
    color: "#e09f1f",
    play(at) {
      hiss(at, { filter: "highpass", frequency: 1400, level: 0.5, length: 0.2 });
      tone(at, { type: "triangle", from: 210, to: 150, level: 0.5, length: 0.12 });
    },
  },
  {
    name: "Hi-hat",
    color: "#2f9e7e",
    play: (at) =>
      hiss(at, { filter: "highpass", frequency: 7500, level: 0.28, length: 0.06 }),
  },
  {
    name: "Clap",
    color: "#2f7fc1",
    play(at) {
      for (const wait of [0, 0.012, 0.026]) {
        hiss(at + wait, { filter: "bandpass", frequency: 1500, level: 0.55, length: wait ? 0.14 : 0.03 });
      }
    },
  },
  {
    name: "Cowbell",
    color: "#8268c9",
    play(at) {
      tone(at, { type: "square", from: 562, level: 0.13, length: 0.22 });
      tone(at, { type: "square", from: 845, level: 0.13, length: 0.22 });
    },
  },
];
