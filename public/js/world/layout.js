// Measures shared by the baked temple (tools/world) and the live scene. Metres; the hall looks toward +Z.
export const FLOOR = 0.6; // hall floor above the courtyard
export const HALL = { x: 7, back: -8.4, front: 6, porch: 8.6, ceiling: 7.2 };
export const STEPS = { from: 8.6, to: 9.8, count: 4, x: 4.4 };
export const COURT = { x: 12, from: 9.8, to: 34 };
export const DOOR = { x: 2.3, height: 4.1 };
export const CAISSON = { z: -0.4, r: 3.1, tiers: 5 };
export const COLUMNS = [[-4.2, -3.3], [4.2, -3.3], [-4.2, 1.7], [4.2, 1.7]]; // the first two carry the golden dragons
export const PORCH_COLUMNS = [-6.6, -3.1, 3.1, 6.6].map((x) => [x, 8.05]);
export const DEITY = { y: FLOOR + 1.35, z: -6.2, scale: 1.5 };
export const TABLE = { z: -3.75, w: 3.5, d: 0.95, h: 1.12 };
export const COIN_BOX = { z: -1.55, w: 0.92, d: 0.62, h: 1.08 };
export const CENSER = { z: 17.6, r: 1.15 };
export const LIONS = [[-3.5, 11.3], [3.5, 11.3]];
export const LAMP_POSTS = [[-5.6, 14.6], [5.6, 14.6], [-5.6, 21.4], [5.6, 21.4], [-5.6, 28.2], [5.6, 28.2]];
export const GATE = { z: 33.2 };
export const START = { x: 0, z: 29.6 };
export const OFFER = { x: 0, z: 0.05 }; // where a visitor stands to drop the coin

/** Hanging lanterns: [x, y (centre), z, size, letter]. */
const strings = [13.2, 16.4, 19.6, 22.8, 26.0, 29.2].flatMap((z, row) => Array.from({ length: 9 }, (_, i) => {
  const t = (i + 0.5) / 9, sag = 4 * t * (1 - t);
  return [-10.6 + 21.2 * t, 5.75 - 1.15 * sag - 0.42, z, 0.27, (i + row) % 4];
}));
export const LANTERNS = [
  [-1.75, 4.55, 7.35, 0.42, 0], [1.75, 4.55, 7.35, 0.42, 1], [-4.85, 4.3, 7.5, 0.36, 2], [4.85, 4.3, 7.5, 0.36, 3],
  ...[-4.9, -1.2, 3.9].flatMap((z) => [-5.6, 5.6].map((x, i) => [x, 5.15, z, 0.36, i])),
  ...[-2.45, 2.45].map((x, i) => [x, 5.55, 4.6, 0.36, i + 2]),
  ...strings,
];
export const STRINGS = [13.2, 16.4, 19.6, 22.8, 26.0, 29.2];

/** Ground height under a visitor. */
export function groundAt(x, z) {
  if (z <= STEPS.from) return FLOOR;
  if (z >= STEPS.to || Math.abs(x) > STEPS.x) return z < STEPS.to && z <= STEPS.from + 0.02 ? FLOOR : 0;
  return FLOOR * (1 - (z - STEPS.from) / (STEPS.to - STEPS.from));
}

/** Side walls full of little votive lamps (光明燈); every niche is one instance in the live scene. */
export const LAMP_WALL = { x: 6.86, z: [-7.5, 5.1], y: [1.78, 5.14], columns: 60, rows: 14 };
export const TREES = [[-9.3, 16.2, 1.0], [9.5, 18.6, 1.12], [-9.6, 25.4, 1.1], [9.2, 28.0, 0.95]]; // plum blossom [x, z, scale]
