/** Position of a damped spring at `t` seconds, going from 0 to 1 from rest. */
export function springAt(t, { stiffness, damping, mass }) {
  const natural = Math.sqrt(stiffness / mass);
  const ratio = damping / (2 * Math.sqrt(stiffness * mass));
  if (Math.abs(ratio - 1) < 1e-4) {
    return 1 - Math.exp(-natural * t) * (1 + natural * t);
  }
  if (ratio < 1) {
    const w = natural * Math.sqrt(1 - ratio ** 2);
    return 1 - Math.exp(-ratio * natural * t) *
        (Math.cos(w * t) + ((ratio * natural) / w) * Math.sin(w * t));
  }
  const root = Math.sqrt(ratio ** 2 - 1);
  const fast = -natural * (ratio + root);
  const slow = -natural * (ratio - root);
  return 1 - (fast * Math.exp(slow * t) - slow * Math.exp(fast * t)) /
      (fast - slow);
}

/** Seconds until the spring stays within half a percent of its goal. */
export function settleTime(spring) {
  let last = 0;
  for (let t = 0; t < 12; t += 1 / 120) {
    if (Math.abs(1 - springAt(t, spring)) > 0.005) last = t;
  }
  return Math.ceil((last + 1 / 120) * 100) / 100;
}

/** Drop points that sit within `tolerance` of a straight line. */
function simplify(points, tolerance) {
  const [x0, y0] = points[0];
  const [x1, y1] = points.at(-1);
  let worst = 0;
  let at = 0;
  for (let i = 1; i < points.length - 1; i += 1) {
    const [x, y] = points[i];
    const off = Math.abs(y - (y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)));
    if (off > worst) [worst, at] = [off, i];
  }
  if (worst <= tolerance) return [points[0], points.at(-1)];
  return [
    ...simplify(points.slice(0, at + 1), tolerance).slice(0, -1),
    ...simplify(points.slice(at), tolerance),
  ];
}

export function toLinear(spring, duration) {
  const COUNT = 240;
  const points = Array.from({ length: COUNT + 1 }, (_, i) => [
    i / COUNT,
    i === COUNT ? 1 : springAt((i / COUNT) * duration, spring),
  ]);
  const round = (n, digits) => Number(n.toFixed(digits));
  const stops = simplify(points, 0.004).map(([x, y], i, all) =>
    i === 0 || i === all.length - 1
      ? `${round(y, 3)}`
      : `${round(y, 3)} ${round(x * 100, 1)}%`
  );
  return `linear(${stops.join(", ")})`;
}
