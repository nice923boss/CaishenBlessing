// Ornaments used all over the temple.
import * as THREE from 'three';
import * as C from '../../public/js/core/palette.js';
import { PI, TAU, abs, at, cos, floor, glow, hypot, max, min, shade, sin } from './kit.mjs';

export const RED = C.LACQUER, GOLD = C.OLD_GOLD, BRIGHT = C.GOLD;
export const TIMBER = [...C.hex(0x5e0f0a), 0, 0.42, 0];
export const PLASTER = [...C.hex(0xa3281a), 0, 0.72, 0];
export const GRANITE = [...C.hex(0xa39c90), 0, 0.7, 0];
export const SLATE = [...C.hex(0x6b6a68), 0, 0.62, 0];
export const TILE = [...C.hex(0xe27a22), 0, 0.28, 0];
export const TILE_DARK = [...C.hex(0x4a1a08), 0, 0.5, 0];
export const FLAME = [...C.hex(0xffb35a), 0, 0.6, 3.2];

/** Repeatable randomness by position, so rebuilding gives the same temple. */
export const chance = (a, b = 0, c = 0) => { const s = sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - floor(s); };

/** Auspicious cloud (如意雲) as a flat outline, about 1 wide. */
export function cloudOutline(steps = 4) {
  const pts = [];
  const arc = (cx, cy, r, a0, a1, n = steps) => { for (let i = 0; i <= n; i += 1) { const a = a0 + ((a1 - a0) * i) / n; pts.push([cx + r * cos(a), cy + r * sin(a)]); } };
  arc(0.36, -0.06, 0.14, -PI / 2, PI * 0.55);
  arc(0.2, 0.09, 0.15, PI * 0.12, PI * 0.72);
  arc(0, 0.17, 0.19, PI * 0.08, PI * 0.92);
  arc(-0.2, 0.09, 0.15, PI * 0.28, PI * 0.88);
  arc(-0.36, -0.06, 0.14, PI * 0.45, PI * 1.5);
  return pts;
}
const CLOUD = cloudOutline();
const swirl = (turns, r0, r1, n = 9) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = t * turns * TAU, r = r0 + (r1 - r0) * t; return [r * cos(a), r * sin(a), 0]; });

/** Raised cloud with two scroll lines on it. */
export function cloud(kit, matrix, paint = GOLD, line = BRIGHT, depth = 0.05) {
  kit.plate(CLOUD, depth, paint, matrix, { bevel: 0.02 });
  // one large scroll and one small one: two equal scrolls would read as a pair of eyes
  for (const [s, x0, y0, r] of [[-1, 0.1, 0.03, 0.14], [1, 0.27, -0.06, 0.07]]) kit.tube(swirl(1.35, r * 0.2, r).map(([x, y]) => [s * (x0 + x), y + y0, depth]), 0.014, line, { sides: 3, steps: 11, matrix });
}

export const petalOutline = (w = 0.5, h = 1) => {
  const right = [[0.55, 0], [0.86, 0.18], [1, 0.42], [0.86, 0.68], [0.5, 0.88]].map(([x, y]) => [x * w, y * h]);
  return [...right, [0, h], ...right.map(([x, y]) => [-x, y]).reverse()];
};

/** Row of lotus petals along a line; tilt leans them outward. */
export function lotusRow(kit, matrix, length, size, paint, { tilt = 0.5, down = false, trim = GOLD } = {}) {
  const n = max(1, Math.round(length / (size * 0.82)));
  for (let i = 0; i < n; i += 1) {
    const m = matrix.clone().multiply(at(((i + 0.5) / n - 0.5) * length, 0, 0, 0, down ? PI - tilt : tilt, down ? PI : 0));
    kit.plate(petalOutline(size * 0.46, size), 0.03, trim, m, { bevel: 0.012 });
    kit.plate(petalOutline(size * 0.32, size * 0.76), 0.045, paint, m, { bevel: 0.014 });
  }
}

/** Blossom of five petals, facing +Z. */
export function blossom(kit, matrix, size, paint, heart = BRIGHT) {
  for (let i = 0; i < 5; i += 1) kit.plate(petalOutline(size * 0.24, size * 0.5), size * 0.09, paint, matrix.clone().multiply(at(0, 0, 0, 0, 0, (i / 5) * TAU).multiply(at(0, size * 0.05, 0, 0, 0.25))), { bevel: size * 0.03 });
  kit.lathe([[size * 0.13, 0], [size * 0.11, size * 0.12], [0, size * 0.17]], heart, matrix.clone().multiply(at(0, 0, size * 0.04, 0, PI / 2)), 6);
}

/** 斗拱: three layers of arms and blocks growing toward +Z and upward; about 0.6 tall at scale 1. */
export function bracket(kit, matrix, { layers = 3, step = 0.17, tone = 0 } = {}) {
  const arms = tone ? [C.MALACHITE, C.AZURE] : [C.AZURE, C.MALACHITE];
  kit.within(matrix, () => {
    kit.block(0, 0.06, 0, 0.2, 0.12, 0.2, RED, { bevel: 0.02 });
    for (let k = 0; k < layers; k += 1) {
      const y = 0.17 + k * 0.17, z = k * step, wide = 0.52 + k * 0.1, p = arms[k % 2];
      kit.block(0, y, z, wide, 0.085, 0.085, p, { bevel: 0.016 });
      kit.block(0, y - 0.036, z + 0.004, wide * 0.84, 0.02, 0.092, GOLD, { bevel: 0.004 });
      kit.block(0, y, z + step * 0.45, 0.085, 0.085, step * 1.5, arms[(k + 1) % 2], { bevel: 0.016 });
      for (const x of [-wide / 2 + 0.05, 0, wide / 2 - 0.05]) kit.block(x, y + 0.085, z, 0.12, 0.07, 0.12, x ? RED : GOLD, { bevel: 0.018 });
      kit.block(0, y + 0.085, z + step, 0.12, 0.07, 0.12, GOLD, { bevel: 0.018 });
    }
  });
}

/** Painted beam from a to b (same height): blue and green ends with gold lines, red heart with clouds. faces: which sides carry ornaments. */
export function beam(kit, a, b, h, d, { faces = [1, -1], clouds = true, base = TIMBER } = {}) {
  const dx = b[0] - a[0], dz = b[2] - a[2], length = hypot(dx, dz), ry = Math.atan2(-dz, dx);
  kit.within(at((a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2, ry), () => {
    kit.block(0, 0, 0, length, h, d, base, { bevel: 0.025 });
    const end = min(0.95, length * 0.2);
    for (const s of faces) kit.within(at(0, 0, 0, s > 0 ? 0 : PI), () => {
      const z = d / 2;
      for (const e of [-1, 1]) {
        const x = e * (length / 2 - end / 2 - 0.03);
        kit.block(x, 0, z, end, h * 0.8, 0.03, C.AZURE, { bevel: 0.01, skip: 'z-' });
        kit.block(x + e * end * 0.12, 0, z + 0.012, end * 0.5, h * 0.5, 0.03, C.MALACHITE, { bevel: 0.01, skip: 'z-' });
        for (const k of [-0.5, 0.5]) kit.block(x + k * end, 0, z + 0.01, 0.035, h * 0.86, 0.035, BRIGHT, { bevel: 0.008, skip: 'z-' });
        kit.lathe([[0.1 * h * 2, 0], [0.075 * h * 2, 0.02], [0, 0.03]], BRIGHT, at(x + e * end * 0.12, 0, z + 0.027, 0, PI / 2), 8);
      }
      const inner = length - end * 2 - 0.2;
      for (const y of [-0.41, 0.41]) kit.block(0, y * h, z, inner, 0.028, 0.03, GOLD, { bevel: 0.006, skip: 'z-' });
      if (clouds && inner > 0.8) {
        const n = max(1, floor(inner / 0.95));
        for (let i = 0; i < n; i += 1) cloud(kit, at(((i + 0.5) / n - 0.5) * inner, -0.01, z, 0, 0, 0, h * 1.35), i % 2 ? GOLD : C.ROSE_GOLD, BRIGHT, 0.03);
      }
    });
  });
}

export const candle = (kit, x, y, z, h = 0.34, r = 0.05) => {
  kit.lathe([[r * 1.7, 0], [r * 1.9, 0.02], [r * 0.5, 0.05], [r * 0.5, 0.1], [r * 1.6, 0.13], [r * 1.6, 0.145], [r, 0.15]], BRIGHT, at(x, y, z), 12);
  kit.lathe([[r * 0.9, 0], [r * 0.95, h], [r * 0.7, h + 0.012], [0, h]], [...C.hex(0xc81a12), 0, 0.45, 0.12], at(x, y + 0.15, z), 12);
};

/** Bars of a lattice window inside w × h, around the origin, facing Z. */
export function lattice(kit, matrix, w, h, paint, { cell = 0.3, bar = 0.035, flower = GOLD } = {}) {
  kit.within(matrix, () => {
    const nx = Math.round(w / cell), ny = Math.round(h / cell), cx = w / nx, cy = h / ny;
    for (let i = 1; i < nx; i += 1) kit.block(-w / 2 + i * cx, 0, 0, bar, h, bar, paint, { bevel: 0.005 });
    for (let i = 1; i < ny; i += 1) kit.block(0, -h / 2 + i * cy, 0, w, bar, bar * 0.9, paint, { bevel: 0.005 });
    for (let i = 0; i < nx; i += 1) for (let j = 0; j < ny; j += 1) {
      if ((i + j) % 2) continue;
      kit.block(-w / 2 + (i + 0.5) * cx, -h / 2 + (j + 0.5) * cy, 0, cx * 0.5, cy * 0.5, bar * 0.7, flower, { bevel: 0.006, rz: PI / 4 });
    }
    for (const s of [-1, 1]) {
      kit.block((s * w) / 2, 0, 0, bar * 2, h + bar * 2, bar * 2, paint, { bevel: 0.01 });
      kit.block(0, (s * h) / 2, 0, w, bar * 2, bar * 2, paint, { bevel: 0.01 });
    }
  });
}

/** Frame of four bars around the origin, facing +Z. */
export function frame(kit, matrix, w, h, bar, depth, paint) {
  kit.within(matrix, () => {
    for (const s of [-1, 1]) {
      kit.block((s * (w - bar)) / 2, 0, depth / 2, bar, h, depth, paint, { skip: 'z-' });
      kit.block(0, (s * (h - bar)) / 2, depth / 2, w - bar * 2, bar, depth, paint, { skip: 'z-' });
    }
  });
}

/** Roof slope facing +Z: glazed tile rows over a curved sheet, with upturned corners. */
export function roofSlope(kit, { matrix = at(), half, topHalf, z, y, topZ, topY, lift = 0.7, gap = 0.27, segments = 9, both = true, caps = true }) {
  const P = (x, v) => {
    const u = abs(x) / half;
    return [x, y + (topY - y) * (0.42 * v + 0.58 * v * v) + lift * (1 - v) ** 2 * u ** 6, z + (topZ - z) * v + lift * 0.55 * (1 - v) ** 2 * u ** 6];
  };
  const limit = (x) => (abs(x) <= topHalf ? 1 : (half - abs(x)) / (half - topHalf));
  const n = floor((half * 2) / gap), g = (half * 2) / n, r = g * 0.33;
  kit.within(matrix, () => {
    const pos = [], nor = [], idx = [];
    const V = (a, b) => a.map((v, i) => v - b[i]);
    const unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const upAt = (x, v) => { const t = unit(V(P(x, min(1, v + 0.02)), P(x, max(0, v - 0.02)))), s = unit(V(P(min(half, x + 0.05), v), P(max(-half, x - 0.05), v))); return unit(cross(s, t).map((c) => -c)); };
    for (let i = 0; i <= n; i += 1) { // sheet
      const x = -half + i * g, top = max(0, limit(x));
      for (let k = 0; k <= segments; k += 1) { const v = (k / segments) * top; pos.push(...P(x, v)); const u = upAt(x, v); nor.push(...(u[1] < 0 ? u.map((c) => -c) : u)); }
    }
    for (let i = 0; i < n; i += 1) for (let k = 0; k < segments; k += 1) { const a = i * (segments + 1) + k, b = a + segments + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    kit.put(mesh(pos, nor, idx), TILE_DARK);
    if (both) kit.put(mesh(pos.map((v, i) => (i % 3 === 1 ? v - 0.14 : v)), nor.map((v) => -v), idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]])), TIMBER);
    for (let i = 0; i < n; i += 1) { // rows of round tiles
      const x = -half + (i + 0.5) * g, top = limit(x);
      if (top < 0.03) continue;
      const p = [], q = [], f = [], tone = shade(TILE, 0.82 + 0.36 * chance(i, z)), seg = max(2, Math.ceil(segments * top));
      for (let k = 0; k <= seg; k += 1) {
        const v = (k / seg) * top, c = P(x, v); let u = upAt(x, v); if (u[1] < 0) u = u.map((e) => -e);
        for (let s = 0; s <= 4; s += 1) { const a = (s / 4) * PI, dir = [cos(a), sin(a) * u[1], sin(a) * u[2]]; p.push(c[0] + dir[0] * r, c[1] + dir[1] * r, c[2] + dir[2] * r); q.push(...dir); }
        if (k < seg) for (let s = 0; s < 4; s += 1) { const a = k * 5 + s; f.push(a, a + 1, a + 5, a + 5, a + 1, a + 6); }
      }
      kit.put(mesh(p, q, f), tone);
      const e = P(x, 0); // round tile end, then the drip tile beside it
      if (!caps) continue;
      kit.lathe([[r * 1.15, 0], [r * 1.15, 0.03], [r * 0.7, 0.045], [0, 0.05]], GOLD, at(e[0], e[1] + r * 0.2, e[2] - 0.01, 0, PI / 2), 10);
      kit.plate([[-g * 0.3, 0.02], [0, -0.13], [g * 0.3, 0.02]], 0.03, TILE, at(e[0] + g / 2, e[1] - 0.02, e[2] - 0.02), { bevel: 0.008 });
    }
  });
  return P;
}
export function mesh(position, normal, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

/** Ridge with a rectangular section following points; size(t) gives [width, height]. */
export function ridge(kit, points, size, paint) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n = points.length * 4;
  const pos = [], nor = [], idx = [];
  const section = [[-1, 0, -1, 0], [-1, 1, -1, 0], [-1, 1, 0, 1], [1, 1, 0, 1], [1, 1, 1, 0], [1, 0, 1, 0]];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n, p = curve.getPoint(t), d = curve.getTangent(t), side = new THREE.Vector3(d.z, 0, -d.x).normalize(), up = new THREE.Vector3().crossVectors(d, side).normalize();
    if (up.y < 0) up.negate();
    const [w, h] = size(t);
    for (const [sx, sy, nx, ny] of section) {
      pos.push(p.x + (side.x * sx * w) / 2 + up.x * sy * h, p.y + (side.y * sx * w) / 2 + up.y * sy * h, p.z + (side.z * sx * w) / 2 + up.z * sy * h);
      nor.push(side.x * nx + up.x * ny, side.y * nx + up.y * ny, side.z * nx + up.z * ny);
    }
    if (i < n) for (const k of [0, 2, 4]) { const a = i * 6 + k, b = a + 6; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  for (let i = 0; i < idx.length; i += 3) { // face every triangle along its normal
    const P = (j) => new THREE.Vector3(pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]), a = P(idx[i]);
    const f = P(idx[i + 1]).sub(a).cross(P(idx[i + 2]).sub(a));
    if (f.dot(new THREE.Vector3(nor[idx[i] * 3], nor[idx[i] * 3 + 1], nor[idx[i] * 3 + 2])) < 0) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  }
  kit.put(mesh(pos, nor, idx), paint);
}
