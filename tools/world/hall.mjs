// The hall of the God of Wealth: floor, walls, painted timber, dome of brackets, altar, doors, porch, roof.
import * as C from '../../public/js/core/palette.js';
import { CAISSON, COIN_BOX, COLUMNS, DEITY, DOOR, FLOOR, HALL, LAMP_WALL, PORCH_COLUMNS, STEPS, TABLE } from '../../public/js/world/layout.js';
import { COIN_BOX as COIN_TEXT, COIN_VALUE, COUPLET, PLAQUE } from '../../public/js/text.js';
import { PI, TAU, abs, at, cos, max, shade, sin } from './kit.mjs';
import * as P from './parts.mjs';
import { BRIGHT, GOLD, GRANITE, RED, SLATE, TIMBER, chance } from './parts.mjs';

const POLISHED = [...C.hex(0x40302b), 0, 0.17, 0];
const WALL = 0.32;

export function buildHall(kit) {
  floors(kit); walls(kit); columns(kit); timber(kit); ceiling(kit); caisson(kit);
  altar(kit); table(kit); coinBox(kit); doors(kit); porch(kit); roof(kit);
}

function floors(kit) {
  kit.area('floor', 0.34);
  const n = 14, w = 14 / n;
  for (let i = 0; i < n; i += 1) for (let j = 0; j < 14; j += 1) {
    const x = -7 + (i + 0.5) * w, z = -8.4 + (j + 0.5) * (14.4 / 14);
    kit.block(x, FLOOR - 0.03, z, w - 0.006, 0.06, 14.4 / 14 - 0.006, shade((i + j) % 2 ? POLISHED : [...C.hex(0x5a4236), 0, 0.17, 0], 0.85 + 0.3 * chance(i, j)), { bevel: 0.005, skip: 'y-' });
  }
  for (let i = 0; i < 13; i += 1) for (let j = 0; j < 2; j += 1) { // porch
    kit.block(-7.8 + (i + 0.5) * 1.2, FLOOR - 0.03, 6 + (j + 0.5) * 1.3, 1.19, 0.06, 1.29, shade(GRANITE, 0.8 + 0.3 * chance(i, j, 5)), { bevel: 0.008, skip: 'y-' });
  }
  // carpet: from the threshold to the coin box
  const from = 5.5, to = COIN_BOX.z + 0.5, len = from - to, mid = (from + to) / 2;
  const cloth = (v, k = 1) => [...C.hex(v).map((c) => c * k), 0, 0.92, 0], thread = [...C.hex(0xe0a23a), 0.55, 0.5, 0];
  kit.block(0, FLOOR + 0.01, mid, 1.9, 0.024, len, cloth(0xa80f0c), { bevel: 0.008, skip: 'y-' });
  for (const s of [-1, 1]) for (const [x, bar] of [[0.88, 0.045], [0.76, 0.018]]) kit.block(s * x, FLOOR + 0.021, mid, bar, 0.008, len - 0.1, thread, { bevel: 0.002, skip: 'y-' });
  for (let i = 0; i < 6; i += 1) {
    const z = to + ((i + 0.5) / 6) * len;
    kit.within(at(0, FLOOR + 0.02, z, 0, -PI / 2), () => {
      P.cloud(kit, at(0, -0.02, 0, 0, 0, 0, [0.92, 0.92, 0.12]), thread, cloth(0xffd27a));
      for (const s of [-1, 1]) kit.block(s * 0.6, 0, 0, 0.09, 0.09, 0.012, thread, { bevel: 0.004, rz: PI / 4 });
    });
  }
  for (const s of [-1, 1]) { // kneeling cushions
    kit.lathe([[0.3, 0], [0.37, 0.03], [0.4, 0.09], [0.37, 0.15], [0.26, 0.185], [0, 0.19]], cloth(0xb8140f), at(s * 1.42, FLOOR + 0.03, 0.05), 26);
    kit.lathe([[0.4, 0], [0.415, 0.015], [0.4, 0.03]], thread, at(s * 1.42, FLOOR + 0.105, 0.05), 26);
    kit.within(at(s * 1.42, FLOOR + 0.212, 0.05, 0, -PI / 2), () => { for (let i = 0; i < 8; i += 1) kit.plate(P.petalOutline(0.07, 0.22), 0.012, thread, at(0, 0, 0, 0, 0, (i / 8) * TAU).multiply(at(0, 0.03, 0)), { bevel: 0.004 }); });
  }
}

function dado(kit, length, h = 1.02) { // carved stone base of a wall, facing +Z, centred on x
  kit.block(0, 0.09, 0.09, length, 0.18, 0.18, SLATE, { bevel: 0.02, skip: 'z-' });
  kit.block(0, h / 2, 0.02, length, h, 0.1, GRANITE, { bevel: 0.01, skip: 'z-' });
  kit.block(0, h - 0.03, 0.08, length, 0.1, 0.16, SLATE, { bevel: 0.025, skip: 'z-' });
  const n = max(1, Math.round(length / 1.25)), w = length / n;
  for (let i = 0; i < n; i += 1) {
    const x = (i + 0.5) * w - length / 2;
    P.frame(kit, at(x, 0.56, 0.06), w - 0.12, 0.62, 0.05, 0.045, SLATE);
    P.cloud(kit, at(x, 0.53, 0.06, 0, 0, 0, 0.62), GRANITE, SLATE, 0.06);
  }
}

function walls(kit) {
  kit.area('walls', 0.4);
  const height = HALL.ceiling - FLOOR, L = LAMP_WALL, depth = HALL.front - HALL.back, midZ = (HALL.front + HALL.back) / 2;
  for (const s of [-1, 1]) kit.within(at(s * HALL.x, FLOOR, midZ, -s * PI / 2), () => { // inside, facing the middle
    // local x runs along the wall; the lamps sit between two gold rails
    kit.block(0, height / 2, -WALL / 2, depth, height, WALL, TIMBER, { bevel: 0 });
    dado(kit, depth);
    const y0 = L.y[0] - FLOOR, y1 = L.y[1] - FLOOR, zc = (L.z[0] + L.z[1]) / 2 - midZ, w = L.z[1] - L.z[0];
    P.frame(kit, at(s * zc, (y0 + y1) / 2, 0), w + 0.24, y1 - y0 + 0.24, 0.12, 0.2, GOLD);
    for (let i = 0; i <= 5; i += 1) kit.block(s * zc + (i / 5 - 0.5) * w, (y0 + y1) / 2, 0.1, 0.09, y1 - y0, 0.19, RED, { bevel: 0.02 });
    for (let i = 0; i < 14; i += 1) { // frieze
      const x = ((i + 0.5) / 14 - 0.5) * depth;
      kit.block(x, y1 + 0.46, 0.03, depth / 14 - 0.08, 0.46, 0.06, i % 2 ? C.AZURE : C.MALACHITE, { bevel: 0.015, skip: 'z-' });
      P.cloud(kit, at(x, y1 + 0.44, 0.05, 0, 0, 0, 0.62), GOLD, BRIGHT, 0.04);
    }
  });
  // back wall: gilded folding screen
  kit.within(at(0, FLOOR, HALL.back), () => {
    kit.block(0, height / 2, -WALL / 2, HALL.x * 2, height, WALL, TIMBER, { bevel: 0 });
    dado(kit, HALL.x * 2);
    for (const s of [-1, 0, 1]) {
      const x = s * 4.55, w = s ? 4.1 : 4.7;
      kit.block(x, 3.45, 0.04, w, 4.5, 0.1, RED, { bevel: 0.02, skip: 'z-' });
      P.frame(kit, at(x, 3.45, 0.08), w, 4.5, 0.14, 0.12, GOLD);
      if (!s) continue;
      for (let r = 0; r < 6; r += 1) for (let c = 0; c < 4; c += 1) P.cloud(kit, at(x + (c - 1.5 + (r % 2) * 0.5 - 0.25) * 0.92, 1.72 + r * 0.7, 0.09, 0, 0, 0, 0.8), (r + c) % 3 ? GOLD : C.ROSE_GOLD, BRIGHT, 0.05);
    }
  });
  // front wall, both faces
  const side = HALL.x - DOOR.x, cx = DOOR.x + side / 2, win = { w: 2.7, h: 2.5, y: 2.45 };
  for (const s of [-1, 1]) for (const f of [-1, 1]) kit.within(at(s * cx, FLOOR, HALL.front, f > 0 ? 0 : PI), () => {
    dado(kit, side);
    const z = 0.02, d = 0.12, wall = f > 0 ? P.PLASTER : RED, post = (side - win.w) / 2;
    for (const e of [-1, 1]) kit.block(e * (side - post) / 2, win.y, z, post, win.h, d, wall, { skip: 'z-' });
    kit.block(0, 1.11, z, side, 0.2, d, wall, { skip: 'z-' });
    kit.block(0, 4.75, z, side, 2.1, d, wall, { skip: 'z-' });
    P.frame(kit, at(0, win.y, z), win.w + 0.24, win.h + 0.24, 0.14, 0.14, f > 0 ? SLATE : GOLD);
    for (const e of [-1, 0, 1]) P.cloud(kit, at(e * 1.4, 4.42, 0.08, 0, 0, 0, 1.05), f > 0 ? C.ROSE_GOLD : GOLD, BRIGHT, 0.05);
  });
  for (const s of [-1, 1]) P.lattice(kit, at(s * cx, FLOOR + win.y, HALL.front), win.w, win.h, [...C.hex(0x7a1510), 0, 0.4, 0], { cell: 0.27 });
  kit.within(at(0, FLOOR, HALL.front), () => { // over the door
    P.lattice(kit, at(0, DOOR.height + 0.62, 0), DOOR.x * 2, 0.84, [...C.hex(0x7a1510), 0, 0.4, 0], { cell: 0.28 });
    kit.block(0, DOOR.height + 0.1, 0, DOOR.x * 2 + 0.5, 0.24, 0.42, RED, { bevel: 0.03 });
    for (const f of [-1, 1]) for (let i = 0; i < 4; i += 1) P.blossom(kit, at((i - 1.5) * 1.1, DOOR.height + 0.1, f * 0.21, f > 0 ? 0 : PI), 0.24, BRIGHT, C.RUBY);
    kit.block(0, 5.8, 0, DOOR.x * 2 + 0.1, 1.55, 0.24, RED, { bevel: 0.02 });
    for (const s of [-1, 1]) kit.block(s * (DOOR.x + 0.12), DOOR.height / 2, 0, 0.26, DOOR.height, 0.44, RED, { bevel: 0.03 });
    kit.block(0, 0.05, 0, DOOR.x * 2, 0.1, 0.26, RED, { bevel: 0.03 });
    kit.block(0, 0.105, 0, DOOR.x * 2, 0.014, 0.2, GOLD, { bevel: 0.004 });
  });
}

function shaft(kit, x, z, y0, y1, r, paint, bands = true) {
  kit.lathe([[r * 1.55, 0], [r * 1.6, 0.05], [r * 1.6, 0.12], [r * 1.35, 0.17], [r * 1.55, 0.27], [r * 1.5, 0.36], [r * 1.14, 0.43]], SLATE, at(x, y0, z), 24);
  kit.lathe([[r, 0.4], [r, y1 - y0]], paint, at(x, y0, z), 26);
  if (!bands) return;
  for (const [y, h] of [[0.43, 0.14], [y1 - y0 - 0.62, 0.1], [y1 - y0 - 0.2, 0.2]]) kit.lathe([[r, 0], [r * 1.1, 0.015], [r * 1.1, h - 0.015], [r, h]], BRIGHT, at(x, y0 + y, z), 26);
  kit.within(at(x, y0 + y1 - y0 - 0.5, z), () => { for (let i = 0; i < 10; i += 1) kit.plate(P.petalOutline(0.075, 0.24), 0.03, i % 2 ? C.AZURE : C.MALACHITE, at(0, 0, 0, (i / 10) * TAU).multiply(at(0, 0, r * 0.98)), { bevel: 0.01 }); });
}

/** Vertical board of raised characters, facing +Z. */
export function board(kit, matrix, words, size, { back = RED, letters = BRIGHT } = {}) {
  const h = words.length * size * 1.08 + 0.3, w = size * 1.42;
  kit.within(matrix, () => {
    kit.block(0, 0, 0, w, h, 0.06, back, { bevel: 0.02 });
    P.frame(kit, at(0, 0, 0.02), w, h, 0.045, 0.035, GOLD);
    kit.text(words, size, 0.04, letters, at(0, 0, 0.03), { dir: 'v', gap: 1.08 });
    for (const s of [-1, 1]) P.cloud(kit, at(0, s * (h / 2 + 0.05), 0.01, 0, 0, s > 0 ? 0 : PI, w * 0.95), GOLD, BRIGHT, 0.05);
  });
}

function columns(kit) {
  kit.area('columns', 0.32);
  for (const [x, z] of COLUMNS) shaft(kit, x, z, FLOOR, 6.12, 0.31, RED);
  for (const s of [-1, 1]) for (const z of [HALL.back + 0.2, -3.3, 1.7, HALL.front - 0.3]) shaft(kit, s * (HALL.x - 0.12), z, FLOOR, 6.12, 0.2, RED, false);
}

function timber(kit) {
  kit.area('timber', 0.42);
  const y = 6.28, [bx, bz] = [HALL.x - 0.1, [HALL.back + 0.1, HALL.front - 0.12]];
  for (const z of [-3.3, 1.7]) for (const [a, b] of [[-bx, -4.2], [-4.2, 4.2], [4.2, bx]]) P.beam(kit, [a, y, z], [b, y, z], 0.44, 0.26);
  for (const s of [-1, 1]) {
    for (const [a, b] of [[bz[0], -3.3], [-3.3, 1.7], [1.7, bz[1]]]) {
      P.beam(kit, [s * 4.2, y, a], [s * 4.2, y, b], 0.44, 0.26);
      P.beam(kit, [s * bx, y, a], [s * bx, y, b], 0.44, 0.26, { faces: [s > 0 ? -1 : 1] });
    }
    for (const z of [-7.2, -5.9, -4.6, -2.3, -0.8, 0.7, 2.8, 4.0, 5.2]) P.bracket(kit, at(s * (bx - 0.06), 6.5, z, -s * PI / 2), { tone: 0 });
    for (const z of [-2.55, -0.8, 0.95]) for (const f of [-1, 1]) P.bracket(kit, at(s * 4.2 + f * 0.05, 6.5, z, f * PI / 2), { tone: 1, step: 0.13 });
  }
  P.beam(kit, [-bx, y, bz[0]], [bx, y, bz[0]], 0.44, 0.26, { faces: [1] });
  P.beam(kit, [-bx, y, bz[1]], [bx, y, bz[1]], 0.44, 0.26, { faces: [-1] });
  for (const x of [-6, -4.9, -3.2, -2, -0.7, 0.7, 2, 3.2, 4.9, 6]) {
    P.bracket(kit, at(x, 6.5, bz[0] + 0.1));
    P.bracket(kit, at(x, 6.5, bz[1] - 0.1, PI));
  }
  for (const z of [-3.3, 1.7]) for (const x of [-3, -1.8, -0.6, 0.6, 1.8, 3]) for (const f of [-1, 1]) P.bracket(kit, at(x, 6.5, z + f * 0.05, f > 0 ? 0 : PI), { tone: 1, step: 0.13 });
}

const SQUARE = 3.3; // half of the square opening around the dome
function ceiling(kit) {
  kit.area('ceiling', 0.55);
  const y = HALL.ceiling;
  const coffers = (x0, x1, z0, z1, nx, nz) => {
    const w = (x1 - x0) / nx, d = (z1 - z0) / nz;
    for (let i = 0; i < nx; i += 1) for (let j = 0; j < nz; j += 1) {
      const x = x0 + (i + 0.5) * w, z = z0 + (j + 0.5) * d;
      kit.block(x, y + 0.05, z, w - 0.08, 0.04, d - 0.08, (i + j) % 2 ? C.AZURE : C.MALACHITE, { bevel: 0.01, skip: 'y+' });
      kit.within(at(x, y + 0.03, z, 0, PI / 2), () => {
        kit.lathe([[0.3, 0], [0.29, 0.02], [0.25, 0.02], [0.24, 0]], GOLD, at(0, 0, 0, 0, PI / 2), 16);
        P.blossom(kit, at(), 0.42, C.ROSE_GOLD, C.RUBY);
      });
    }
    for (let i = 0; i <= nx; i += 1) kit.block(x0 + i * w, y, (z0 + z1) / 2, 0.09, 0.12, z1 - z0, RED, { bevel: 0.02, skip: 'y+' });
    for (let j = 0; j <= nz; j += 1) kit.block((x0 + x1) / 2, y + 0.005, z0 + j * d, x1 - x0, 0.11, 0.09, RED, { bevel: 0.02, skip: 'y+' });
  };
  const cz = CAISSON.z;
  coffers(-HALL.x, -SQUARE, HALL.back, HALL.front, 4, 15);
  coffers(SQUARE, HALL.x, HALL.back, HALL.front, 4, 15);
  coffers(-SQUARE, SQUARE, HALL.back, cz - SQUARE, 7, 5);
  coffers(-SQUARE, SQUARE, cz + SQUARE, HALL.front, 7, 3);
  const k = SQUARE * Math.tan(PI / 8);
  for (let q = 0; q < 4; q += 1) kit.within(at(0, y, cz, (q * PI) / 2), () => {
    kit.within(at(0, 0, 0, 0, PI / 2), () => {
      kit.plate([[SQUARE, k], [SQUARE, SQUARE], [k, SQUARE]], 0.03, C.AZURE, at(0, 0, -0.03), { bevel: 0.008 });
      P.cloud(kit, at(SQUARE * 0.83, SQUARE * 0.83, 0, 0, 0, -PI / 4, 1.05), GOLD, BRIGHT, 0.04);
    });
  });
}

/** Dome of five octagonal tiers, each in its own area so the show can turn and open them. */
export const TIER = [3.3, 2.72, 2.14, 1.56, 0.98];
function caisson(kit) {
  TIER.forEach((a, k) => {
    kit.area(`caisson${k}`, 0.36);
    const y = HALL.ceiling + 0.02 + k * 0.56, side = 2 * a * Math.tan(PI / 8), next = TIER[k + 1] ?? 0.62;
    kit.within(at(0, y, CAISSON.z, k % 2 ? PI / 8 : 0), () => {
      for (let i = 0; i < 8; i += 1) kit.within(at(0, 0, 0, (i / 8) * TAU), () => {
        // inner face of one side looks to the axis, i.e. toward -Z of a side placed at +Z
        kit.block(0, 0.28, a + 0.05, side + 0.05, 0.6, 0.1, k % 2 ? C.MALACHITE : RED, { bevel: 0.01, skip: 'z+' });
        kit.block(0, 0.02, a, side + 0.03, 0.07, 0.1, BRIGHT, { bevel: 0.02 });
        kit.block(0, 0.13, a, side, 0.03, 0.04, GOLD, { bevel: 0.01 });
        const n = [4, 3, 3, 2, 1][k];
        for (let j = 0; j < n; j += 1) P.bracket(kit, at(((j + 0.5) / n - 0.5) * side, 0.1, a - 0.03, PI, 0, 0, [0.72, 0.78, 0.72]), { tone: (k + j) % 2, step: 0.2 });
        // soffit up to the next tier
        const h = a - next + 0.06, inner = 2 * (next - 0.06) * Math.tan(PI / 8);
        kit.within(at(0, 0.565, a, 0, PI / 2), () => {
          kit.plate([[-side / 2, 0], [side / 2, 0], [inner / 2, -h], [-inner / 2, -h]], 0.03, C.AZURE, at(0, 0, 0), { bevel: 0.01 });
          P.cloud(kit, at(0, -h * 0.55, 0.02, 0, 0, PI, Math.min(0.75, side * 0.6)), GOLD, BRIGHT, 0.03);
        });
      });
      if (k === TIER.length - 1) { // gold coin of heaven closing the dome
        kit.within(at(0, 0.62, 0, 0, PI / 2), () => {
          kit.lathe([[0.74, 0], [0.76, 0.05], [0.7, 0.1], [0.62, 0.1], [0.6, 0.05], [0, 0.05]], BRIGHT, at(0, 0, 0, 0, PI / 2), 40);
          P.frame(kit, at(0, 0, 0.04), 0.4, 0.4, 0.06, 0.06, BRIGHT);
          kit.block(0, 0, 0.05, 0.3, 0.3, 0.02, P.FLAME, { bevel: 0.004 });
          for (let i = 0; i < 8; i += 1) kit.plate(P.petalOutline(0.09, 0.26), 0.03, C.ROSE_GOLD, at(0, 0, 0.05, 0, 0, (i / 8) * TAU).multiply(at(0, 0.3, 0)), { bevel: 0.01 });
        });
      }
    });
  });
}

function altar(kit) {
  kit.area('altar', 0.26);
  const top = DEITY.y - FLOOR; // 1.35
  kit.within(at(0, FLOOR, -6.3), () => {
    const slab = (y, h, w, d, p, bevel = 0.025) => kit.block(0, y + h / 2, 0, w, h, d, p, { bevel });
    slab(0, 0.14, 4.9, 3.3, SLATE); slab(0.14, 0.1, 4.75, 3.15, RED); slab(0.235, 0.03, 4.8, 3.2, BRIGHT, 0.01);
    slab(0.26, 0.2, 4.3, 2.75, RED); slab(0.46, 0.44, 4.1, 2.55, C.DARK_LACQUER); slab(0.9, 0.2, 4.3, 2.75, RED);
    slab(1.1, 0.03, 4.8, 3.2, BRIGHT, 0.01); slab(1.13, 0.16, 4.75, 3.15, RED); slab(top - 0.06, 0.06, 4.9, 3.3, GOLD);
    const rows = (m, len) => { P.lotusRow(kit, m.clone().multiply(at(0, 0.46, 0.04)), len, 0.21, C.VERMILION, { down: true, tilt: 0.55 }); P.lotusRow(kit, m.clone().multiply(at(0, 0.89, 0.02)), len, 0.23, C.VERMILION, { tilt: 0.6 }); };
    rows(at(0, 0, 1.4), 4.4); for (const s of [-1, 1]) rows(at(s * 2.18, 0, 0, s * PI / 2), 2.8);
    for (let i = 0; i < 5; i += 1) { // waist panels
      const x = (i - 2) * 0.8;
      P.frame(kit, at(x, 0.68, 1.27), 0.7, 0.4, 0.035, 0.04, GOLD);
      if (i % 2) P.blossom(kit, at(x, 0.68, 1.28), 0.34, C.ROSE_GOLD, C.RUBY); else P.cloud(kit, at(x, 0.66, 1.27, 0, 0, 0, 0.52), GOLD, BRIGHT, 0.05);
      if (i < 4) kit.lathe([[0.05, 0], [0.065, 0.04], [0.04, 0.09], [0.055, 0.2], [0.04, 0.31], [0.065, 0.36], [0.05, 0.4]], BRIGHT, at(x + 0.4, 0.48, 1.29), 10);
    }
  });
  kit.within(at(0, 5.02, -7.72), () => { // aureole behind the statue
    kit.lathe([[1.42, 0], [1.44, 0.06], [1.52, 0.09], [1.6, 0.06], [1.62, 0]], BRIGHT, at(0, 0, 0, 0, PI / 2), 64);
    kit.lathe([[1.66, 0.02], [1.7, 0.035], [1.74, 0.02]], [...C.hex(0xffb046), 0, 0.5, 2.2], at(0, 0, 0, 0, PI / 2), 64);
    kit.lathe([[1.78, 0], [1.8, 0.05], [1.88, 0.05], [1.9, 0]], GOLD, at(0, 0, 0, 0, PI / 2), 64);
    kit.lathe([[1.42, 0.0], [0, 0.0]], [...C.hex(0x9a1410), 0, 0.4, 0.1], at(0, 0, 0, 0, PI / 2), 48);
    for (let i = 0; i < 40; i += 1) { // rays
      const a = (i / 40) * TAU, long = i % 2 ? 0.95 : 1.2;
      kit.plate([[-0.045, 0], [0.045, 0], [0.012, long * 0.62], [0, long * 0.66], [-0.012, long * 0.62]], 0.03, i % 2 ? GOLD : BRIGHT, at(0, 0, 0.01, 0, 0, a).multiply(at(0, 0.62, 0)), { bevel: 0.008 });
    }
    for (let i = 0; i < 25; i += 1) { // tongues of fire
      const a = (i / 24 - 0.5) * PI * 1.42, s = 0.36 + 0.1 * cos(a * 2) + (i % 2) * 0.07;
      kit.plate([[-0.12, 0], [0.12, 0], [0.15, 0.2], [0.07, 0.42], [0.1, 0.62], [-0.05, 0.9], [-0.03, 0.55], [-0.14, 0.32], [-0.16, 0.14]].map(([x, y]) => [x * s * 1.6, y * s * 1.2]), 0.05, i % 2 ? C.ROSE_GOLD : BRIGHT, at(0, 0, 0, 0, 0, -a).multiply(at(0, 1.88, 0)), { bevel: 0.015 });
    }
  });
  for (const s of [-1, 1]) { // tall candle stands beside the altar
    kit.lathe([[0.3, 0], [0.32, 0.05], [0.14, 0.12], [0.06, 0.24], [0.1, 0.34], [0.05, 0.44], [0.045, 0.9], [0.09, 0.98], [0.045, 1.06], [0.04, 1.38], [0.2, 1.5], [0.22, 1.54], [0.12, 1.55]], BRIGHT, at(s * 2.95, FLOOR, -5.0), 18);
    P.candle(kit, s * 2.95, FLOOR + 1.5, -5.0, 0.62, 0.085);
    for (let i = 0; i < 2; i += 1) { // carved fans of clouds beside the throne
      P.cloud(kit, at(s * (2.35 + i * 0.12), DEITY.y + 0.5 + i * 0.62, -7.3 - i * 0.12, s * -0.25, 0, 0, [1.5 - i * 0.3, 1.5 - i * 0.3, 1.6]), i ? C.ROSE_GOLD : GOLD, BRIGHT, 0.08);
    }
  }
}

function table(kit) {
  kit.area('altar', 0.26);
  const { z, w, d, h } = TABLE;
  kit.within(at(0, FLOOR, z), () => {
    kit.block(0, h - 0.04, 0, w, 0.08, d, RED, { bevel: 0.02 });
    kit.block(0, h - 0.005, 0, w + 0.05, 0.022, d + 0.05, GOLD, { bevel: 0.008 });
    for (const s of [-1, 1]) {
      kit.within(at(s * (w / 2 + 0.02), h, 0), () => kit.tube([[0, 0, 0], [s * 0.16, 0.02, 0], [s * 0.24, 0.12, 0], [s * 0.17, 0.2, 0], [s * 0.1, 0.13, 0]], 0.035, BRIGHT, { steps: 14 }));
      for (const f of [-1, 1]) kit.block(s * (w / 2 - 0.09), h / 2 - 0.03, f * (d / 2 - 0.08), 0.13, h - 0.06, 0.13, RED, { bevel: 0.03 });
      kit.block(s * (w / 2 - 0.09), h * 0.55, 0, 0.05, h * 0.72, d - 0.3, C.DARK_LACQUER);
    }
    // embroidered cloth on the front
    const cw = w - 0.36, cloth = [...C.hex(0xb0100d), 0, 0.72, 0], silk = [...C.hex(0xf0b548), 0.6, 0.42, 0];
    const wave = (x) => 0.02 * sin(x * 9) + 0.012 * sin(x * 23);
    kit.within(at(0, 0, d / 2 - 0.02), () => {
      for (let i = 0; i < 24; i += 1) { const x = ((i + 0.5) / 24 - 0.5) * cw; kit.block(x, h * 0.5, wave(x), cw / 24 + 0.012, h - 0.2, 0.02, cloth, { bevel: 0.006, skip: 'z-' }); }
      for (let i = 0; i < 48; i += 1) { const x = ((i + 0.5) / 48 - 0.5) * cw; kit.block(x, 0.075, wave(x) + 0.005, 0.02, 0.11, 0.016, silk, { bevel: 0.004 }); }
      kit.block(0, h - 0.24, 0.045, cw, 0.2, 0.02, [...C.hex(0x1b5a78), 0, 0.7, 0], { bevel: 0.006 });
      for (let i = 0; i < 9; i += 1) P.cloud(kit, at(((i + 0.5) / 9 - 0.5) * cw, h - 0.25, 0.05, 0, 0, 0, 0.3), silk, BRIGHT, 0.02);
      for (const y of [h - 0.35, 0.16]) kit.block(0, y, 0.042, cw, 0.025, 0.02, silk, { bevel: 0.005 });
      kit.text('福', 0.5, 0.03, silk, at(0, h * 0.42, 0.036));
      for (const s of [-1, 1]) for (let i = 0; i < 2; i += 1) P.blossom(kit, at(s * (0.62 + i * 0.52), h * 0.42 + (i ? 0.06 : -0.05), 0.038), 0.34 - i * 0.05, silk, C.RUBY);
    });
    // offerings
    for (const s of [-1, 1]) {
      P.candle(kit, s * 1.38, h, 0.08, 0.42, 0.055);
      kit.within(at(s * 0.88, h, 0.02), () => { // oranges
        kit.lathe([[0.14, 0], [0.1, 0.05], [0.24, 0.1], [0.26, 0.12], [0.22, 0.115], [0, 0.1]], BRIGHT, at(), 20);
        const ball = [[0, -0.075], [0.045, -0.06], [0.072, -0.025], [0.075, 0.015], [0.055, 0.052], [0.02, 0.066], [0, 0.06]];
        const put = (x, y, zz) => { kit.lathe(ball, shade(C.ORANGE, 0.85 + 0.3 * chance(x, y, zz)), at(x, y, zz, x * 9), 12); kit.lathe([[0.012, 0], [0, 0.012]], C.LEAF, at(x, y + 0.062, zz), 5); };
        for (let i = 0; i < 6; i += 1) put(0.145 * cos((i / 6) * TAU), 0.18, 0.145 * sin((i / 6) * TAU));
        put(0, 0.185, 0); for (let i = 0; i < 3; i += 1) put(0.083 * cos((i / 3) * TAU + 0.5), 0.295, 0.083 * sin((i / 3) * TAU + 0.5)); put(0, 0.4, 0);
      });
    }
    // incense burner in the middle
    kit.lathe([[0.12, 0.09], [0.2, 0.12], [0.25, 0.19], [0.24, 0.27], [0.2, 0.31], [0.25, 0.35], [0.26, 0.375], [0.22, 0.375], [0.2, 0.34], [0, 0.34]], BRIGHT, at(0, h, 0), 28);
    for (let i = 0; i < 3; i += 1) { const a = (i / 3) * TAU + PI; kit.tube([[0.12 * sin(a), 0.13, 0.12 * cos(a)], [0.17 * sin(a), 0.06, 0.17 * cos(a)], [0.15 * sin(a), 0.0, 0.15 * cos(a)]], 0.032, BRIGHT, { matrix: at(0, h, 0), steps: 6 }); }
    for (const s of [-1, 1]) kit.tube([[s * 0.23, 0.26, 0], [s * 0.34, 0.3, 0], [s * 0.35, 0.42, 0], [s * 0.27, 0.42, 0]], 0.022, BRIGHT, { matrix: at(0, h, 0), steps: 12 });
    for (const x of [-0.05, 0, 0.05]) incense(kit, at(x, h + 0.33, x * x * 8 - 0.02), 0.34);
  });
}

export function incense(kit, matrix, length, r = 0.004) {
  kit.lathe([[r, 0], [r, length * 0.3]], [...C.hex(0xc2185b), 0, 0.7, 0], matrix, 5);
  kit.lathe([[r * 1.3, length * 0.3], [r * 1.3, length]], [...C.hex(0x9a7040), 0, 0.9, 0], matrix, 5);
  kit.lathe([[r * 1.5, length], [r * 1.4, length * 1.03], [0, length * 1.035]], [...C.hex(0xff5a1c), 0, 0.8, 4], matrix, 5);
}

function coinBox(kit) {
  kit.area('altar', 0.26);
  const { z, w, d, h } = COIN_BOX;
  kit.within(at(0, FLOOR, z), () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.lathe([[0.05, 0], [0.085, 0.03], [0.07, 0.08], [0.09, 0.13]], BRIGHT, at(sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08)), 12);
    kit.block(0, 0.17, 0, w + 0.06, 0.08, d + 0.06, GOLD, { bevel: 0.02 });
    kit.block(0, h / 2 + 0.05, 0, w, h - 0.32, d, RED, { bevel: 0.025 });
    kit.block(0, h - 0.09, 0, w + 0.06, 0.07, d + 0.06, GOLD, { bevel: 0.02 });
    P.frame(kit, at(0, h / 2 + 0.05, d / 2), w - 0.1, h - 0.44, 0.03, 0.02, BRIGHT);
    kit.text(COIN_TEXT, 0.195, 0.03, BRIGHT, at(0, h / 2 + 0.13, d / 2), { gap: 1.02 });
    kit.text(COIN_VALUE, 0.12, 0.02, [...C.hex(0xffdf9a), 0, 0.4, 0.4], at(0, h / 2 - 0.12, d / 2), { gap: 1.5 });
    for (const s of [-1, 1]) {
      P.cloud(kit, at(s * 0.31, h / 2 - 0.13, d / 2 - 0.01, 0, 0, 0, 0.22), GOLD, BRIGHT, 0.03);
      for (const f of [-1, 1]) for (const y of [0.24, h - 0.16]) kit.block(s * (w / 2 - 0.035), y, f * (d / 2 - 0.035), 0.11, 0.1, 0.11, BRIGHT, { bevel: 0.015 });
      kit.within(at(s * w / 2, h / 2 + 0.05, 0, s * PI / 2), () => P.cloud(kit, at(0, 0, 0, 0, 0, 0, 0.42), GOLD, BRIGHT, 0.03));
    }
    // sloped mouth with a glowing slot
    kit.block(0, h - 0.02, 0, w - 0.04, 0.09, d - 0.04, C.DARK_LACQUER, { bevel: 0.03 });
    kit.block(0, h + 0.03, 0, 0.46, 0.03, 0.2, BRIGHT, { bevel: 0.012 });
    kit.block(0, h + 0.044, 0, 0.3, 0.006, 0.036, [...C.hex(0xffc060), 0, 0.5, 3.6], { bevel: 0.002 });
  });
}

function doors(kit) {
  kit.area('doors', 0.4);
  const w = DOOR.x - 0.04, h = DOOR.height - 0.12;
  for (const s of [-1, 1]) kit.within(at(s * DOOR.x, FLOOR + 0.08 + h / 2, HALL.front - 0.12, s * (PI / 2 + 0.12)), () => {
    // hinge at the origin, the leaf runs toward the hall
    kit.within(at(s * w / 2, 0, 0), () => {
      kit.block(0, 0, 0, w, h, 0.1, [...C.hex(0x8f1410), 0, 0.34, 0], { bevel: 0.02 });
      for (const f of [-1, 1]) kit.within(at(0, 0, f * 0.05, f > 0 ? 0 : PI), () => {
        P.frame(kit, at(), w, h, 0.07, 0.02, GOLD);
        for (let i = 0; i < 6; i += 1) for (let j = 0; j < 11; j += 1) kit.lathe([[0.062, 0], [0.056, 0.03], [0.034, 0.055], [0, 0.064]], BRIGHT, at(((i + 0.5) / 6 - 0.5) * (w - 0.24), ((j + 0.5) / 11 - 0.5) * (h - 0.3), 0, 0, PI / 2), 10);
        kit.lathe([[0.2, 0], [0.19, 0.05], [0.12, 0.09], [0.05, 0.16], [0, 0.17]], BRIGHT, at(s * f * w * 0.3, -0.35, 0, 0, PI / 2), 20);
        kit.tube(Array.from({ length: 12 }, (_, i) => [0.13 * sin((i / 12) * TAU), -0.12 + 0.13 * cos((i / 12) * TAU), 0]), 0.02, BRIGHT, { closed: true, steps: 24, matrix: at(s * f * w * 0.3, -0.35, 0.13) });
      });
    });
  });
}

function porch(kit) {
  kit.area('porch', 0.42);
  for (const [x, z] of PORCH_COLUMNS) shaft(kit, x, z, FLOOR, 5.7, 0.26, abs(x) < 5 ? GRANITE : RED);
  const xs = PORCH_COLUMNS.map(([x]) => x);
  for (let i = 0; i < 3; i += 1) P.beam(kit, [xs[i], 5.86, 8.05], [xs[i + 1], 5.86, 8.05], 0.46, 0.26);
  for (const x of xs) P.beam(kit, [x, 5.86, 6.2], [x, 5.86, 8.05], 0.4, 0.22, { clouds: false });
  for (const x of [-5.7, -4.85, -4, -2.1, -1.05, 0, 1.05, 2.1, 4, 4.85, 5.7]) { P.bracket(kit, at(x, 6.08, 8.14), { step: 0.2 }); P.bracket(kit, at(x, 6.08, 7.96, PI), { tone: 1, step: 0.13 }); }
  for (let i = 0; i < 26; i += 1) kit.block(-7.8 + (i + 0.5) * 0.6, 6.92, 8.1, 0.09, 0.1, 4.3, RED, { bevel: 0.015, rx: 0.17 }); // rafters
  kit.within(at(0, 5.68, 6.28, 0, 0.16), () => { // plaque over the door
    kit.block(0, 0, 0, 3.5, 1.24, 0.12, [...C.hex(0x0f2a4c), 0, 0.3, 0], { bevel: 0.03 });
    P.frame(kit, at(0, 0, 0.04), 3.74, 1.48, 0.15, 0.1, BRIGHT);
    kit.text(PLAQUE, 0.92, 0.08, BRIGHT, at(0, 0, 0.055), { gap: 1.12 });
    for (const s of [-1, 1]) { P.cloud(kit, at(s * 1.9, 0, 0.02, 0, 0, -s * PI / 2, 0.8), GOLD, BRIGHT, 0.08); P.cloud(kit, at(0, s * 0.78, 0.02, 0, 0, s > 0 ? 0 : PI, 1.1), GOLD, BRIGHT, 0.08); }
  });
  COUPLET.forEach((words, i) => board(kit, at(i ? -2.86 : 2.86, FLOOR + 2.55, 6.2), words, 0.4)); // first line on the viewer's right
  // steps
  const run = (STEPS.to - STEPS.from) / STEPS.count, rise = FLOOR / STEPS.count;
  for (let k = 0; k < STEPS.count; k += 1) for (let i = 0; i < 7; i += 1) {
    const w = (STEPS.x * 2) / 7, top = FLOOR - rise * (k + 1) + rise;
    if (k === 0) continue;
    kit.block(-STEPS.x + (i + 0.5) * w, (top) / 2, STEPS.from + run * (k - 0.5), w - 0.006, top, run + 0.02, shade(GRANITE, 0.85 + 0.25 * chance(i, k, 3)), { bevel: 0.015, skip: 'y-' });
  }
  kit.block(0, 0.27, 8.5, STEPS.x * 2, 0.54, 0.2, GRANITE); // riser under the porch edge
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) kit.block(s * (STEPS.x + 0.2 + (i + 0.5) * 1.1), FLOOR / 2 - 0.03, 8.52, 1.09, FLOOR - 0.06, 0.2, shade(GRANITE, 0.8 + 0.25 * chance(i, s)), { bevel: 0.012 });
    kit.block(s * (STEPS.x + 0.17), 0.36, 9.2, 0.32, 0.16, 1.5, SLATE, { bevel: 0.03, rx: 0.42 });
    kit.block(s * (STEPS.x + 0.17), 0.13, 9.2, 0.3, 0.26, 1.2, GRANITE, { bevel: 0.01 });
    kit.lathe([[0.16, 0], [0.17, 0.1], [0.12, 0.16], [0.19, 0.3], [0.17, 0.44], [0.08, 0.52], [0, 0.54]], SLATE, at(s * (STEPS.x + 0.17), 0, 9.98), 18);
  }
}

function roof(kit) {
  kit.area('roof', 1.1);
  // lower eaves around the hall
  const low = { half: 9.4, topHalf: 7.6, z: 10.25, y: 6.75, topZ: 5.4, topY: 8.35, lift: 0.85 };
  P.roofSlope(kit, low);
  for (const s of [-1, 1]) P.roofSlope(kit, { matrix: at(0, 0, -0.9, s * PI / 2), half: 10.6, topHalf: 7.2, z: 9.4, y: 6.75, topZ: 7.3, topY: 8.35, lift: 0.85 });
  kit.block(0, 8.72, 5.3, 15.0, 0.9, 0.3, RED, { bevel: 0.02 });
  for (let i = 0; i < 15; i += 1) P.bracket(kit, at((i - 7) * 1.0, 8.5, 5.42), { step: 0.22, tone: i % 2 });
  for (const s of [-1, 1]) kit.block(s * 7.4, 8.72, -1, 0.3, 0.9, 12.4, RED, { bevel: 0.02 });
  // main roof
  const main = { half: 8.9, topHalf: 7.7, z: 7.7, y: 9.15, topZ: -1.2, topY: 12.9, lift: 0.95, segments: 12 };
  P.roofSlope(kit, main);
  P.roofSlope(kit, { ...main, matrix: at(0, 0, -2.4, PI), both: false, segments: 7 }); // rear halves, seen from the air
  P.roofSlope(kit, { ...low, matrix: at(0, 0, -1.8, PI), both: false, segments: 5 });
  for (const s of [-1, 1]) { // gables
    kit.within(at(s * 7.5, 9.1, -1.2, s * PI / 2), () => kit.plate([[-6.2, 0], [6.2, 0], [3.4, 1.35], [0, 3.6], [-3.4, 1.35]], 0.12, P.PLASTER, at(), { bevel: 0.02 }));
    kit.within(at(s * 7.64, 10.3, -1.2, s * PI / 2), () => { P.cloud(kit, at(0, 0.5, 0, 0, 0, 0, 2.6), GOLD, BRIGHT, 0.1); P.blossom(kit, at(0, 1.6, 0), 1.0, C.AZURE, BRIGHT); });
  }
  // ridges: the main one swings up into swallow tails
  const crest = (x) => 12.9 + 1.55 * abs(x / 8.2) ** 3.2;
  const rise = Array.from({ length: 21 }, (_, i) => { const x = 7.75 * (1 - i / 10); return [x, crest(x)]; });
  kit.plate([[-7.75, 12.62], [7.75, 12.62], ...rise], 0.26, P.PLASTER, at(0, 0, -1.33)); kit.plate([[-7.75, 12.62], [7.75, 12.62], ...rise], 0.02, P.PLASTER, at(0, 0, -1.32, PI));
  const main1 = Array.from({ length: 15 }, (_, i) => { const x = -8.2 + (i / 14) * 16.4; return [x, crest(x) - 0.05, -1.2]; });
  P.ridge(kit, main1, (t) => [0.3 * (1 - 0.6 * abs(t * 2 - 1) ** 4), 0.62 * (1 - 0.72 * abs(t * 2 - 1) ** 5)], P.PLASTER);
  P.ridge(kit, main1.map(([x, y, z]) => [x * 1.004, y + 0.6 * (1 - 0.72 * abs(x / 8.2) ** 5), z]), (t) => [0.42 * (1 - 0.6 * abs(t * 2 - 1) ** 4), 0.09], BRIGHT);
  for (const s of [-1, 1]) for (const f of [-1, 1]) P.ridge(kit, [[s * 7.7, crest(7.7) + 0.2, -1.2], [s * 8.5, crest(8.2) + 0.45, -1.2 + f * 0.05], [s * 9.2, crest(8.2) + 1.05, -1.2 + f * 0.17]], (t) => [0.15 * (1 - 0.8 * t), 0.22 * (1 - 0.8 * t)], BRIGHT);
  const flowers = [C.VERMILION, C.AZURE, C.JADE, C.ROSE_GOLD, C.IVORY];
  for (let i = 0; i < 27; i += 1) { const x = (i - 13) * 0.58; P.blossom(kit, at(x, crest(x) + 0.26 * (1 - 0.6 * abs(x / 8.2) ** 5), -1.03), 0.46, flowers[i % 5]); }
  for (const s of [-1, 1]) {
    const hip = (r, z0, w) => { const pts = []; for (let i = 0; i <= 6; i += 1) { const v = 1 - i / 6, half = r.half + (r.topHalf - r.half) * v, y = r.y + (r.topY - r.y) * (0.42 * v + 0.58 * v * v) + r.lift * (1 - v) ** 2; pts.push([s * half, y + 0.04, z0(v) + r.lift * 0.55 * (1 - v) ** 2]); } pts.push([s * (r.half + 0.42), pts.at(-1)[1] + 0.42, pts.at(-1)[2] + 0.42]); P.ridge(kit, pts, (t) => [w * (1 - 0.6 * max(0, t - 0.75) * 4), w * 1.15 * (1 - 0.75 * max(0, t - 0.75) * 4)], BRIGHT); };
    hip(low, (v) => low.z + (low.topZ - low.z) * v, 0.24);
    hip(main, (v) => main.z + (main.topZ - main.z) * v, 0.28);
  }
}
