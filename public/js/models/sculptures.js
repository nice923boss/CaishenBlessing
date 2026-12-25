import { blend, bound, box, curl, drum, ellipsoid, limb, mirror, move, ripple, rotX, rotY, rotZ, sphere, spiral, strand, torus } from '../core/sdf.js';
import * as P from '../core/palette.js';

const { PI, abs, atan2, cos, exp, hypot, max, min, sin } = Math;
const HEAD = [0, 2.36, 0.1]; // centre of the head inside the seated figure
const onHead = (f) => move(f, ...HEAD);

/** Vertical scaling makes round primitives oval; distances shrink with it, which stays safe. */
const squash = (f, sx, sy, sz) => { const k = min(sx, sy, sz); return (x, y, z) => f(x / sx, y / sy, z / sz) * k; };

// ---------- the God of Wealth, seated, facing +Z, feet at y = 0 ----------

function deityFace() {
  const skull = blend([
    ellipsoid(0, 0.01, 0, 0.235, 0.285, 0.245),
    [mirror(ellipsoid(0.112, -0.075, 0.125, 0.118, 0.105, 0.115)), 0.09],
    [ellipsoid(0, -0.185, 0.105, 0.15, 0.1, 0.125), 0.09],
    [ellipsoid(0, -0.255, 0.05, 0.15, 0.07, 0.13), 0.06],
    [mirror(ellipsoid(0.09, 0.03, 0.2, 0.055, 0.03, 0.03)), -0.03],
    [limb([0, 0.05, 0.232], [0, -0.045, 0.29], 0.019, 0.031), 0.04],
    [mirror(sphere(0.031, -0.055, 0.262, 0.021)), 0.02],
    [mirror(curl([[0.026, 0.082, 0.24, 0.01], [0.085, 0.112, 0.232, 0.016], [0.16, 0.088, 0.175, 0.007]])), 0.022],
    [mirror(ellipsoid(0.09, 0.03, 0.2, 0.05, 0.034, 0.042)), 0.012],
    [mirror(curl([[0.042, 0.02, 0.238, 0.006], [0.088, 0.053, 0.246, 0.011], [0.146, 0.018, 0.196, 0.006]])), 0.01],
    [mirror(curl([[0.05, 0.008, 0.236, 0.005], [0.092, -0.004, 0.24, 0.009], [0.138, 0.008, 0.203, 0.005]])), 0.012],
    [mirror(ellipsoid(0.09, 0.0245, 0.258, 0.0385, 0.0165, 0.036)), -0.005],
    [mirror(blend([
      ellipsoid(0.246, -0.005, -0.01, 0.026, 0.085, 0.052), [ellipsoid(0.252, -0.115, 0.0, 0.026, 0.055, 0.03), 0.04],
      [ellipsoid(0.27, 0.0, 0.006, 0.015, 0.052, 0.028), -0.02],
    ])), 0.02],
    [curl([[-0.082, -0.092, 0.246, 0.003], [-0.045, -0.118, 0.272, 0.006], [0, -0.126, 0.284, 0.006], [0.045, -0.118, 0.272, 0.006], [0.082, -0.092, 0.246, 0.003]]), -0.012],
  ]);
  const lips = blend([
    curl([[-0.06, -0.1, 0.257, 0.004], [-0.025, -0.108, 0.278, 0.01], [0, -0.112, 0.282, 0.009], [0.025, -0.108, 0.278, 0.01], [0.06, -0.1, 0.257, 0.004]]),
    [curl([[-0.05, -0.116, 0.258, 0.004], [0, -0.139, 0.276, 0.014], [0.05, -0.116, 0.258, 0.004]]), 0.004],
  ]);
  const neck = limb([0, -0.36, -0.03], [0, -0.2, -0.02], 0.15, 0.14);
  const flesh = (x, y, z) => {
    const cheek = exp(-(((abs(x) - 0.135) / 0.05) ** 2 + ((y - HEAD[1] + 0.06) / 0.045) ** 2)) * (z > HEAD[2] ? 1 : 0);
    return [P.SKIN[0], P.SKIN[1] * (1 - 0.4 * cheek), P.SKIN[2] * (1 - 0.45 * cheek), 0, 0.4, 0];
  };
  return {
    parts: [[onHead(skull), flesh], [onHead(lips), P.LIP, 0.003], [onHead(neck), flesh, 0.04]],
    lo: [-0.33, 1.86, -0.2], hi: [0.33, 2.72, 0.44], step: 0.0052,
  };
}

/** Glass eyes with black pupils and lacquered lash lines, fine enough to need their own grid. */
function deityEyes() {
  const ball = mirror(ellipsoid(0.09, 0.024, 0.205, 0.05, 0.036, 0.0355));
  const lash = mirror(curl([[0.05, 0.022, 0.238, 0.0012], [0.07, 0.036, 0.2455, 0.0032], [0.092, 0.0415, 0.2475, 0.0036], [0.114, 0.036, 0.2415, 0.0036], [0.137, 0.018, 0.2215, 0.0014]]));
  const glass = (x, y) => {
    const d = hypot(abs(x) - 0.0885, y - HEAD[1] - 0.0225);
    if (d < 0.0068) return [0.004, 0.003, 0.003, 0, 0.06, 0];
    if (d < 0.0135) return [0.05, 0.016, 0.006, 0, 0.06, 0];
    if (d < 0.0148) return [0.01, 0.006, 0.005, 0, 0.06, 0];
    return [0.78, 0.72, 0.62, 0, 0.12, 0];
  };
  return { parts: [[onHead(ball), glass], [onHead(lash), P.HAIR]], lo: [-0.15, HEAD[1] - 0.02, 0.29], hi: [0.15, HEAD[1] + 0.05, 0.36], step: 0.0017 };
}

function fist(cx, cy, cz, side) {
  // knuckles wrap an upright grip; thumb on the inner side
  const finger = (i) => curl([
    [cx + side * 0.075, cy + 0.058 - i * 0.04, cz - 0.02, 0.026], [cx + side * 0.055, cy + 0.06 - i * 0.04, cz + 0.065, 0.026],
    [cx - side * 0.02, cy + 0.058 - i * 0.04, cz + 0.085, 0.024], [cx - side * 0.06, cy + 0.054 - i * 0.04, cz + 0.03, 0.02],
  ], 4);
  return blend([
    ellipsoid(cx + side * 0.02, cy, cz, 0.072, 0.09, 0.06), [finger(0), 0.012], [finger(1), 0.01], [finger(2), 0.01], [finger(3), 0.01],
    [curl([[cx - side * 0.03, cy + 0.02, cz - 0.04, 0.026], [cx - side * 0.07, cy + 0.075, cz + 0.02, 0.024], [cx - side * 0.03, cy + 0.098, cz + 0.07, 0.019]], 4), 0.02],
  ]);
}

function deityHands() {
  const right = bound(fist(-0.47, 1.52, 0.6, -1), -0.47, 1.52, 0.6, 0.18);
  const palm = [0.4, 1.33, 0.68];
  const left = bound(blend([
    ellipsoid(palm[0], palm[1], palm[2], 0.11, 0.035, 0.085),
    ...[-0.075, -0.028, 0.02, 0.066].map((dx, i) => [curl([
      [palm[0] + dx, palm[1], palm[2] + 0.05, 0.025], [palm[0] + dx * 1.15, palm[1] + 0.012, palm[2] + 0.13, 0.024], [palm[0] + dx * 1.2, palm[1] + 0.065 + 0.006 * i, palm[2] + 0.165, 0.018],
    ], 4), 0.02]),
    [curl([[palm[0] - 0.09, palm[1], palm[2] - 0.02, 0.028], [palm[0] - 0.16, palm[1] + 0.03, palm[2] + 0.04, 0.024], [palm[0] - 0.17, palm[1] + 0.085, palm[2] + 0.06, 0.018]], 4), 0.03],
    [limb([palm[0] + 0.05, palm[1] - 0.02, palm[2] - 0.12], palm, 0.06, 0.05), 0.04],
  ]), ...palm, 0.24);
  return { parts: [[blend([right, left]), P.SKIN]], lo: [-0.68, 1.2, 0.42], hi: [0.66, 1.72, 0.94], step: 0.0075 };
}

function deityHair() {
  const groove = (f, n, depth) => ripple(f, (x, y) => depth * sin(x * n + sin(y * 9) * 0.8));
  const strands = [-3, -2, -1, 0, 1, 2, 3].map((i) => {
    const x = i * 0.021, sway = 0.02 * sin(i * 2.1);
    return [curl([
      [x, -0.168, 0.226 - abs(i) * 0.006, 0.02], [x * 1.5, -0.27, 0.268 - abs(i) * 0.006, 0.031], [x * 1.9 + sway, -0.45, 0.3, 0.03],
      [x * 1.7 - sway, -0.64, 0.335, 0.02], [x * 1.2, -0.8 + abs(i) * 0.035, 0.37, 0.003],
    ]), 0.018];
  });
  const beard = blend([
    ...strands,
    [mirror(curl([[0.014, -0.082, 0.292, 0.011], [0.06, -0.09, 0.284, 0.017], [0.11, -0.145, 0.262, 0.017], [0.142, -0.26, 0.262, 0.014], [0.15, -0.4, 0.292, 0.009], [0.135, -0.52, 0.315, 0.002]])), 0.004],
    [mirror(curl([[0.225, 0.03, 0.08, 0.016], [0.222, -0.1, 0.112, 0.026], [0.2, -0.24, 0.162, 0.028], [0.175, -0.4, 0.232, 0.021], [0.165, -0.58, 0.285, 0.003]])), 0.02],
    [curl([[-0.02, -0.158, 0.272, 0.006], [0, -0.162, 0.28, 0.013], [0.02, -0.158, 0.272, 0.006]], 3), 0.012],
  ]);
  const brows = mirror(curl([[0.022, 0.088, 0.252, 0.007], [0.07, 0.118, 0.252, 0.013], [0.13, 0.116, 0.216, 0.012], [0.186, 0.066, 0.158, 0.003]]));
  return {
    parts: [[onHead(blend([groove(beard, 260, 0.0035), brows])), P.HAIR]],
    lo: [-0.3, 1.5, 0.08], hi: [0.3, 2.52, 0.54], step: 0.0062,
  };
}

function deityHat() {
  const cap = squash(drum(0, 0, 0, 0.268, 0.262, 0.1, 0.03), 1, 1, 1.02);
  const crown = squash(drum(0, 0, 0, 0.215, 0.18, 0.15, 0.07), 1.05, 1, 0.8);
  const wing = blend([squash(ellipsoid(0, 0, 0, 0.2, 0.066, 0.2), 1, 1, 0.07), [squash(ellipsoid(0.17, 0.03, 0, 0.075, 0.075, 0.075), 1, 1, 0.18), 0.03]]);
  const wings = mirror(move(rotZ(wing, 0.1), 0.62, 0.315, -0.1));
  return {
    parts: [[onHead(blend([move(cap, 0, 0.262, -0.012), [move(crown, 0, 0.44, -0.06), 0.03], wings])), P.BLACK]],
    lo: [-0.96, 2.46, -0.36], hi: [0.96, 3.02, 0.42], step: 0.0085,
  };
}

/** Closed ellipse in the XY plane, tilted like the hat wing. */
const wingRim = strand(Array.from({ length: 41 }, (_, i) => {
  const a = (i / 40) * 2 * PI, c = cos(0.1), s = sin(0.1), x = 0.205 * cos(a), y = 0.07 * sin(a);
  return [0.62 + c * x - s * y, 0.315 + s * x + c * y, -0.1, 0.0085];
}));

function deityHatGold() {
  const ring = (y, rx, rz, r, cz) => strand(Array.from({ length: 49 }, (_, i) => {
    const a = (i / 48) * 2 * PI;
    return [rx * cos(a), y, cz + rz * sin(a), r];
  }));
  const ridge = (x) => curl([[x, 0.36, 0.13 - abs(x) * 0.25, 0.008], [x * 0.98, 0.52, 0.09 - abs(x) * 0.3, 0.01], [x * 0.9, 0.592, -0.02, 0.01], [x * 0.9, 0.58, -0.13, 0.008], [x, 0.44, -0.225 + abs(x) * 0.3, 0.008]]);
  const crest = blend([
    ellipsoid(0, 0.285, 0.262, 0.05, 0.062, 0.028),
    [mirror(spiral(0.075, 0.262, 0.258, 0.008, 0.036, 1.4, 0.011, { start: PI, dir: -1 })), 0.01],
    [mirror(spiral(0.05, 0.338, 0.25, 0.006, 0.028, 1.3, 0.01, { start: 0, dir: 1 })), 0.01],
    [curl([[0, 0.33, 0.258, 0.022], [0, 0.4, 0.232, 0.02], [0, 0.462, 0.19, 0.004]]), 0.02],
    [mirror(curl([[0.1, 0.24, 0.25, 0.012], [0.16, 0.27, 0.222, 0.012], [0.2, 0.33, 0.182, 0.004]])), 0.01],
  ]);
  const tassel = mirror(strand([[0.8, 0.31, -0.1, 0.006], [0.805, 0.2, -0.095, 0.005], [0.8, 0.1, -0.09, 0.005]]));
  const beads = mirror(blend([sphere(0.803, 0.235, -0.097, 0.02), sphere(0.804, 0.165, -0.094, 0.02), ellipsoid(0.8, 0.065, -0.09, 0.022, 0.06, 0.022)]));
  const gold = blend([
    ring(0.168, 0.27, 0.275, 0.017, -0.012), ring(0.352, 0.262, 0.268, 0.013, -0.012), ring(0.385, 0.225, 0.185, 0.01, -0.06),
    [bound(crest, 0, 0.34, 0.24, 0.27), 0.006], ...[-0.13, -0.066, 0, 0.066, 0.13].map((x) => [ridge(x), 0.004]),
    mirror(wingRim), mirror(limb([0.24, 0.262, -0.1], [0.43, 0.296, -0.1], 0.014, 0.012)),
    mirror(spiral(0.62, 0.315, -0.1, 0.006, 0.04, 1.6, 0.0075)), mirror(spiral(0.735, 0.33, -0.1, 0.004, 0.026, 1.3, 0.0065, { dir: -1 })),
    tassel, beads,
  ]);
  const gems = blend([sphere(0, 0.29, 0.29, 0.026), mirror(sphere(0.12, 0.42, 0.13, 0.034)), sphere(0, 0.47, 0.19, 0.04), mirror(sphere(0.062, 0.448, 0.172, 0.03))]);
  return { parts: [[onHead(gold), P.GOLD], [onHead(gems), P.RUBY]], lo: [-0.93, 2.32, -0.34], hi: [0.93, 3.02, 0.46], step: 0.0068 };
}

// ---------- robe ----------
const legs = mirror(blend([
  limb([0.18, 1.0, 0.02], [0.47, 1.0, 0.62], 0.27, 0.235),
  [limb([0.47, 0.96, 0.62], [0.45, 0.24, 0.66], 0.24, 0.27), 0.1],
]));
const apron = blend([box(0, 0.62, 0.55, 0.4, 0.46, 0.17, 0.12), [box(0, 0.2, 0.45, 0.62, 0.18, 0.36, 0.14), 0.16]]);
const torso = blend([
  ellipsoid(0, 1.46, 0.0, 0.5, 0.62, 0.36), [ellipsoid(0, 1.3, 0.17, 0.46, 0.4, 0.34), 0.16],
  [limb([-0.4, 1.86, -0.02], [0.4, 1.86, -0.02], 0.2), 0.16],
]);
const armRight = blend([
  limb([-0.47, 1.84, 0], [-0.8, 1.42, 0.16], 0.21, 0.2), [limb([-0.8, 1.42, 0.16], [-0.54, 1.5, 0.47], 0.2, 0.15), 0.1],
  [ellipsoid(-0.68, 1.14, 0.4, 0.115, 0.46, 0.2), 0.14],
]);
const armLeft = blend([
  limb([0.47, 1.84, 0], [0.8, 1.38, 0.18], 0.21, 0.2), [limb([0.8, 1.38, 0.18], [0.5, 1.33, 0.55], 0.2, 0.15), 0.1],
  [ellipsoid(0.72, 1.06, 0.42, 0.115, 0.44, 0.2), 0.14],
]);

function deityRobe() {
  const folds = (x, y, z) => {
    const low = max(0, min(1, (1.05 - y) / 0.6));
    const skirt = low * 0.017 * sin(x * 24 + 2.2 * sin(y * 3.1) + z * 5);
    const sleeve = max(0, min(1, (abs(x) - 0.5) / 0.12)) * (y > 0.98 ? 1 : 0.4) * 0.016 * sin(y * 25 + x * 8 + z * 17);
    const chest = max(0, min(1, (y - 1.55) / 0.2)) * 0.007 * sin(abs(x) * 34 - y * 22);
    const drape = exp(-(((y - 1.02) / 0.14) ** 2)) * 0.013 * sin(abs(x) * 19 + y * 26);
    return skirt + sleeve + chest + drape;
  };
  const body = blend([torso, [legs, 0.14], [apron, 0.12], [armRight, 0.05], [armLeft, 0.05]]);
  const cuffs = blend([ellipsoid(-0.485, 1.52, 0.55, 0.09, 0.105, 0.06), [ellipsoid(0.46, 1.335, 0.59, 0.09, 0.09, 0.06), 0]]);
  const collar = move(torus(0, 0, 0, 0.165, 0.045), 0, 2.03, 0.06);
  const cloth = (x, y, z, nx, ny, nz) => {
    if (y < 0.2) return P.MALACHITE;
    if (y < 0.235) return P.GOLD;
    return P.VERMILION;
  };
  const boots = mirror(blend([ellipsoid(0.44, 0.075, 0.9, 0.14, 0.105, 0.2), [box(0.44, 0.025, 0.86, 0.13, 0.035, 0.2, 0.03), 0.03]]));
  return {
    parts: [[ripple(body, folds), cloth], [cuffs, P.IVORY, 0.02], [collar, P.IVORY, 0.02], [boots, P.BLACK]],
    lo: [-1.1, -0.16, -0.5], hi: [1.1, 2.2, 1.14], step: 0.0135,
  };
}

/** Gold work lying on the robe: belt, rank badge, shoulder clouds, waves along the hem. */
function deityGold() {
  const cloth = blend([torso, [legs, 0.14], [apron, 0.12], [armRight, 0.05], [armLeft, 0.05]]);
  // pushes a flat drawing (x, y) onto the cloth by keeping only a skin near its surface
  const inlay = (drawing, height) => (x, y, z) => (z < 0.02 ? 0.5 : max(drawing(x, y, 0), abs(cloth(x, y, z)) - height));
  const badge = blend([
    torusXY(0, 1.62, 0.205, 0.012), spiral(0.0, 1.62, 0, 0.02, 0.15, 1.9, 0.021, { start: -1 }),
    ...[0.4, 1.7, 3.0, 4.3, 5.6].map((a) => spiral(0.165 * cos(a), 1.62 + 0.165 * sin(a), 0, 0.003, 0.022, 1.2, 0.007)),
  ]);
  const knee = mirror(blend([torusXY(0.47, 0.8, 0.13, 0.009), spiral(0.47, 0.8, 0, 0.012, 0.095, 1.7, 0.014), ...[0, 1.26, 2.51, 3.77, 5.03].map((a) => spiral(0.47 + 0.165 * cos(a), 0.8 + 0.165 * sin(a), 0, 0.004, 0.026, 1.2, 0.008))]));
  const waves = blend(Array.from({ length: 9 }, (_, i) => {
    const x = (i - 4) * 0.155;
    return blend([spiral(x, 0.31, 0, 0.006, 0.05, 1.5, 0.011, { start: PI / 2, dir: i % 2 ? 1 : -1 }), limb([x - 0.07, 0.265, 0], [x + 0.07, 0.265, 0], 0.01)]);
  }));
  const ribbon = blend([limb([-0.075, 1.02, 0], [-0.085, 0.34, 0], 0.009), limb([0.075, 1.02, 0], [0.085, 0.34, 0], 0.009), limb([-0.085, 0.34, 0], [0.085, 0.34, 0], 0.009),
    ...[0.92, 0.76, 0.6, 0.44].map((y) => blend([spiral(-0.024, y, 0, 0.004, 0.026, 1.3, 0.008), spiral(0.024, y - 0.02, 0, 0.004, 0.026, 1.3, 0.008, { start: PI })]))]);
  const belt = strand(Array.from({ length: 65 }, (_, i) => { const a = (i / 64) * 2 * PI; return [0.5 * cos(a), 1.2 - 0.03 * sin(a), 0.1 + (sin(a) > 0 ? 0.415 : 0.36) * sin(a), 0.036]; }));
  const plaques = blend([0.5, 0.95, 1.57, 2.19, 2.64].map((a) => ellipsoid(0.52 * cos(a), 1.2 - 0.03 * sin(a), 0.1 + 0.44 * sin(a), 0.062, 0.056, 0.035)));
  const shoulders = mirror(blend([
    curl([[0.18, 2.04, 0.18, 0.022], [0.4, 2.0, 0.17, 0.026], [0.62, 1.86, 0.1, 0.02], [0.72, 1.7, 0.09, 0.006]]),
    curl([[0.18, 2.05, -0.1, 0.022], [0.42, 2.06, -0.06, 0.024], [0.66, 1.9, -0.05, 0.006]]),
  ]));
  const lapel = mirror(curl([[0.155, 2.02, 0.17, 0.018], [0.11, 1.93, 0.27, 0.018], [0.04, 1.85, 0.33, 0.018], [0, 1.82, 0.345, 0.016]]));
  return {
    parts: [
      [blend([inlay(blend([bound(badge, 0, 1.62, 0, 0.24), bound(knee, 0.47, 0.8, 0, 0.26), bound(move(knee, 0, 0, 0), -0.47, 0.8, 0, 0.26), waves, ribbon]), 0.017), belt, shoulders, lapel]), P.GOLD],
      [plaques, P.JADE],
    ],
    lo: [-0.8, 0.22, -0.32], hi: [0.8, 2.12, 1.02], step: 0.0085,
  };
}
const torusXY = (cx, cy, R, r) => (x, y, z) => hypot(hypot(x - cx, y - cy) - R, z) - r;

function ingotShape(s) {
  // shoe-shaped gold ingot: boat with two raised ears and a domed middle
  const hull = (x, y, z) => {
    const lift = 0.62 * x * x;
    return (hypot(x / 1.0, (y - lift) / 0.42, z / (0.52 + 0.1 * abs(x))) - 1) * 0.36;
  };
  return (x, y, z) => {
    const px = x / s, py = y / s, pz = z / s;
    const body = max(hull(px, py, pz), py - 0.3 - 0.52 * px * px);
    const dome = ellipsoid(0, 0.24, 0, 0.42, 0.33, 0.33)(px, py, pz);
    const h = max(0.06 - abs(body - dome), 0) / 0.06;
    return (min(body, dome) - h * h * 0.015) * s;
  };
}

function deityTreasures() {
  const ingot = move(ingotShape(0.17), 0.4, 1.44, 0.75);
  // ruyi sceptre held in the right hand, head beside the face
  const stem = curl([[-0.43, 1.2, 0.6, 0.022], [-0.46, 1.46, 0.61, 0.021], [-0.52, 1.72, 0.6, 0.021], [-0.62, 1.95, 0.55, 0.024], [-0.72, 2.1, 0.52, 0.03]]);
  const cap = move(rotZ(blend([
    ellipsoid(0, 0, 0.03, 0.125, 0.095, 0.03), [spiral(-0.09, -0.045, 0.03, 0.01, 0.062, 1.5, 0.021, { start: 0.6 }), 0.02],
    [spiral(0.09, -0.045, 0.03, 0.01, 0.062, 1.5, 0.021, { start: PI - 0.6, dir: -1 }), 0.02], [spiral(0, 0.075, 0.03, 0.01, 0.055, 1.4, 0.02, { start: -PI / 2 }), 0.02],
  ]), 0.55), -0.76, 2.16, 0.53);
  const foot = move(blend([mirror(spiral(0.03, 0, 0, 0.006, 0.03, 1.2, 0.013)), ellipsoid(0, 0.02, 0, 0.04, 0.03, 0.02)]), -0.42, 1.18, 0.6);
  return {
    parts: [[blend([ingot, stem, [cap, 0.02], [foot, 0.015]]), P.GOLD], [ellipsoid(-0.76, 2.16, 0.575, 0.035, 0.03, 0.02), P.RUBY], [strand([[-0.42, 1.15, 0.6, 0.006], [-0.42, 1.05, 0.62, 0.02], [-0.42, 0.86, 0.64, 0.032]]), P.VERMILION]],
    lo: [-0.98, 0.78, 0.44], hi: [0.62, 2.36, 0.94], step: 0.0072,
  };
}

function throne() {
  const post = (x) => blend([box(x, 1.05, -0.5, 0.06, 1.05, 0.07, 0.03), sphere(x, 2.2, -0.5, 0.1), ellipsoid(x, 2.36, -0.5, 0.05, 0.1, 0.05)]);
  const frame = blend([
    post(-0.92), post(0.92), box(0, 0.78, 0.0, 1.0, 0.09, 0.55, 0.04), box(0, 0.12, 0.05, 1.06, 0.12, 0.62, 0.05), box(0, 2.02, -0.5, 0.92, 0.07, 0.06, 0.03), box(0, 1.0, -0.5, 0.92, 0.05, 0.06, 0.03),
    [ellipsoid(0, 2.36, -0.54, 0.34, 0.36, 0.035), 0.04], [mirror(ellipsoid(0.42, 2.2, -0.54, 0.26, 0.24, 0.035)), 0.05], [mirror(ellipsoid(0.7, 2.12, -0.54, 0.2, 0.16, 0.035)), 0.05],
  ]);
  const gold = blend([
    [spiral(0, 2.42, -0.5, 0.03, 0.2, 1.9, 0.05, { start: -PI / 2 }), 0], [ellipsoid(0, 2.42, -0.5, 0.09, 0.09, 0.06), 0.03],
    [mirror(spiral(0.4, 2.27, -0.5, 0.02, 0.15, 1.7, 0.042, { start: PI })), 0.03], [mirror(spiral(0.7, 2.17, -0.5, 0.015, 0.1, 1.5, 0.034, { start: PI })), 0.03],
    [mirror(curl([[0.92, 1.42, -0.46, 0.06], [0.98, 1.36, -0.1, 0.062], [1.0, 1.26, 0.3, 0.07], [0.98, 1.34, 0.52, 0.085], [0.96, 1.5, 0.56, 0.07], [0.96, 1.53, 0.44, 0.04]])), 0.02],
    [mirror(limb([0.96, 0.86, 0.42], [0.97, 1.26, 0.42], 0.045, 0.04)), 0.03], [mirror(spiral(0.98, 1.08, 0.1, 0.02, 0.1, 1.5, 0.03)), 0],
    ...[-0.75, -0.25, 0.25, 0.75].map((x, i) => [spiral(x, 0.5, 0.52, 0.02, 0.14, 1.7, 0.032, { dir: i % 2 ? 1 : -1 }), 0]),
    limb([-0.98, 0.72, 0.55], [0.98, 0.72, 0.55], 0.022), limb([-1.02, 0.26, 0.62], [1.02, 0.26, 0.62], 0.024),
  ]);
  const panel = blend([box(0, 1.5, -0.54, 0.86, 0.48, 0.025, 0.01), box(0, 0.48, 0.42, 0.98, 0.26, 0.09, 0.03)]);
  return { parts: [[frame, P.LACQUER], [gold, P.GOLD], [panel, P.VERMILION]], lo: [-1.16, -0.08, -0.68], hi: [1.16, 2.72, 0.76], step: 0.0155 };
}

// ---------- dragon parts; the spine runs along +Z towards the snout ----------

function dragonHead() {
  const upper = blend([
    ellipsoid(0, 0.1, -0.1, 0.46, 0.44, 0.6), [limb([0, 0.1, 0.25], [0, 0.06, 1.12], 0.36, 0.25), 0.2], [ellipsoid(0, 0.2, 1.2, 0.27, 0.19, 0.2), 0.12],
    [mirror(sphere(0.15, 0.31, 1.24, 0.1)), 0.08], [mirror(ellipsoid(0.16, 0.36, 1.35, 0.05, 0.045, 0.07)), -0.04],
    [mirror(ellipsoid(0.27, 0.38, 0.34, 0.14, 0.12, 0.24)), 0.1], [mirror(ellipsoid(0.36, 0.02, 0.32, 0.14, 0.18, 0.32)), 0.12],
    [mirror(sphere(0.3, 0.27, 0.53, 0.11)), -0.05], [box(0, -0.3, 0.98, 0.5, 0.2, 0.75, 0.05), -0.08],
    [mirror(curl([[0.12, 0.42, 0.7, 0.03], [0.22, 0.52, 0.48, 0.06], [0.36, 0.52, 0.22, 0.06], [0.48, 0.44, -0.02, 0.02]])), 0.05],
  ]);
  const lower = blend([limb([0, -0.42, 0.0], [0, -0.56, 0.98], 0.24, 0.15), [ellipsoid(0, -0.54, 0.98, 0.19, 0.11, 0.2), 0.1], [ellipsoid(0, -0.36, 0.6, 0.15, 0.1, 0.5), -0.06]]);
  const horns = mirror(blend([
    curl([[0.2, 0.42, -0.05, 0.1], [0.3, 0.74, -0.35, 0.085], [0.42, 0.95, -0.8, 0.065], [0.5, 1.2, -1.2, 0.045], [0.46, 1.5, -1.4, 0.01]]),
    [curl([[0.33, 0.8, -0.48, 0.055], [0.5, 1.0, -0.55, 0.045], [0.62, 1.24, -0.72, 0.01]]), 0.04],
  ]));
  const flame = (x0, y0, z0, dx, dy, len, r) => curl([[x0, y0, z0, r * 0.8], [x0 + dx * 0.4, y0 + dy * 0.4, z0 - len * 0.35, r], [x0 + dx * 0.9, y0 + dy * 0.7, z0 - len * 0.7, r * 0.7], [x0 + dx, y0 + dy * 1.25, z0 - len, 0.008]], 5);
  const mane = blend([
    ...[[0, 0.46, -0.3, 0, 0.35, 1.0, 0.12]].map((a) => flame(...a)),
    ...[[0.2, 0.36, -0.4, 0.18, 0.28, 1.05, 0.11], [0.36, 0.14, -0.4, 0.34, 0.16, 1.05, 0.11], [0.42, -0.1, -0.3, 0.42, -0.02, 1.0, 0.11], [0.36, -0.34, -0.2, 0.36, -0.24, 0.9, 0.1], [0.2, -0.5, -0.1, 0.18, -0.34, 0.85, 0.09]].map((a) => [mirror(flame(...a)), 0.05]),
  ]);
  const beard = blend([
    ...[-0.1, 0, 0.1].map((x) => [curl([[x, -0.62, 0.95, 0.045], [x * 1.4, -0.84, 0.86, 0.05], [x * 1.9, -1.05, 0.62, 0.035], [x * 1.4, -1.2, 0.5, 0.005]]), 0.03]),
    [mirror(curl([[0.3, -0.36, 0.25, 0.05], [0.46, -0.5, 0.05, 0.06], [0.56, -0.56, -0.3, 0.04], [0.52, -0.48, -0.6, 0.006]])), 0.03],
  ]);
  const whiskers = mirror(curl([[0.25, 0.16, 1.22, 0.05], [0.55, 0.3, 1.42, 0.04], [0.82, 0.1, 1.2, 0.034], [1.0, 0.24, 0.7, 0.028], [1.28, 0.16, 0.2, 0.022], [1.36, 0.4, -0.35, 0.006]]));
  const teeth = blend([
    mirror(curl([[0.19, -0.03, 1.2, 0.045], [0.21, -0.17, 1.24, 0.03], [0.19, -0.29, 1.21, 0.005]], 3)), mirror(curl([[0.13, -0.5, 1.05, 0.04], [0.15, -0.36, 1.1, 0.026], [0.14, -0.27, 1.08, 0.005]], 3)),
    ...[0.95, 0.78, 0.61, 0.44].map((z) => mirror(limb([0.25, -0.08, z], [0.25, -0.19, z], 0.032, 0.006))), ...[0.85, 0.67, 0.5].map((z) => mirror(limb([0.15, -0.47, z], [0.16, -0.35, z], 0.028, 0.005))),
  ]);
  const tongue = squash(curl([[0, -0.38, 0.3, 0.09], [0, -0.34, 0.8, 0.09], [0, -0.42, 1.2, 0.075], [0, -0.36, 1.46, 0.02]].map(([x, y, z, r]) => [x, y * 2, z, r])), 1, 0.5, 1);
  const eyes = mirror(sphere(0.3, 0.27, 0.52, 0.1));
  return {
    parts: [[upper, P.GOLD], [lower, P.GOLD, 0.02], [horns, P.IVORY, 0.02], [mane, P.VERMILION, 0.03], [beard, P.VERMILION, 0.01], [whiskers, P.GOLD, 0.03], [teeth, P.IVORY], [tongue, P.LIP], [eyes, [1, 0.62, 0.14, 0, 0.2, 1.3]]],
    lo: [-1.45, -1.3, -1.6], hi: [1.45, 1.62, 1.6], step: 0.031,
  };
}

/** One leg on the +X side, hip at the origin, spine along +Z. */
function dragonLeg() {
  const limbs = blend([
    ellipsoid(0.1, 0, 0, 0.24, 0.3, 0.34), [limb([0.15, -0.05, 0], [0.62, -0.42, -0.3], 0.2, 0.13), 0.1], [limb([0.62, -0.42, -0.3], [0.82, -0.7, 0.2], 0.13, 0.085), 0.05],
    [ellipsoid(0.84, -0.74, 0.28, 0.13, 0.09, 0.14), 0.05],
  ]);
  const toe = (a) => { const c = cos(a), s = sin(a), p = (r, y) => [0.84 + s * r, y, 0.28 + c * r]; return [[...p(0.05, -0.72), 0.06], [...p(0.24, -0.66), 0.055], [...p(0.38, -0.78), 0.045]]; };
  const angles = [-0.75, -0.1, 0.55, 1.2, 3.0];
  const toes = blend(angles.map((a) => [curl(toe(a), 4), 0.04]));
  const claws = blend(angles.map((a) => { const c = cos(a), s = sin(a), p = (r, y) => [0.84 + s * r, y, 0.28 + c * r]; return curl([[...p(0.37, -0.77), 0.042], [...p(0.48, -0.84), 0.03], [...p(0.52, -0.98), 0.004]], 4); }));
  const fire = blend([[0, 0.1], [0.12, -0.02], [-0.12, -0.1]].map(([dy, dz]) => [curl([[0.55, -0.35 + dy, -0.32 + dz, 0.06], [0.78, -0.2 + dy * 1.4, -0.56 + dz, 0.06], [0.86, 0.02 + dy * 1.6, -0.86 + dz, 0.006]], 4), 0.04]));
  return { parts: [[limbs, P.GOLD], [toes, P.GOLD, 0.05], [claws, P.IVORY], [fire, P.VERMILION, 0.03]], lo: [-0.25, -1.06, -1.05], hi: [1.5, 0.4, 0.95], step: 0.028 };
}

function dragonTail() {
  const lock = (dx, dy, len, r) => curl([[0, 0, 0.1, r], [dx * 0.35, dy * 0.35, -len * 0.35, r * 1.1], [dx * 0.9, dy * 0.9, -len * 0.7, r * 0.7], [dx, dy * 1.3, -len, 0.006]], 5);
  return {
    parts: [[blend([lock(0, 0, 1.5, 0.1), ...[[0.3, 0.12, 1.2], [-0.3, 0.12, 1.2], [0, 0.4, 1.15], [0, -0.34, 1.1], [0.24, -0.2, 1.3], [-0.24, -0.2, 1.3], [0.2, 0.34, 1.3], [-0.2, 0.34, 1.3]].map(([a, b, c]) => [lock(a, b, c, 0.085), 0.05])]), P.VERMILION]],
    lo: [-0.5, -0.6, -1.6], hi: [0.5, 0.66, 0.34], step: 0.028,
  };
}

// ---------- treasure, clouds, guardian lion ----------
const ingot = () => ({ parts: [[ingotShape(0.5), P.GOLD]], lo: [-0.62, -0.26, -0.4], hi: [0.62, 0.58, 0.4], step: 0.022 });

function cloud(variant) {
  const sets = [
    { puffs: [[0, 0.1, 1.1, 0.72], [1.15, -0.1, 0.9, 0.56], [-1.2, -0.12, 0.95, 0.56], [2.1, -0.3, 0.7, 0.38], [-2.15, -0.3, 0.7, 0.36], [0.55, 0.55, 0.7, 0.5], [-0.6, 0.45, 0.75, 0.5]], curls: [[0, 0.2, 0.5, 1], [1.15, -0.05, 0.38, -1], [-1.2, -0.05, 0.4, 1], [0.58, 0.68, 0.3, -1], [-0.65, 0.58, 0.32, 1]] },
    { puffs: [[0, 0, 0.9, 0.55], [1.0, -0.05, 0.95, 0.6], [2.0, -0.28, 0.7, 0.36], [-1.1, -0.2, 0.85, 0.42], [-2.2, -0.34, 0.8, 0.28], [0.6, 0.5, 0.62, 0.42]], curls: [[0.95, 0.02, 0.44, -1], [-0.05, 0.05, 0.38, 1], [0.62, 0.56, 0.28, 1], [-1.15, -0.14, 0.3, 1]] },
    { puffs: [[0, 0.2, 1.3, 0.95], [1.3, 0, 1.1, 0.75], [-1.4, 0, 1.15, 0.75], [0.7, 0.9, 0.9, 0.7], [-0.7, 0.85, 0.95, 0.7], [0, 1.4, 0.8, 0.6], [2.4, -0.3, 0.9, 0.45], [-2.5, -0.3, 0.9, 0.45]], curls: [[0, 0.3, 0.6, 1], [1.35, 0.1, 0.48, -1], [-1.4, 0.1, 0.5, 1], [0.75, 1.0, 0.4, -1], [-0.75, 0.95, 0.42, 1], [0, 1.5, 0.34, 1]] },
  ];
  const { puffs, curls } = sets[variant];
  const body = blend(puffs.map(([x, y, rx, ry]) => [ellipsoid(x, y, 0, rx, ry, 0.62), 0.35]));
  const drawn = blend(curls.map(([x, y, r, dir]) => bound(spiral(x, y, 0, r * 0.12, r, 1.8, 0.062, { dir, start: -PI / 2, steps: 20 }), x, y, 0, r + 0.1)));
  const lines = (x, y, z) => (z < 0 ? 0.6 : max(drawn(x, y, 0), abs(body(x, y, z)) - 0.045));
  const shade = (x, y) => { const t = max(0, min(1, (y + 0.55) / 1.3)); return [0.6 + 0.4 * t, 0.42 + 0.46 * t, 0.36 + 0.4 * t, 0, 0.8, 0]; };
  return { parts: [[body, shade], [lines, P.GOLD]], lo: [-3.6, -1.1, -0.85], hi: [3.6, 2.2, 0.85], step: 0.031 };
}

function lion() {
  const body = blend([
    ellipsoid(0, 0.72, -0.18, 0.34, 0.5, 0.42), [ellipsoid(0, 0.93, 0.12, 0.36, 0.36, 0.32), 0.15], [mirror(ellipsoid(0.27, 0.36, -0.28, 0.2, 0.33, 0.34)), 0.08],
    [mirror(limb([0.23, 0.9, 0.18], [0.24, 0.12, 0.42], 0.15, 0.1)), 0.06], [mirror(ellipsoid(0.24, 0.09, 0.48, 0.14, 0.09, 0.17)), 0.05], [mirror(ellipsoid(0.33, 0.08, 0.1, 0.13, 0.08, 0.24)), 0.05],
    ...[-0.08, 0, 0.08].map((dx) => [mirror(ellipsoid(0.24 + dx, 0.075, 0.62, 0.042, 0.06, 0.06)), 0.012]),
    ...[0.32, 0.46, 0.6].map((y) => [mirror(curl([[0.13, y + 0.05, 0.42 - y * 0.12, 0.02], [0.24, y, 0.53 - y * 0.16, 0.03], [0.35, y + 0.06, 0.42 - y * 0.12, 0.016]], 4)), 0.02]),
  ]);
  const head = blend([
    ellipsoid(0, 1.44, 0.18, 0.4, 0.36, 0.34), [mirror(ellipsoid(0.17, 1.38, 0.5, 0.15, 0.12, 0.17)), 0.05], [ellipsoid(0, 1.4, 0.5, 0.2, 0.12, 0.18), 0.05],
    [ellipsoid(0, 1.08, 0.34, 0.24, 0.1, 0.27), 0.04], [ellipsoid(0, 1.225, 0.56, 0.23, 0.085, 0.3), -0.025], [ellipsoid(0, 1.2, 0.4, 0.17, 0.08, 0.3), -0.03],
    [ellipsoid(0, 1.51, 0.64, 0.12, 0.075, 0.075), 0.02], [mirror(ellipsoid(0.085, 1.505, 0.66, 0.065, 0.055, 0.06)), 0.015], [mirror(sphere(0.07, 1.485, 0.72, 0.03)), -0.012],
    [mirror(sphere(0.165, 1.6, 0.455, 0.1)), -0.02], [mirror(sphere(0.165, 1.6, 0.43, 0.092)), 0], [mirror(sphere(0.155, 1.595, 0.525, 0.028)), -0.006],
    [mirror(curl([[0.05, 1.66, 0.52, 0.035], [0.15, 1.735, 0.49, 0.055], [0.27, 1.7, 0.4, 0.05], [0.34, 1.6, 0.33, 0.02]])), 0.02],
    [mirror(ellipsoid(0.4, 1.6, 0.16, 0.06, 0.13, 0.09)), 0.03], [mirror(ellipsoid(0.435, 1.59, 0.19, 0.03, 0.08, 0.05)), -0.015],
  ]);
  const teeth = blend([
    ...[-0.14, -0.084, -0.028, 0.028, 0.084, 0.14].map((x) => box(x, 1.275, 0.62 - abs(x) * 0.5, 0.022, 0.035, 0.018, 0.012)), mirror(limb([0.185, 1.3, 0.52], [0.175, 1.19, 0.55], 0.032, 0.006)),
    ...[-0.1, -0.05, 0, 0.05, 0.1].map((x) => box(x, 1.17, 0.565 - abs(x) * 0.5, 0.02, 0.028, 0.016, 0.01)), mirror(limb([0.15, 1.13, 0.5], [0.15, 1.24, 0.52], 0.028, 0.006)),
    ellipsoid(0, 1.16, 0.42, 0.1, 0.03, 0.16),
  ]);
  // every lock of the mane is a snail shell
  const lock = (size) => blend([ellipsoid(0, 0, 0, size, size, size * 0.72), [spiral(0, 0, size * 0.62, size * 0.1, size * 0.86, 1.7, size * 0.13), -size * 0.1]]);
  const locks = [];
  for (let ring = 0; ring < 5; ring += 1) for (let i = 0; i <= 8; i += 1) {
    const a = (i / 8 - 0.5) * 2 * (2.62 - ring * 0.08) + PI, side = a - PI, size = 0.112 - ring * 0.006;
    if (ring < 2 && abs(side) > 2.2) continue; // leaves the face free
    const y = [1.74, 1.56, 1.37, 1.18, 1.0][ring], r = [0.3, 0.41, 0.44, 0.42, 0.38][ring];
    const x = sin(a) * r, z = 0.1 + cos(a) * r * 0.86;
    locks.push([bound(move(rotY(lock(size), a), x, y, z), x, y, z, size * 1.1), 0.012]);
  }
  const mane = bound(blend([...locks, [ellipsoid(0, 1.78, 0.14, 0.19, 0.12, 0.2), 0.03]]), 0, 1.38, 0, 0.82);
  const bell = bound(blend([sphere(0, 0.93, 0.5, 0.085), [torus(0, 0.93, 0.5, 0.086, 0.012), 0.004], [box(0, 0.86, 0.56, 0.012, 0.05, 0.05), -0.004],
    [mirror(curl([[0.02, 1.0, 0.45, 0.03], [0.17, 1.03, 0.4, 0.034], [0.32, 1.1, 0.24, 0.03]], 5)), 0.01]]), 0, 0.98, 0.4, 0.45);
  const tail = blend([curl([[0, 0.5, -0.58, 0.1], [0, 0.85, -0.68, 0.13], [0.04, 1.12, -0.62, 0.11], [0, 1.34, -0.5, 0.02]]), [mirror(curl([[0.05, 0.7, -0.62, 0.07], [0.17, 0.9, -0.64, 0.07], [0.2, 1.1, -0.56, 0.02]])), 0.03]]);
  const globe = sphere(-0.24, 0.2, 0.52, 0.19);
  const ball = (x, y, z) => { // pierced brocade ball
    const u = atan2(x + 0.24, z - 0.52) * 3, v = (y - 0.2) * 17;
    return globe(x, y, z) - 0.012 * cos(u) * cos(v);
  };
  const base = blend([box(0, -0.12, 0, 0.52, 0.12, 0.78, 0.03), box(0, -0.62, 0, 0.6, 0.4, 0.86, 0.03), box(0, -1.1, 0, 0.7, 0.12, 0.96, 0.03),
    ...[-1, 1].map((s) => rotZplane(s))]);
  return {
    parts: [[body, P.STONE], [head, P.STONE, 0.05], [teeth, P.IVORY], [mane, P.STONE, 0.02], [bell, P.STONE, 0.01], [tail, P.STONE, 0.04], [ball, P.STONE, 0.01], [base, P.DARK_STONE]],
    lo: [-0.76, -1.26, -1.02], hi: [0.76, 1.98, 1.02], step: 0.0165,
  };
}
const rotZplane = (s) => (x, y, z) => max(spiral(s * 0.22, -0.62, 0, 0.03, 0.17, 1.6, 0.03, { dir: s })(x, y, 0), abs(abs(z) - 0.86) - 0.025);

export const SCULPTURES = {
  deityFace, deityEyes, deityHands, deityHair, deityHat, deityHatGold, deityRobe, deityGold, deityTreasures, throne,
  dragonHead, dragonLeg, dragonTail, ingot, lion,
  cloudA: () => cloud(0), cloudB: () => cloud(1), cloudC: () => cloud(2),
};
