// The courtyard in front of the hall: paving, walls, gate, censer, stone lamps, lions, plum trees.
import * as C from '../../public/js/core/palette.js';
import { CENSER, COURT, GATE, HALL, LAMP_POSTS, LIONS, STEPS, STRINGS, TREES } from '../../public/js/world/layout.js';
import { GATE_COUPLET, SCROLL } from '../../public/js/text.js';
import { PI, TAU, abs, at, cos, floor, hypot, max, shade, sin } from './kit.mjs';
import * as P from './parts.mjs';
import { BRIGHT, GOLD, GRANITE, RED, SLATE, chance } from './parts.mjs';
import { board, incense } from './hall.mjs';

export function buildCourt(kit, lion) {
  yard(kit); walls(kit); gate(kit); censer(kit); lamps(kit); lions(kit, lion); trees(kit);
}

function yard(kit) {
  kit.area('yard', 0.72);
  const slab = (x, z, w, d, paint, lift = 0) => kit.block(x, -0.05 + lift, z, w - 0.012, 0.1, d - 0.012, paint, { bevel: 0.012, skip: 'y-' });
  const rows = floor((36 - STEPS.from) / 0.9);
  for (let j = -4; j < rows; j += 1) {
    const z = STEPS.from + (j + 0.5) * 0.9, shift = (j % 2) * 0.65;
    for (const s of [-1, 1]) for (let x = 1.9; x < COURT.x; ) {
      const w = Math.min(COURT.x - x, x === 1.9 ? 1.3 - shift * 0.6 : 1.3);
      if (w > 0.1 && !(z < STEPS.to && x + w < (j < 0 ? HALL.x + 0.2 : STEPS.x))) slab(s * (x + w / 2), z, w, 0.9, shade(GRANITE, 0.5 + 0.34 * chance(x * s, j)));
      x += w;
    }
  }
  const long = floor((36 - STEPS.to) / 1.3); // processional way
  slab(0, STEPS.to - 0.2, 3.8, 0.4, shade(SLATE, 0.8), 0.012); // sill at the foot of the steps
  for (let j = 0; j < long; j += 1) {
    const z = STEPS.to + (j + 0.5) * 1.3;
    for (const s of [-1, 1]) slab(s * 1.7, z, 0.4, 1.3, shade(SLATE, 0.75 + 0.25 * chance(j, s)), 0.012);
    slab(0, z, 3.0, 1.3, shade([...C.hex(0x9a5f48), 0, 0.5, 0], 0.72 + 0.25 * chance(j, 4)), 0.004);
    if (j % 2) continue;
    kit.within(at(0, 0, z, 0, -PI / 2), () => {
      kit.lathe([[0.5, 0], [0.49, 0.012], [0.42, 0.012], [0.41, 0]], shade(GRANITE, 0.9), at(0, 0, 0.004, 0, PI / 2), 28);
      for (let i = 0; i < 8; i += 1) kit.plate(P.petalOutline(0.1, 0.34), 0.014, shade(GRANITE, i % 2 ? 0.9 : 0.72), at(0, 0, 0.004, 0, 0, (i / 8) * TAU).multiply(at(0, 0.05, 0)), { bevel: 0.006 });
    });
  }
}

/** Courtyard wall along x, centred, seen from +Z; cap of tiles on both sides. */
function wall(kit, matrix, length, { windows = 0, height = 3.1 } = {}) {
  kit.within(matrix, () => {
    kit.block(0, 0.3, 0, length, 0.6, 0.46, GRANITE, { bevel: 0.03, skip: 'z-' });
    kit.block(0, 0.65, 0, length, 0.1, 0.5, SLATE, { bevel: 0.03, skip: 'z-' });
    const n = max(1, windows), w = length / n, hole = 1.25;
    const brick = [...C.hex(0x9c2f1f), 0, 0.75, 0], white = [...C.hex(0xd8cbb2), 0, 0.75, 0];
    for (let i = 0; i < n; i += 1) {
      const x = (i + 0.5) * w - length / 2;
      if (windows) {
        for (const s of [-1, 1]) kit.block(x + s * (w / 4 + hole / 4), 1.7, 0, w / 2 - hole / 2, 2, 0.34, brick, { skip: 'z-' });
        kit.block(x, 0.89, 0, hole, 0.38, 0.34, brick, { skip: 'z-' }); kit.block(x, 2.51, 0, hole, 0.38, 0.34, brick, { skip: 'z-' });
        P.frame(kit, at(x, 1.7, 0.12), hole + 0.22, 1.46, 0.12, 0.12, white);
        for (let k = 0; k < 7; k += 1) kit.lathe([[0.045, -0.6], [0.06, -0.4], [0.035, -0.18], [0.065, 0], [0.035, 0.18], [0.06, 0.4], [0.045, 0.6]], C.JADE, at(x + ((k + 0.5) / 7 - 0.5) * hole, 1.7, 0.02), 8);
        kit.block(x, 1.7, -0.12, hole, 1.24, 0.04, C.DARK_LACQUER);
      } else kit.block(x, 1.7, 0, w, 2, 0.34, brick, { skip: 'z-' });
      kit.block(x - w / 2, 1.55, 0.03, 0.36, 3.1, 0.52, white, { bevel: 0.03 });
      P.cloud(kit, at(x - w / 2, 2.4, 0.28, 0, 0, 0, 0.3), C.ROSE_GOLD, BRIGHT, 0.06);
    }
    kit.block(0, 2.82, 0.02, length, 0.24, 0.46, white, { bevel: 0.02, skip: 'z-' });
    for (let i = 0; i < n * 2; i += 1) P.cloud(kit, at(((i + 0.5) / (n * 2) - 0.5) * length, 2.8, 0.24, 0, 0, 0, 0.42), i % 2 ? C.AZURE : C.JADE, GOLD, 0.03);
    const cap = { half: length / 2, topHalf: length / 2, z: 0.52, y: height - 0.12, topZ: 0, topY: height + 0.32, lift: 0, gap: 0.34, segments: 2, both: false, caps: false };
    P.roofSlope(kit, cap); P.roofSlope(kit, { ...cap, matrix: at(0, 0, 0, PI) });
    P.ridge(kit, [[-length / 2, height + 0.3, 0], [0, height + 0.3, 0], [length / 2, height + 0.3, 0]], () => [0.2, 0.2], P.PLASTER);
  });
}

function walls(kit) {
  kit.area('walls2', 0.62);
  const from = 5.2, to = GATE.z, len = to - from;
  for (const s of [-1, 1]) {
    wall(kit, at(s * COURT.x, 0, (from + to) / 2, -s * PI / 2), len, { windows: 8 });
    wall(kit, at(s * (HALL.x + 0.3 + COURT.x) / 2, 0, from), COURT.x - HALL.x - 0.3, { windows: 1 });
    wall(kit, at(s * (6.9 + COURT.x) / 2, 0, GATE.z, PI), COURT.x - 6.9, { windows: 1 });
  }
}

function gate(kit) {
  kit.area('gate', 0.5);
  const { z } = GATE;
  for (const s of [-1, 1]) for (const [x, h] of [[2.75, 5.5], [6.3, 4.3]]) {
    kit.block(s * x, 0.45, z, 0.86, 0.9, 1.7, GRANITE, { bevel: 0.05 });
    kit.block(s * x, 0.95, z, 0.72, 0.12, 1.4, SLATE, { bevel: 0.03 });
    kit.block(s * x, h / 2 + 0.5, z, 0.5, h - 1, 0.5, RED, { bevel: 0.05 });
    for (const y of [1.15, h - 0.1]) kit.block(s * x, y, z, 0.56, 0.16, 0.56, BRIGHT, { bevel: 0.03 });
    for (const f of [-1, 1]) kit.lathe([[0.3, -0.1], [0.34, -0.04], [0.34, 0.04], [0.3, 0.1], [0, 0.1]], SLATE, at(s * x, 1.28, z + f * 0.62, PI / 2, 0, PI / 2), 22);
  }
  const deck = (a, b, y, h) => P.beam(kit, [a, y, z], [b, y, z], h, 0.34);
  deck(-2.75, 2.75, 4.35, 0.46); deck(-2.75, 2.75, 5.55, 0.5);
  for (const s of [-1, 1]) { deck(s > 0 ? 2.75 : -6.3, s > 0 ? 6.3 : -2.75, 3.35, 0.42); deck(s > 0 ? 2.75 : -6.3, s > 0 ? 6.3 : -2.75, 4.4, 0.42); }
  // name board, read by someone standing in the courtyard (facing +Z)
  kit.within(at(0, 4.95, z, PI), () => {
    kit.block(0, 0, 0, 5.0, 0.74, 0.16, [...C.hex(0x0f2a4c), 0, 0.3, 0], { bevel: 0.02 });
    for (const f of [0, PI]) kit.within(at(0, 0, 0, f), () => { P.frame(kit, at(0, 0, 0.05), 3.5, 0.78, 0.07, 0.07, BRIGHT); kit.text(SCROLL, 0.56, 0.06, BRIGHT, at(0, 0, 0.08), { gap: 1.35 }); });
  });
  for (const s of [-1, 1]) for (const f of [0, PI]) kit.within(at(s * 4.52, 3.87, z, f), () => {
    kit.block(0, 0, 0, 3.0, 0.62, 0.1, RED);
    for (const k of [-1, 0, 1]) P.cloud(kit, at(k * 0.95, -0.02, 0.05, 0, 0, 0, 0.7), GOLD, BRIGHT, 0.05);
  });
  // first line on the reader's right: the reader faces +Z, so that is the -X side
  GATE_COUPLET.forEach((words, i) => board(kit, at(i ? 2.75 : -2.75, 2.75, z - 0.29, PI), words, 0.3));
  const top = (x, y, half, count, lift) => {
    for (let i = 0; i < count; i += 1) for (const f of [-1, 1]) P.bracket(kit, at(x + ((i + 0.5) / count - 0.5) * half * 1.7, y - 0.62, z + f * 0.08, f > 0 ? 0 : PI, 0, 0, 0.85), { tone: i % 2, step: 0.2 });
    const r = { half, topHalf: half * 0.86, z: 1.25, y, topZ: 0, topY: y + 0.95, lift, segments: 5, gap: 0.26 };
    for (const f of [0, PI]) P.roofSlope(kit, { ...r, matrix: at(x, 0, z, f) });
    const tip = (t) => y + 0.93 + 0.5 * abs(t) ** 3 * (lift + 0.4), pts = Array.from({ length: 9 }, (_, i) => { const t = i / 4 - 1; return [x + t * half * 0.98, tip(t), z]; });
    P.ridge(kit, pts, (t) => [0.22 * (1 - 0.5 * abs(t * 2 - 1) ** 4), 0.34 * (1 - 0.6 * abs(t * 2 - 1) ** 4)], P.PLASTER);
    P.ridge(kit, pts.map(([a, b, c], i) => [a, b + 0.33 * (1 - 0.6 * abs(i / 4 - 1) ** 4), c]), () => [0.28, 0.07], BRIGHT);
    for (const s of [-1, 1]) kit.plate([[-1.2, 0], [1.2, 0], [0, 0.9]], 0.08, P.PLASTER, at(x + s * (half * 0.86), y + 0.02, z, s * PI / 2));
  };
  top(0, 6.55, 3.7, 7, 0.55);
  for (const s of [-1, 1]) top(s * 4.75, 5.2, 2.35, 4, 0.4);
  // sacred pearl in flames on the ridge
  kit.lathe([[0, -0.24], [0.13, -0.2], [0.22, -0.09], [0.24, 0.02], [0.2, 0.14], [0.1, 0.22], [0, 0.24]], [...C.hex(0xff8a30), 0, 0.3, 1.4], at(0, 8.05, z), 18);
  for (let i = 0; i < 9; i += 1) kit.plate([[-0.07, 0], [0.07, 0], [0.05, 0.2], [0.08, 0.34], [-0.03, 0.5], [-0.07, 0.22]], 0.05, BRIGHT, at(0, 8.05, z - 0.02, 0, 0, (i / 8 - 0.5) * PI * 1.3).multiply(at(0, 0.22, 0)), { bevel: 0.012 });
}

function censer(kit) {
  kit.area('censer', 0.26);
  const BRONZE = [...C.hex(0xa8742e), 0.9, 0.36, 0];
  kit.within(at(0, 0, CENSER.z), () => {
    kit.lathe([[1.75, 0], [1.75, 0.14], [1.7, 0.17], [1.55, 0.17], [1.55, 0.3], [1.5, 0.34], [0, 0.34]], GRANITE, at(0, 0, 0, PI / 8), 8);
    kit.lathe([[0.62, 0.62], [0.9, 0.7], [1.05, 0.86], [1.1, 1.04], [1.04, 1.2], [0.94, 1.28], [1.0, 1.32], [1.14, 1.36], [1.16, 1.42], [1.14, 1.47], [0.98, 1.47], [0.95, 1.4]], BRONZE, at(), 56);
    kit.lathe([[0.96, 1.4], [0.5, 1.43], [0, 1.45]], [...C.hex(0x8d7f70), 0, 0.95, 0], at(), 28);
    for (const y of [0.9, 1.17]) kit.lathe([[1.06, 0], [1.13, 0.012], [1.13, 0.028], [1.06, 0.04]], BRIGHT, at(0, y, 0), 56);
    for (let i = 0; i < 12; i += 1) kit.within(at(0, 1.02, 0, (i / 12) * TAU), () => {
      if (i % 3) P.cloud(kit, at(0, 0, 1.08, 0, 0, 0, 0.42), BRIGHT, GOLD, 0.05);
      else kit.text(i % 6 ? '財' : '福', 0.24, 0.05, BRIGHT, at(0, 0.03, 1.085));
    });
    for (let i = 0; i < 3; i += 1) kit.within(at(0, 0, 0, (i / 3) * TAU + PI), () => {
      kit.tube([[0, 0.86, 0.86], [0, 0.72, 1.02], [0, 0.54, 0.98], [0, 0.42, 0.98], [0, 0.35, 1.08]], (t) => 0.17 - 0.09 * sin(t * PI) + 0.02 * t, BRONZE, { sides: 12, steps: 16 });
      P.cloud(kit, at(0, 0.78, 1.12, 0, -0.35, 0, 0.42), BRIGHT, GOLD, 0.08);
    });
    for (const s of [-1, 1]) kit.within(at(s * 1.08, 1.3, 0, 0), () => {
      for (const f of [-1, 1]) kit.tube([[0, 0, f * 0.2], [s * 0.16, 0.06, f * 0.22], [s * 0.2, 0.3, f * 0.24], [s * 0.14, 0.5, f * 0.16], [s * 0.12, 0.54, 0]], 0.05, BRONZE, { sides: 10, steps: 18 });
      P.cloud(kit, at(s * 0.17, 0.52, 0, s * PI / 2, 0, 0, 0.36), BRIGHT, GOLD, 0.05);
    });
    for (let i = 0; i < 70; i += 1) {
      const r = 0.84 * Math.sqrt(chance(i, 1)), a = chance(i, 2) * TAU, big = i < 6;
      incense(kit, at(r * sin(a), 1.4, r * cos(a), chance(i, 3) * TAU, (chance(i, 4) - 0.5) * 0.3, (chance(i, 5) - 0.5) * 0.2), 0.42 + 0.3 * chance(i, 6) + (big ? 0.3 : 0), big ? 0.014 : 0.007);
    }
  });
}

function lamps(kit) {
  kit.area('lamps', 0.4);
  for (const [x, z] of LAMP_POSTS) kit.within(at(x, 0, z, PI / 8), () => {
    kit.lathe([[0.5, 0], [0.5, 0.12], [0.42, 0.16], [0.42, 0.24], [0.3, 0.32], [0.17, 0.4], [0.15, 0.5]], GRANITE, at(), 8);
    kit.lathe([[0.15, 0.5], [0.13, 0.85], [0.17, 0.9], [0.13, 0.95], [0.14, 1.28], [0.34, 1.42], [0.36, 1.5], [0.3, 1.52]], GRANITE, at(), 8);
    for (let i = 0; i < 8; i += 1) kit.within(at(0, 1.72, 0, (i / 8) * TAU + PI / 8), () => {
      if (i % 2) kit.block(0, 0, 0.245, 0.2, 0.4, 0.05, GRANITE, { bevel: 0.01 });
      else { kit.block(0, 0, 0.235, 0.21, 0.4, 0.02, P.FLAME, { bevel: 0 }); P.lattice(kit, at(0, 0, 0.255), 0.2, 0.38, RED, { cell: 0.1, bar: 0.013 }); }
    });
    kit.lathe([[0.3, 1.92], [0.56, 1.93], [0.6, 1.99], [0.34, 2.12], [0.16, 2.26], [0.12, 2.3], [0.15, 2.36], [0.1, 2.46], [0, 2.52]], SLATE, at(), 8);
  });
  for (const z of STRINGS) for (const s of [-1, 1]) kit.within(at(s * 10.6, 0, z), () => { // poles for the lantern strings
    kit.lathe([[0.24, 0], [0.24, 0.1], [0.17, 0.16], [0.15, 0.42], [0.1, 0.5]], GRANITE, at(), 12);
    kit.lathe([[0.062, 0.5], [0.055, 5.75]], RED, at(), 10);
    for (const y of [0.56, 2.4, 4.2]) kit.lathe([[0.062, 0], [0.078, 0.02], [0.078, 0.09], [0.062, 0.11]], BRIGHT, at(0, y, 0), 10);
    kit.lathe([[0.055, 5.72], [0.1, 5.76], [0.1, 5.8], [0.05, 5.84], [0.1, 5.94], [0.085, 6.02], [0.03, 6.1], [0, 6.24]], BRIGHT, at(), 10);
  });
}

function lions(kit, lion) {
  kit.area('lions', 0.5);
  LIONS.forEach(([x, z], i) => kit.within(at(x, 0, z), () => {
    kit.block(0, 0.1, 0, 1.7, 0.2, 2.0, SLATE, { bevel: 0.03 });
    kit.block(0, 0.42, 0, 1.36, 0.5, 1.66, GRANITE, { bevel: 0.02 });
    kit.block(0, 0.73, 0, 1.6, 0.14, 1.9, SLATE, { bevel: 0.03 });
    for (const [ry, d, w] of [[0, 0.83, 1.36], [PI / 2, 0.68, 1.66], [-PI / 2, 0.68, 1.66]]) kit.within(at(0, 0, 0, ry), () => {
      P.frame(kit, at(0, 0.43, d), w - 0.1, 0.4, 0.04, 0.03, SLATE); P.cloud(kit, at(0, 0.41, d, 0, 0, 0, 0.62), GRANITE, SLATE, 0.05);
    });
    kit.raw(lion, at(0, 0.8 + 1.22 * 0.74, 0, 0, 0, 0, [i ? -0.74 : 0.74, 0.74, 0.74]));
  }));
}

function trees(kit) {
  kit.area('trees', 1.5);
  const BARK = [...C.hex(0x4a332a), 0, 0.85, 0];
  TREES.forEach(([x, z, size], t) => kit.within(at(x, 0, z, t * 2.1, 0, 0, size), () => {
    kit.lathe([[0.95, 0], [0.95, 0.36], [1.0, 0.4], [1.0, 0.48], [0.82, 0.48], [0.8, 0.4], [0, 0.42]], GRANITE, at(0, 0, 0, PI / 8), 8);
    let seed = t * 31 + 7;
    const r = () => chance((seed += 1), t);
    const tips = [];
    const grow = (p, dir, length, thick, level) => {
      const pts = [p]; let d = dir;
      for (let i = 0; i < 4; i += 1) {
        const n = [d[0] + (r() - 0.5) * 0.75, d[1] + (r() - 0.42) * 0.5, d[2] + (r() - 0.5) * 0.75], l = hypot(...n); d = n.map((v) => v / l);
        pts.push(pts.at(-1).map((v, k) => v + (d[k] * length) / 4));
        if (level > 1) tips.push(pts.at(-1));
      }
      kit.tube(pts, (k) => thick * (1 - 0.55 * k), BARK, { sides: level ? 5 : 8, steps: level > 1 ? 4 : 8 });
      if (level === 3) return;
      const n = level ? 3 : 4;
      for (let i = 0; i < n; i += 1) {
        const a = ((i + r() * 0.6) / n) * TAU, from = pts[2 + (i % 3)] ?? pts.at(-1);
        grow(from, [cos(a) * 0.85, 0.42 + r() * 0.5, sin(a) * 0.85], length * (0.58 + r() * 0.16), thick * 0.48, level + 1);
      }
    };
    grow([0, 0.4, 0], [0.12, 1, 0.05], 2.1, 0.17, 0);
    const pinks = [0xffb3c4, 0xff8fae, 0xffd6de].map((c) => [...C.hex(c), 0, 0.7, 0.1]);
    for (const p of tips) for (let i = 0; i < 2; i += 1) flower(kit, at(p[0] + (r() - 0.5) * 0.3, p[1] + (r() - 0.5) * 0.26, p[2] + (r() - 0.5) * 0.3, r() * TAU, (r() - 0.5) * 2.4, 0, 0.085 + r() * 0.05), pinks[floor(r() * 3)]);
  }));
}
/** Cheap open blossom: five petals around a heart, seen from both sides. */
function flower(kit, matrix, paint) {
  const pos = [0, 0, 0], idx = [], nor = [0, 0, 1];
  for (let i = 0; i < 5; i += 1) { const a = (i / 5) * TAU, b = ((i + 0.5) / 5) * TAU; pos.push(cos(a) * 0.45, sin(a) * 0.45, 0.1, cos(b), sin(b), 0.32); nor.push(cos(a) * -0.3, sin(a) * -0.3, 0.9, cos(b) * -0.5, sin(b) * -0.5, 0.8); }
  for (let i = 0; i < 5; i += 1) { const a = 1 + i * 2, b = a + 1, c = 1 + ((i + 1) % 5) * 2; idx.push(0, a, c, a, b, c, 0, c, a, a, c, b); }
  kit.put(P.mesh(pos, nor, idx), (x, y) => (hypot(x, y) < 0.1 ? [...C.hex(0xf2c14a), 0, 0.7, 0.2] : paint), matrix);
}
