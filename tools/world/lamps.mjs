// Every light that shines into the baked temple. power: light on a surface one metre away, divided by pi.
import { CAISSON, CENSER, COIN_BOX, FLOOR, HALL, LAMP_POSTS, LAMP_WALL, LANTERNS, TABLE } from '../../public/js/world/layout.js';

const tint = (rgb, power) => rgb.map((v) => v * power);
const LANTERN = [1, 0.44, 0.17], FLAME = [1, 0.58, 0.24], VOTIVE = [1, 0.62, 0.27], GOLDEN = [1, 0.72, 0.38];

const lanterns = LANTERNS.map(([x, y, z, size]) => ({ at: [x, y - size * 0.2, z], rgb: tint(LANTERN, size > 0.3 ? 7 : 2.7), radius: size }));
const candles = [
  ...[-1.38, 1.38].map((x) => ({ at: [x, FLOOR + TABLE.h + 0.66, TABLE.z + 0.08], rgb: tint(FLAME, 0.42), radius: 0.03 })),
  ...[-2.95, 2.95].map((x) => ({ at: [x, FLOOR + 2.36, -5.0], rgb: tint(FLAME, 1.1), radius: 0.05 })),
];
const wall = [-1, 1].flatMap((s) => Array.from({ length: 18 }, (_, i) => {
  const c = i % 6, r = Math.floor(i / 6), { x, y, z } = LAMP_WALL;
  return { at: [s * (x - 0.12), y[0] + ((r + 0.5) / 3) * (y[1] - y[0]), z[0] + ((c + 0.5) / 6) * (z[1] - z[0])], facing: [-s, 0, 0], rgb: tint(VOTIVE, 1.7), radius: 0.7 };
}));
const others = [
  { at: [0, HALL.ceiling + 2.4, CAISSON.z], facing: [0, -1, 0], rgb: tint(GOLDEN, 30), radius: 0.4 }, // heart of the dome
  ...[-1, 1].map((s) => ({ at: [s * 1.7, 5.4, -7.3], rgb: tint(GOLDEN, 1.7), radius: 0.4 })), // glow of the aureole
  { at: [0, 2.6, -4.9], rgb: tint(GOLDEN, 0.8), radius: 0.5 },
  { at: [0, FLOOR + COIN_BOX.h + 0.12, COIN_BOX.z], rgb: tint(FLAME, 0.09), radius: 0.08 },
  { at: [0, 1.8, CENSER.z], rgb: tint([1, 0.36, 0.1], 0.3), radius: 0.5 },
  ...LAMP_POSTS.map(([x, z]) => ({ at: [x, 1.72, z], rgb: tint(FLAME, 1.5), radius: 0.3, skip: 0.42 })),
  ...[-1, 1].flatMap((s) => [ // flood lights hidden in the yard
    { at: [s * 9.6, 0.4, 14.2], aim: [s * -0.35, 0.85, -0.5], rgb: tint(GOLDEN, 46), radius: 0.2 },
    { at: [s * 4.9, 0.3, 30.4], aim: [s * -0.1, 0.75, 0.6], rgb: tint(GOLDEN, 8), radius: 0.2 },
  ]),
  { at: [0, 5.0, 8.4], aim: [0, -0.1, -1], rgb: tint(GOLDEN, 3.2), radius: 0.3 }, // name plaque
];
export const LAMPS = [...lanterns, ...candles, ...wall, ...others];
export const MOON = { to: [-0.42, 0.74, 0.52], rgb: [0.075, 0.125, 0.24] };
export const skyLight = (y) => { const k = 0.35 + 0.65 * Math.max(0, y); return [0.016 * k, 0.028 * k, 0.062 * k]; };
