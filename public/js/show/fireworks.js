import * as THREE from 'three';
import { glyphShapes } from '../core/build.js';
import { TAU, random } from '../core/util.js';
import { createSparks } from './sparks.js';

const TINT = {
  gold: [1.0, 0.62, 0.2], red: [1.0, 0.16, 0.08], jade: [0.2, 1.0, 0.5], violet: [0.72, 0.3, 1.0], ice: [0.55, 0.8, 1.0], rose: [1.0, 0.36, 0.55], amber: [1.0, 0.42, 0.08],
};

/**
 * shells: [{ t (burst time), at: [x, y, z], kind, size (radius in metres), tint, second }]
 * kinds: peony (ball), willow (long golden trails), ring (tilted hoop), palm (few thick arms), glyph (draws `text`).
 */
export function createFireworks(shells, { power = 1, seed = 11, thin = 1 } = {}) {
  const rnd = random(seed), list = [];
  const ball = () => { const y = rnd() * 2 - 1, a = rnd() * TAU, r = Math.sqrt(1 - y * y); return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  for (const { t, at, kind = 'peony', size = 30, tint = 'gold', second = null, text = null, rise = true } of shells) {
    const c = TINT[tint].map((v) => v * 5 * power), d = TINT[second ?? tint].map((v) => v * 5 * power);
    const put = (dir, speed, more) => list.push({ o: at, t, v: dir.map((v) => v * speed), drag: 1.7, fall: 5, life: 2.2, size: size * 0.02, tail: 0.13, c, blink: 0.5, ...more });
    if (rise) for (let i = 0; i < 26 * thin; i += 1) { // the climbing shell sheds sparks
      const k = i / (26 * thin), from = at[1] - 75, y = from + 75 * (1 - (1 - k) ** 2);
      list.push({ o: [at[0] + Math.sin(k * 9) * 0.5, y, at[2]], t: t - 1.1 + k * 1.08, v: [(rnd() - 0.5) * 3, -3 - 4 * rnd(), (rnd() - 0.5) * 3], drag: 1.2, fall: 4, life: 0.5 + 0.4 * rnd(), size: 0.7, tail: 0.1, c: TINT.gold.map((v) => v * 3 * power) });
    }
    if (kind === 'peony') {
      for (let i = 0; i < 130 * thin; i += 1) put(ball(), size * 1.7 * (0.94 + 0.1 * rnd()), { life: 1.7 + 0.7 * rnd() });
      for (let i = 0; i < 60 * thin; i += 1) put(ball(), size * 0.85, { c: d, life: 1.3 + 0.6 * rnd() });
    } else if (kind === 'willow') {
      for (let i = 0; i < 150 * thin; i += 1) put(ball(), size * 1.35 * (0.5 + 0.55 * rnd()), { life: 3 + 1.2 * rnd(), drag: 1.25, fall: 11, tail: 0.42, blink: 0.9, size: size * 0.017 });
    } else if (kind === 'ring') {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.9 + rnd() * 0.5, 0, (rnd() - 0.5) * 1.4)), v = new THREE.Vector3();
      for (let i = 0; i < 64 * thin; i += 1) { const a = (i / (64 * thin)) * TAU; put(v.set(Math.sin(a), 0, Math.cos(a)).applyQuaternion(q).toArray(), size * 1.85, { life: 1.9 }); }
      for (let i = 0; i < 90 * thin; i += 1) put(ball(), size * 0.9, { c: d, life: 1.6 + 0.5 * rnd() });
    } else if (kind === 'palm') {
      for (let k = 0; k < 14; k += 1) { const a = ball(); a[1] = Math.abs(a[1]) * 0.9 + 0.1; for (let i = 0; i < 9 * thin; i += 1) put(a.map((v) => v + (rnd() - 0.5) * 0.05), size * 1.75 * (0.35 + 0.65 * (i / (9 * thin))), { life: 2.3, tail: 0.3, fall: 8, size: size * 0.027 }); }
    } else if (kind === 'glyph') {
      for (const shape of glyphShapes(text)) for (const path of [shape, ...shape.holes]) {
        const n = Math.max(6, Math.round((path.getLength() / 0.034) * Math.min(1, thin * 1.2)));
        for (const p of path.getSpacedPoints(n)) put([p.x, p.y, 0], size * 3.4, { drag: 3.2, fall: 1.2, life: 3.1, tail: 0.04, size: size * 0.02, blink: 0.25, c: rnd() < 0.8 ? c : d });
      }
    }
  }
  const sparks = createSparks(list), glow = shells.map(({ t, at, tint, size = 30 }) => ({ t, at, c: TINT[tint ?? 'gold'], size }));
  /** Writes the three brightest shells into the light slots of the cloud sea. */
  function light(time, burst, colour, gain = 1) {
    const live = glow.map((g) => ({ g, k: time < g.t ? 0 : Math.exp(-(time - g.t) * 2.1) * (g.size / 30) })).sort((a, b) => b.k - a.k);
    for (let i = 0; i < 3; i += 1) { const { g, k } = live[i] ?? { g: glow[0], k: 0 }; burst[i].set(...g.at, k * gain); colour[i].setRGB(...g.c); }
    return live[0]?.k ?? 0;
  }
  return { ...sparks, light };
}
