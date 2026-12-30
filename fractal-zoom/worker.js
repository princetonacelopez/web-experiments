/** Colours one strip of the picture and hands the pixels back without copying them. */
self.onmessage = ({ data: { job, x, y, step, width, from, rows, limit } }) => {
  const pixels = new Uint8ClampedArray(width * rows * 4);
  for (let row = 0; row < rows; row++) {
    const ci = y + (from + row) * step;
    for (let column = 0; column < width; column++) {
      const cr = x + column * step;
      const at = (row * width + column) * 4;
      pixels[at + 3] = 255;
      // The two largest dark areas are known shapes, so they need no counting
      const q = (cr - 0.25) ** 2 + ci * ci;
      if (q * (q + cr - 0.25) <= 0.25 * ci * ci || (cr + 1) ** 2 + ci * ci <= 0.0625) {
        pixels[at] = 5, pixels[at + 1] = 6, pixels[at + 2] = 15;
        continue;
      }
      let zr = 0, zi = 0, rr = 0, ii = 0, n = 0, oldR = 0, oldI = 0, check = 8;
      while (rr + ii < 256 && n < limit) {
        zi = 2 * zr * zi + ci;
        zr = rr - ii + cr;
        rr = zr * zr;
        ii = zi * zi;
        n++;
        // Coming back to the same place means it never leaves
        if (zr === oldR && zi === oldI) n = limit;
        if (n === check) oldR = zr, oldI = zi, check *= 2;
      }
      if (n >= limit) {
        pixels[at] = 5, pixels[at + 1] = 6, pixels[at + 2] = 15;
        continue;
      }
      // A fraction between whole counts, so colours blend without bands
      const smooth = n + 1 - Math.log2(Math.log(rr + ii) / 2);
      const t = Math.sqrt(Math.max(0, smooth)) * 0.36;
      pixels[at] = 255 * (0.5 - 0.5 * Math.cos(t * 1.9 + 0.1));
      pixels[at + 1] = 255 * (0.46 - 0.44 * Math.cos(t * 1.9 - 0.55));
      pixels[at + 2] = 255 * (0.52 - 0.38 * Math.cos(t * 1.9 - 1.5));
    }
  }
  self.postMessage({ job, from, rows, width, pixels }, [pixels.buffer]);
};
