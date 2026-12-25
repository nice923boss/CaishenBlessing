// Small sculpting kit: shapes are signed distance functions (x, y, z) => metres,
// blended like clay and turned into triangles with surface nets. No three.js here: this runs in workers.

const { abs, cos, hypot, max, min, sin, sqrt } = Math;

export const sphere = (cx, cy, cz, r) => (x, y, z) => hypot(x - cx, y - cy, z - cz) - r;

export const ellipsoid = (cx, cy, cz, rx, ry, rz) => (x, y, z) => {
  const px = x - cx, py = y - cy, pz = z - cz;
  const k0 = hypot(px / rx, py / ry, pz / rz);
  const k1 = hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return k1 < 1e-6 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};

/** Tapered capsule from a (radius ra) to b (radius rb). */
export const limb = (a, b, ra, rb = ra) => {
  const [ax, ay, az] = a;
  const dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az;
  const inv = 1 / (dx * dx + dy * dy + dz * dz || 1);
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az;
    const h = min(1, max(0, (px * dx + py * dy + pz * dz) * inv));
    return hypot(px - dx * h, py - dy * h, pz - dz * h) - (ra + (rb - ra) * h);
  };
};

/** Chain of tapered capsules. points: [x, y, z, radius]. */
export const strand = (points) => {
  const parts = points.slice(1).map((p, i) => limb(points[i], p, points[i][3], p[3]));
  return (x, y, z) => {
    let d = Infinity;
    for (let i = 0; i < parts.length; i += 1) d = min(d, parts[i](x, y, z));
    return d;
  };
};

/** Smooth curve through control points [x, y, z, radius], resampled into a strand. */
export const curl = (points, steps = 6) => {
  const at = (i) => points[min(points.length - 1, max(0, i))];
  const out = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    for (let s = 0; s < steps; s += 1) {
      const t = s / steps;
      out.push([0, 1, 2, 3].map((k) => {
        const p0 = at(i - 1)[k], p1 = at(i)[k], p2 = at(i + 1)[k], p3 = at(i + 2)[k];
        return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3);
      }));
    }
  }
  out.push(points.at(-1));
  return strand(out.map(([x, y, z, r]) => [x, y, z, max(0.0005, r)]));
};

export const box = (cx, cy, cz, hx, hy, hz, r = 0) => (x, y, z) => {
  const qx = abs(x - cx) - hx + r, qy = abs(y - cy) - hy + r, qz = abs(z - cz) - hz + r;
  return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
};

/** Upright cylinder with rounded rim, radius ra at the bottom and rb at the top. */
export const drum = (cx, cy, cz, ra, rb, h, r = 0.01) => (x, y, z) => {
  const t = min(1, max(0, (y - cy) / (2 * h) + 0.5));
  const qx = hypot(x - cx, z - cz) - (ra + (rb - ra) * t) + r, qy = abs(y - cy) - h + r;
  return hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - r;
};

export const torus = (cx, cy, cz, R, r) => (x, y, z) => hypot(hypot(x - cx, z - cz) - R, y - cy) - r;

export const mirror = (f) => (x, y, z) => f(abs(x), y, z);
export const move = (f, dx, dy, dz) => (x, y, z) => f(x - dx, y - dy, z - dz);
export const rotX = (f, a) => { const c = cos(a), s = sin(a); return (x, y, z) => f(x, c * y + s * z, c * z - s * y); };
export const rotY = (f, a) => { const c = cos(a), s = sin(a); return (x, y, z) => f(c * x - s * z, y, c * z + s * x); };
export const rotZ = (f, a) => { const c = cos(a), s = sin(a); return (x, y, z) => f(c * x + s * y, c * y - s * x, z); };
export const ripple = (f, wave) => (x, y, z) => { const d = f(x, y, z); return d < 0.25 ? d - wave(x, y, z) : d; };
export const shell = (f, t) => (x, y, z) => abs(f(x, y, z)) - t;

const smin = (a, b, k) => {
  if (k <= 0) return min(a, b);
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
};

/** blend([[shape, k], ...]): union with soft joints of width k. A negative k carves instead. */
export const blend = (parts) => {
  const shapes = parts.map((p) => (typeof p === 'function' ? [p, 0] : p));
  return (x, y, z) => {
    let d = shapes[0][0](x, y, z);
    for (let i = 1; i < shapes.length; i += 1) {
      const k = shapes[i][1], e = shapes[i][0](x, y, z);
      d = k < 0 ? -smin(-d, e, -k) : smin(d, e, k);
    }
    return d;
  };
};

/** Skips an expensive shape while the point is clearly outside its bounding sphere. */
export const bound = (f, cx, cy, cz, r) => (x, y, z) => {
  const d = hypot(x - cx, y - cy, z - cz) - r;
  return d > 0.12 ? d : f(x, y, z);
};

/** Flat spiral in the XY plane, from radius r0 to r1. */
export const spiral = (cx, cy, cz, r0, r1, turns, thick, { start = 0, dir = 1, tip = thick * 0.6, steps = 14 } = {}) => {
  const n = Math.ceil(turns * steps);
  return strand(Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, a = start + dir * t * turns * Math.PI * 2, r = r0 + (r1 - r0) * t;
    return [cx + cos(a) * r, cy + sin(a) * r, cz, tip + (thick - tip) * t];
  }));
};

/**
 * Surface nets over a sparse grid: blocks far from the surface are skipped.
 * parts: [[shape, paint, k]]; k is the joint softness, paint is [r, g, b, metal, rough, glow] (linear)
 * or (x, y, z, nx, ny, nz) => that. Every vertex takes the paint of its nearest part.
 */
export function sculpt({ parts, lo, hi, step }) {
  const sdf = blend(parts.map(([shape, , k = 0]) => [shape, k]));
  const B = 8;
  const n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / step / B) * B + 1);
  const [nx, ny, nz] = n;
  const EMPTY = 1e3;
  const field = new Float32Array(nx * ny * nz).fill(EMPTY);
  const id = (i, j, k) => i + nx * (j + ny * k);
  const reach = step * B * 0.5 * sqrt(3) * 1.3;
  const each = (i, j, k, run) => {
    for (let w = 0; w <= B; w += 1) for (let v = 0; v <= B; v += 1) for (let u = 0; u <= B; u += 1) run(id(i + u, j + v, k + w), i + u, j + v, k + w);
  };
  for (let k = 0; k < nz - 1; k += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) {
    const c = sdf(lo[0] + (i + B / 2) * step, lo[1] + (j + B / 2) * step, lo[2] + (k + B / 2) * step);
    if (c > reach) continue;
    if (c < -reach) each(i, j, k, (at) => { if (field[at] === EMPTY) field[at] = -EMPTY; });
    else each(i, j, k, (at, a, b, d) => {
      if (abs(field[at]) === EMPTY) field[at] = sdf(lo[0] + a * step, lo[1] + b * step, lo[2] + d * step);
    });
  }
  const slot = new Int32Array(field.length).fill(-1);
  const position = [], normal = [], index = [], color = [], surf = [];
  const e = step * 0.8;
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k += 1) for (let j = 0; j < ny - 1; j += 1) for (let i = 0; i < nx - 1; i += 1) {
    const a = id(i, j, k);
    let mask = 0;
    for (let c = 0; c < 8; c += 1) {
      v[c] = field[a + (c & 1) + nx * ((c >> 1) & 1) + nx * ny * (c >> 2)];
      if (v[c] < 0) mask |= 1 << c;
    }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, count = 0;
    for (let c = 0; c < 8; c += 1) for (let axis = 1; axis < 8; axis <<= 1) {
      const o = c | axis;
      if (o === c || (v[c] < 0) === (v[o] < 0)) continue;
      const t = v[c] / (v[c] - v[o]);
      sx += (c & 1) + (axis === 1 ? t : 0);
      sy += ((c >> 1) & 1) + (axis === 2 ? t : 0);
      sz += (c >> 2) + (axis === 4 ? t : 0);
      count += 1;
    }
    const x = lo[0] + (i + sx / count) * step, y = lo[1] + (j + sy / count) * step, z = lo[2] + (k + sz / count) * step;
    const d1 = sdf(x + e, y - e, z - e), d2 = sdf(x - e, y - e, z + e), d3 = sdf(x - e, y + e, z - e), d4 = sdf(x + e, y + e, z + e);
    let gx = d1 - d2 - d3 + d4, gy = -d1 - d2 + d3 + d4, gz = -d1 + d2 - d3 + d4;
    const len = hypot(gx, gy, gz) || 1;
    gx /= len; gy /= len; gz /= len;
    slot[a] = position.length / 3;
    position.push(x, y, z);
    normal.push(gx, gy, gz);
    let paint = parts[0][1];
    if (parts.length > 1) {
      let best = Infinity;
      for (const [shape, p, soft] of parts) {
        if (soft < 0) continue;
        const d = shape(x, y, z);
        if (d < best) { best = d; paint = p; }
      }
    }
    const p = typeof paint === 'function' ? paint(x, y, z, gx, gy, gz) : paint;
    color.push(p[0], p[1], p[2]);
    surf.push(p[3], p[4], p[5] ?? 0);
  }
  const strides = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k += 1) for (let j = 1; j < ny - 1; j += 1) for (let i = 1; i < nx - 1; i += 1) {
    const a = id(i, j, k);
    const within = field[a] < 0;
    for (let axis = 0; axis < 3; axis += 1) {
      if (within === field[a + strides[axis]] < 0) continue;
      const u = strides[(axis + 1) % 3], w = strides[(axis + 2) % 3];
      const q0 = slot[a], q1 = slot[a - u], q2 = slot[a - u - w], q3 = slot[a - w];
      if (q0 < 0 || q1 < 0 || q2 < 0 || q3 < 0) continue;
      if (within) index.push(q0, q1, q2, q0, q2, q3);
      else index.push(q0, q2, q1, q0, q3, q2);
    }
  }
  return {
    position: new Float32Array(position), normal: new Float32Array(normal), color: new Float32Array(color),
    surf: new Float32Array(surf), index: new Uint32Array(index),
  };
}
