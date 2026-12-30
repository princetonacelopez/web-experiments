/** A small electric piano made of two sine waves for each note, one bending the other. */
export function makePiano() {
  let audio = null, out = null;
  const voices = new Map();
  const wake = () => {
    if (!audio) {
      audio = new AudioContext({ latencyHint: "interactive" });
      out = audio.createDynamicsCompressor();
      out.threshold.value = -20;
      const level = audio.createGain();
      level.gain.value = 0.5;
      out.connect(level).connect(audio.destination);
    }
    if (audio.state !== "running") audio.resume();
  };
  const end = (voice, time) => {
    const now = audio.currentTime;
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setTargetAtTime(0, now, time);
    voice.waves.forEach((wave) => wave.stop(now + time * 8));
  };
  return {
    wake,
    on(note, force) {
      wake();
      if (voices.has(note)) end(voices.get(note), 0.02);
      const now = audio.currentTime, pitch = 440 * 2 ** ((note - 69) / 12), long = 3.2 * 2 ** ((60 - note) / 24);
      const wave = audio.createOscillator(), bend = audio.createOscillator(), much = audio.createGain(), gain = audio.createGain();
      wave.frequency.value = bend.frequency.value = pitch;
      much.gain.setValueAtTime(pitch * (0.4 + force * 2.2), now); // Played harder, it sounds brighter
      much.gain.setTargetAtTime(pitch * 0.25, now, 0.22);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(force * force * 0.5 + 0.04, now + 0.006);
      gain.gain.setTargetAtTime(0, now + 0.01, long / 2.5);
      bend.connect(much).connect(wave.frequency);
      wave.connect(gain).connect(out);
      wave.start(now);
      bend.start(now);
      wave.stop(now + long * 4);
      bend.stop(now + long * 4);
      voices.set(note, { gain, waves: [wave, bend] });
    },
    off(note) {
      const voice = voices.get(note);
      if (!voice) return;
      voices.delete(note);
      end(voice, 0.09);
    },
  };
}
