/**
 * One plucked string, after Karplus and Strong. A burst of noise goes round a loop as long as one wave,
 * and is smoothed a little on every lap. That is all a string does.
 */
export class PluckedString {
  constructor(rate) {
    this.rate = rate;
    this.loop = new Float32Array(Math.ceil(rate / 50));
    this.long = 0;
    this.at = 0;
    this.held = 0;
    this.level = 0;
    this.last = [0, 0];
    this.fade = 0;
  }
  /** where: 0 to 1 along the string. Near an end sounds thin, the middle sounds round. */
  pluck(pitch, force, where, tone) {
    const exact = this.rate / pitch - 0.5; // The smoothing filter adds half a sample of its own
    this.long = Math.floor(exact);
    const part = exact - this.long;
    this.tune = (1 - part) / (1 + part); // An all-pass filter makes up the fraction, or high notes go sour
    const { loop, long } = this, burst = new Float32Array(long);
    let soft = 0;
    const dull = 0.15 + tone * 0.85;
    for (let i = 0; i < long; i++) burst[i] = soft += ((Math.random() * 2 - 1) - soft) * dull;
    const gap = Math.max(1, Math.round(long * Math.min(where, 1 - where)));
    let mean = 0;
    for (let i = 0; i < long; i++) mean += (loop[i] = burst[i] - burst[(i - gap + long) % long]) / long;
    let peak = 0;
    for (let i = 0; i < long; i++) peak = Math.max(peak, Math.abs(loop[i] -= mean));
    for (let i = 0; i < long; i++) loop[i] *= force / (peak || 1);
    this.at = 0;
    this.held = 0;
    this.last = [0, 0];
    this.level = force;
    this.fade = 0;
  }
  /** Adds the next samples to out. ring: how much is left after each lap. */
  add(out, ring) {
    if (!this.long || this.level < 0.0002) return;
    const { loop, long, tune } = this;
    // Low strings lose less on each lap, so every pitch rings for about as long
    const keep = Math.pow(0.001, long / this.rate / (0.12 + ring * ring * 9));
    let peak = 0;
    for (let i = 0; i < out.length; i++) {
      const value = loop[this.at], smooth = (value + this.held) * 0.5 * keep;
      this.held = value;
      const tuned = tune * smooth + this.last[0] - tune * this.last[1];
      this.last[0] = smooth;
      this.last[1] = tuned;
      loop[this.at] = tuned;
      this.at = (this.at + 1) % long;
      this.fade = Math.min(1, this.fade + 0.01); // A hundred samples in, so a new pluck doesn’t click
      out[i] += value * this.fade;
      peak = Math.max(peak, Math.abs(value));
    }
    this.level = Math.max(peak, this.level * 0.9);
  }
}
