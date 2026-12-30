/** Drawing and reading EAN-13, the barcode on most groceries. */
const LEFT = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
const FLIP = LEFT.map((bits) => [...bits].map((bit) => bit === "1" ? "0" : "1").join("")); // The right half
const MIRROR = FLIP.map((bits) => [...bits].reverse().join("")); // The other kind of left digit
// Which kind each left digit is spells out the very first digit, which has no bars of its own
const FIRST = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];
const runsOf = (bits) => bits.match(/0+|1+/g).map((run) => run.length);
const TABLE = [...LEFT.map((bits, i) => [runsOf(bits), i, "L"]), ...MIRROR.map((bits, i) => [runsOf(bits), i, "G"])];

export const checkDigit = (twelve) => (10 - [...twelve].reduce((sum, digit, i) => sum + digit * (i % 2 ? 3 : 1), 0) % 10) % 10;
export const isReal = (code) => /^\d{13}$/.test(code) && checkDigit(code.slice(0, 12)) === Number(code[12]);

/** 95 ones and zeros, a one for each dark strip. */
export function barsOf(code) {
  const kinds = FIRST[code[0]];
  const left = [...code.slice(1, 7)].map((digit, i) => (kinds[i] === "L" ? LEFT : MIRROR)[digit]).join("");
  return `101${left}01010${[...code.slice(7)].map((digit) => FLIP[digit]).join("")}101`;
}

/** Four strips to a digit: the pattern that fits best, or null when none fits well. */
function digit(runs, unit) {
  let best = null, least = 1.7;
  for (const [shape, value, kind] of TABLE) {
    const off = shape.reduce((sum, wide, i) => sum + Math.abs(wide - runs[i] / unit), 0);
    if (off < least) [best, least] = [[value, kind], off];
  }
  return best;
}

/** One line of brightness values, looked at from the left. */
function readLine(light) {
  const runs = [];
  // Dark or light is judged halfway between the darkest and lightest nearby, so shadows don’t matter much
  const block = 16, low = [], high = [];
  for (let i = 0; i < light.length; i += block) {
    const part = light.slice(i, i + block);
    low.push(Math.min(...part));
    high.push(Math.max(...part));
  }
  let last = null;
  for (let i = 0; i < light.length; i++) {
    const n = Math.floor(i / block), from = Math.max(0, n - 2);
    const least = Math.min(...low.slice(from, n + 3)), most = Math.max(...high.slice(from, n + 3));
    const isDark = most - least > 36 && light[i] < (least + most) / 2;
    if (isDark === last) runs[runs.length - 1]++;
    else runs.push(1);
    if (last === null && isDark) runs.unshift(0); // Always begin with a light run
    last = isDark;
  }
  for (let i = 1; i + 58 < runs.length + 1; i += 2) {
    const part = runs.slice(i, i + 59);
    if (part.length < 59) break;
    const unit = part.reduce((a, b) => a + b, 0) / 95;
    const guards = [0, 1, 2, 27, 28, 29, 30, 31, 56, 57, 58];
    if (unit < 1 || guards.some((n) => part[n] < unit * 0.35 || part[n] > unit * 1.9)) continue;
    let kinds = "", code = "";
    for (let n = 0; n < 12; n++) {
      const at = 3 + n * 4 + (n > 5 ? 5 : 0), found = digit(part.slice(at, at + 4), unit);
      if (!found || (n > 5 && found[1] !== "L")) break; // Right digits have the same widths as left ones
      code += found[0];
      if (n < 6) kinds += found[1];
    }
    const first = FIRST.indexOf(kinds);
    if (code.length === 12 && first >= 0 && isReal(first + code)) return first + code;
  }
  return null;
}

/** Tries lines across a picture at several heights and tilts. Returns the 13 digits, or null. */
export function readPicture({ data, width, height }) {
  const long = Math.hypot(width, height), grey = new Float32Array(width * height);
  for (let i = 0; i < grey.length; i++) grey[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11;
  for (const tilt of [0, 12, -12, 24, -24, 38, -38, 52, -52, 68, -68, 90]) {
    const a = tilt * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a);
    for (const shift of [0, 0.08, -0.08, 0.16, -0.16, 0.25, -0.25, 0.34, -0.34]) {
      const x0 = width / 2 - dy * shift * height - dx * long / 2, y0 = height / 2 + dx * shift * height - dy * long / 2;
      const light = [];
      // Strips can be barely two pixels wide, so read between the pixels as well
      for (let t = 0; t < long; t += 0.35) {
        const px = x0 + dx * t, py = y0 + dy * t, x = Math.floor(px), y = Math.floor(py);
        if (x < 0 || y < 0 || x >= width - 1 || y >= height - 1) continue;
        const fx = px - x, fy = py - y;
        light.push((grey[y * width + x] * (1 - fx) + grey[y * width + x + 1] * fx) * (1 - fy) + (grey[(y + 1) * width + x] * (1 - fx) + grey[(y + 1) * width + x + 1] * fx) * fy);
      }
      if (light.length < 190) continue;
      const code = readLine(light) ?? readLine(light.reverse());
      if (code) return code;
    }
  }
  return null;
}
