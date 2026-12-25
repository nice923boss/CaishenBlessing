// Modelling kit for the temple: pieces with paint in their vertices, collected per area.
import * as THREE from 'three';
import { GLYPHS } from '../../public/js/glyphs.js';

export const { PI, sin, cos, abs, min, max, hypot, sqrt, floor, round, atan2 } = Math;
export const TAU = PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const at = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(
  V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? V(...s) : V(s, s, s));
export const shade = (p, k) => [p[0] * k, p[1] * k, p[2] * k, p[3], p[4], p[5]];
export const glow = (p, g) => [p[0], p[1], p[2], p[3], p[4], g];

export class Kit {
  constructor() { this.areas = new Map(); this.stack = [new THREE.Matrix4()]; }

  /** cell: longest edge after tessellation, which is also the detail of the baked light. */
  area(name, cell = 0.4) {
    if (!this.areas.has(name)) this.areas.set(name, { cell, position: [], normal: [], color: [], surf: [], index: [] });
    this.now = this.areas.get(name);
    return this;
  }

  within(matrix, build) {
    this.stack.push(this.stack.at(-1).clone().multiply(matrix));
    build();
    this.stack.pop();
  }

  /** Same thing on both sides of the centre line. */
  mirrored(build) { build(); this.within(new THREE.Matrix4().makeScale(-1, 1, 1), build); }

  put(geometry, paint, matrix = new THREE.Matrix4()) {
    const m = this.stack.at(-1).clone().multiply(matrix), n = new THREE.Matrix3().getNormalMatrix(m), flip = m.determinant() < 0;
    const { position: p, normal: q } = geometry.attributes, { position, normal, color, surf, index } = this.now;
    const base = position.length / 3, v = V(0, 0, 0);
    const dye = typeof paint === 'function' ? paint : () => paint;
    for (let i = 0; i < p.count; i += 1) {
      const c = dye(p.getX(i), p.getY(i), p.getZ(i));
      v.fromBufferAttribute(p, i).applyMatrix4(m); position.push(v.x, v.y, v.z);
      v.fromBufferAttribute(q, i).applyMatrix3(n).normalize(); normal.push(v.x, v.y, v.z);
      color.push(c[0], c[1], c[2]); surf.push(c[3], c[4], c[5]);
    }
    const ix = geometry.index ? geometry.index.array : Array.from({ length: p.count }, (_, i) => i);
    for (let i = 0; i < ix.length; i += 3) index.push(base + ix[i], base + ix[i + (flip ? 2 : 1)], base + ix[i + (flip ? 1 : 2)]);
    return this;
  }

  /** Ready-made triangles that bring their own paint. */
  raw({ position, normal, color, surf, index }, matrix) {
    let i = 0;
    return this.put(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)).setIndex([...index]),
      () => { const k = i * 3; i += 1; return [color[k], color[k + 1], color[k + 2], surf[k], surf[k + 1], surf[k + 2]]; }, matrix);
  }

  block(x, y, z, w, h, d, paint, { bevel = 0.012, ry = 0, rx = 0, rz = 0, skip = '' } = {}) {
    return this.put(bevelBox(w, h, d, min(bevel, w * 0.45, h * 0.45, d * 0.45), skip), paint, at(x, y, z, ry, rx, rz));
  }

  /** profile: [[radius, y] ...] from bottom to top; corners stay crisp, runs marked by close points look round. */
  lathe(profile, paint, matrix, segments = 20, sweep = TAU) { return this.put(lathe(profile, segments, sweep), paint, matrix); }

  tube(points, radius, paint, { sides = 6, steps = points.length * 3, matrix, closed = false } = {}) { return this.put(tube(points, radius, sides, steps, closed), paint, matrix); }

  plate(outline, depth, paint, matrix, { bevel = 0.01, holes = [], steps = 6 } = {}) { return this.put(plate(outline, depth, bevel, holes, steps), paint, matrix); }

  /** Solid characters, centred; dir 'v' writes from top to bottom. */
  text(words, size, depth, paint, matrix, { dir = 'h', gap = 1, bevel = 0.02 } = {}) {
    [...words].forEach((ch, i) => {
      const off = (i - (words.length - 1) / 2) * size * gap;
      this.put(glyph(ch, depth / size, bevel), paint, matrix.clone().multiply(at(dir === 'h' ? off : 0, dir === 'h' ? 0 : -off, 0, 0, 0, 0, size)));
    });
    return this;
  }
}

const cache = new Map();
const memo = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
const soup = (position, normal, index) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
};

/** Box whose chamfers blend the face normals, so edges catch the light. skip: faces left out, e.g. 'y-'. */
export function bevelBox(w, h, d, b, skip = '') {
  return memo(`b${[w, h, d, b].map((v) => v.toFixed(4))}${skip}`, () => {
    const H = [w / 2, h / 2, d / 2], pos = [], nor = [], idx = [], id = {};
    const corner = (axis, sx, sy, sz) => (id[`${axis}${sx}${sy}${sz}`] ??= (() => {
      const s = [sx, sy, sz], p = s.map((v, k) => v * (H[k] - (k === axis ? 0 : b)));
      pos.push(...p); nor.push(...[0, 1, 2].map((k) => (k === axis ? s[k] : 0)));
      return pos.length / 3 - 1;
    })());
    const tri = (a, c, e) => { // winding fixed by the outward direction
      const P = (i) => V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      const n = P(c).sub(P(a)).cross(P(e).sub(P(a)));
      if (n.lengthSq() < 1e-16) return;
      const out = P(a).add(P(c)).add(P(e));
      const m = V(nor[a * 3] + nor[c * 3] + nor[e * 3], nor[a * 3 + 1] + nor[c * 3 + 1] + nor[e * 3 + 1], nor[a * 3 + 2] + nor[c * 3 + 2] + nor[e * 3 + 2]);
      idx.push(...(n.dot(m.lengthSq() > 0.01 ? m : out) > 0 ? [a, c, e] : [a, e, c]));
    };
    const quad = (a, c, e, f) => { tri(a, c, e); tri(a, e, f); };
    const S = [-1, 1];
    for (const axis of [0, 1, 2]) for (const s of S) {
      if (skip.includes('xyz'[axis] + (s > 0 ? '+' : '-'))) continue;
      const pick = (u, v) => { const t = [0, 0, 0]; t[axis] = s; t[(axis + 1) % 3] = u; t[(axis + 2) % 3] = v; return corner(axis, ...t); };
      quad(pick(-1, -1), pick(1, -1), pick(1, 1), pick(-1, 1));
    }
    if (b > 0) {
      const on = (axis, s) => !skip.includes('xyz'[axis] + (s > 0 ? '+' : '-'));
      for (const axis of [0, 1, 2]) { // edges running along `axis`
        const u = (axis + 1) % 3, v = (axis + 2) % 3;
        for (const su of S) for (const sv of S) {
          if (!on(u, su) || !on(v, sv)) continue;
          const c = (face, end) => { const t = [0, 0, 0]; t[axis] = end; t[u] = su; t[v] = sv; return corner(face, ...t); };
          quad(c(u, -1), c(u, 1), c(v, 1), c(v, -1));
        }
      }
      for (const x of S) for (const y of S) for (const z of S) if (on(0, x) && on(1, y) && on(2, z)) tri(corner(0, x, y, z), corner(1, x, y, z), corner(2, x, y, z));
    }
    return soup(pos, nor, idx);
  });
}

function lathe(profile, segments, sweep) {
  return memo(`l${JSON.stringify(profile)}${segments}${sweep.toFixed(3)}`, () => {
    const pos = [], nor = [], idx = [];
    const flat = profile.map((p, i) => (i ? atan2(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]) : 0)); // slope of segment i-1..i
    for (let i = 1; i < profile.length; i += 1) {
      const [r0, y0] = profile[i - 1], [r1, y1] = profile[i], own = flat[i];
      const soft = (j) => { const other = flat[j]; let d = other - own; d = atan2(sin(d), cos(d)); return abs(d) < 0.75 ? own + d / 2 : own; };
      const a0 = i > 1 ? soft(i - 1) : own, a1 = i < profile.length - 1 ? soft(i + 1) : own;
      const base = pos.length / 3;
      for (let k = 0; k <= segments; k += 1) {
        const a = (k / segments) * sweep, s = sin(a), c = cos(a);
        pos.push(r0 * s, y0, r0 * c, r1 * s, y1, r1 * c);
        nor.push(cos(a0) * s, -sin(a0), cos(a0) * c, cos(a1) * s, -sin(a1), cos(a1) * c);
        if (k === segments) break;
        const q = base + k * 2;
        if (r0 > 1e-5) idx.push(q, q + 2, q + 1);
        if (r1 > 1e-5) idx.push(q + 1, q + 2, q + 3);
      }
    }
    return soup(pos, nor, idx);
  });
}

function tube(points, radius, sides, steps, closed) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => V(...p)), closed, 'centripetal');
  const frames = curve.computeFrenetFrames(steps, closed), pos = [], nor = [], idx = [], q = V(0, 0, 0);
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps, r = typeof radius === 'function' ? radius(t) : radius;
    curve.getPoint(t, q);
    for (let k = 0; k <= sides; k += 1) {
      const a = (k / sides) * TAU, n = frames.normals[i].clone().multiplyScalar(cos(a)).addScaledVector(frames.binormals[i], sin(a));
      pos.push(q.x + n.x * r, q.y + n.y * r, q.z + n.z * r); nor.push(n.x, n.y, n.z);
      if (i < steps && k < sides) { const b = i * (sides + 1) + k, c = b + sides + 1; idx.push(b, b + 1, c, c, b + 1, c + 1); }
    }
  }
  return soup(pos, nor, idx);
}

/** Flat plate with a bevelled front; outline [[x, y] ...] or a THREE.Shape. The front faces +Z, the back is left open. */
function plate(outline, depth, bevel, holes, steps) {
  const shape = outline instanceof THREE.Shape ? outline : new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const { shape: rim, holes: gaps } = shape.extractPoints(steps);
  return relief(rim, gaps, depth, bevel);
}

/** Front face plus side walls, normals of the rim leaning outward by the bevel. */
function relief(rim, gaps, depth, bevel) {
  if (THREE.ShapeUtils.isClockWise(rim)) rim.reverse();
  for (const g of gaps) if (!THREE.ShapeUtils.isClockWise(g)) g.reverse();
  const rings = [rim, ...gaps], pos = [], nor = [], idx = [];
  const inner = rings.map((ring) => ring.map((p, i) => {
    const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length];
    const d1 = p.clone().sub(a).normalize(), d2 = b.clone().sub(p).normalize();
    const n = new THREE.Vector2(-(d1.y + d2.y), d1.x + d2.x), l = n.length() || 1;
    n.divideScalar(l);
    return { p: p.clone().addScaledVector(n, bevel / max(0.6, l / 2)), n };
  }));
  const flat = inner.map((r) => r.map((v) => v.p));
  const start = [];
  let count = 0;
  for (const r of flat) { start.push(count); for (const p of r) { pos.push(p.x, p.y, depth); nor.push(0, 0, 1); count += 1; } }
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(rim, gaps)) idx.push(a, b, c);
  rings.forEach((ring, r) => ring.forEach((p, i) => {
    const j = (i + 1) % ring.length, q = ring[j], n = inner[r][i].n, m = inner[r][j].n, base = pos.length / 3;
    pos.push(p.x, p.y, depth - bevel, q.x, q.y, depth - bevel, p.x, p.y, 0, q.x, q.y, 0);
    nor.push(-n.x, -n.y, 0.25, -m.x, -m.y, 0.25, -n.x, -n.y, 0, -m.x, -m.y, 0);
    idx.push(base, base + 1, start[r] + i, start[r] + i, base + 1, start[r] + j, base + 2, base + 3, base, base, base + 3, base + 1);
  }));
  return soup(pos, nor, idx);
}

function glyph(ch, depth, bevel) {
  return memo(`g${ch}${depth.toFixed(3)}${bevel}`, () => {
    const parts = GLYPHS[ch];
    if (!parts) throw new Error(`no outline for ${ch}`);
    const ring = (flat) => { const out = []; for (let i = 0; i < flat.length; i += 2) out.push(new THREE.Vector2((flat[i] - 500) / 1000, (flat[i + 1] - 380) / 1000)); return out; };
    const all = parts.map(([rim, ...holes]) => relief(ring(rim), holes.map(ring), depth, bevel * 0.55));
    const pos = [], nor = [], idx = [];
    for (const g of all) { const base = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (const i of g.index.array) idx.push(base + i); }
    return soup(pos, nor, idx);
  });
}

/** Splits every edge longer than the cell. The choice depends on the edge alone, so neighbours always match. */
export function tessellate(area) {
  let { position, normal, color, surf, index } = area;
  const limit = area.cell ** 2;
  for (let pass = 0; pass < 9; pass += 1) {
    const mid = new Map(), next = [];
    let split = 0;
    const half = (a, b) => {
      let d = 0;
      for (let k = 0; k < 3; k += 1) d += (position[a * 3 + k] - position[b * 3 + k]) ** 2;
      if (d <= limit) return -1;
      const key = a < b ? a * 2 ** 26 + b : b * 2 ** 26 + a;
      let m = mid.get(key);
      if (m === undefined) {
        m = position.length / 3;
        for (const list of [position, color, surf]) for (let k = 0; k < 3; k += 1) list.push((list[a * 3 + k] + list[b * 3 + k]) / 2);
        const n = [0, 1, 2].map((k) => normal[a * 3 + k] + normal[b * 3 + k]), l = hypot(...n) || 1;
        normal.push(n[0] / l, n[1] / l, n[2] / l);
        mid.set(key, m); split += 1;
      }
      return m;
    };
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i], index[i + 1], index[i + 2]], ab = half(a, b), bc = half(b, c), ca = half(c, a);
      const n = (ab >= 0) + (bc >= 0) + (ca >= 0);
      if (!n) next.push(a, b, c);
      else if (n === 3) next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
      else if (n === 1) { if (ab >= 0) next.push(a, ab, c, ab, b, c); else if (bc >= 0) next.push(a, b, bc, a, bc, c); else next.push(a, b, ca, ca, b, c); }
      else if (ab < 0) next.push(a, b, bc, a, bc, ca, ca, bc, c);
      else if (bc < 0) next.push(b, c, ca, b, ca, ab, ab, ca, a);
      else next.push(c, a, ab, c, ab, bc, bc, ab, b);
    }
    index = next;
    if (!split) break;
  }
  area.index = index;
  return area;
}
