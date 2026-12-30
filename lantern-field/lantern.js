/**
 * One parol: a five-pointed star with a raised middle, a hoop around it, two tails and the string it hangs from.
 * Each corner is x, y, z, then the direction it faces, then which part it belongs to.
 */
export function makeLantern() {
  const out = [];
  const face = (a, b, c, part) => {
    const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], long = Math.hypot(...n) || 1;
    for (const corner of [a, b, c]) out.push(...corner, ...n.map((v) => v / long), part);
  };
  const tip = (i) => {
    const a = i * Math.PI / 5, r = i % 2 ? 0.42 : 1;
    return [Math.sin(a) * r, Math.cos(a) * r, 0];
  };
  for (let i = 0; i < 10; i++) {
    // Neighbouring facets take turns with two papers, 0 and 1
    face([0, 0, 0.34], tip(i + 1), tip(i), i % 2);
    face([0, 0, -0.34], tip(i), tip(i + 1), i % 2);
  }
  const round = 40, r = 1.08, t = 0.025;
  for (let i = 0; i < round; i++) {
    const at = (n, rr, z) => [Math.sin(n / round * Math.PI * 2) * rr, Math.cos(n / round * Math.PI * 2) * rr, z];
    const loop = [[r + t, t], [r + t, -t], [r - t, -t], [r - t, t]];
    for (let k = 0; k < 4; k++) {
      const [a, az] = loop[k], [b, bz] = loop[(k + 1) % 4];
      face(at(i, a, az), at(i + 1, a, az), at(i + 1, b, bz), 2);
      face(at(i, a, az), at(i + 1, b, bz), at(i, b, bz), 2);
    }
  }
  for (const side of [4, 6]) {
    const [x, y] = tip(side);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2, b = (i + 1) / 5 * Math.PI * 2;
      face([x, y, 0], [x + Math.sin(a) * 0.13, y - 0.85, Math.cos(a) * 0.13], [x + Math.sin(b) * 0.13, y - 0.85, Math.cos(b) * 0.13], 3);
    }
  }
  for (const [dx, dz] of [[0.012, 0], [0, 0.012]]) {
    face([-dx, 1.08, -dz], [dx, 1.08, dz], [dx, 16, dz], 4);
    face([-dx, 1.08, -dz], [dx, 16, dz], [-dx, 16, -dz], 4);
  }
  return new Float32Array(out);
}

/* Matrices, column by column, as WebGL wants them */
export const perspective = (fov, aspect, near, far) => {
  const f = 1 / Math.tan(fov / 2), d = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * d, -1, 0, 0, 2 * far * near * d, 0]);
};
export const lookFrom = ([x, y, z], yaw, pitch) => {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const r = [cy, 0, sy], u = [sy * sp, cp, -cy * sp], b = [-sy * cp, sp, cy * cp];
  const dot = (v) => -(v[0] * x + v[1] * y + v[2] * z);
  return new Float32Array([r[0], u[0], b[0], 0, r[1], u[1], b[1], 0, r[2], u[2], b[2], 0, dot(r), dot(u), dot(b), 1]);
};
export const times = (a, b) => {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out;
};
