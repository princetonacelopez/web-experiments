// Runs on the browser’s sound thread, 128 samples at a time
import { PluckedString } from "./string.js";

registerProcessor("plucked-strings", class extends AudioWorkletProcessor {
  static parameterDescriptors = [{ name: "ring", defaultValue: 0.7, minValue: 0, maxValue: 1, automationRate: "k-rate" }];
  strings = Array.from({ length: 8 }, () => new PluckedString(sampleRate));
  blocks = 0;
  constructor() {
    super();
    this.port.onmessage = ({ data: [i, pitch, force, where, tone] }) => this.strings[i].pluck(pitch, force, where, tone);
  }
  process(inputs, [output], { ring }) {
    const [first, ...rest] = output;
    for (const string of this.strings) string.add(first, ring[0]);
    for (let i = 0; i < first.length; i++) first[i] = Math.tanh(first[i] * 0.8);
    for (const channel of rest) channel.set(first);
    // Tell the page how hard each string still swings, about sixty times a second
    if (++this.blocks % 6 === 0) this.port.postMessage(this.strings.map((string) => string.level));
    return true;
  }
});
