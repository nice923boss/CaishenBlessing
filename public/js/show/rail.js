import * as THREE from 'three';
import { clamp } from '../core/util.js';

/**
 * Camera moves: keys are [time, ex, ey, ez, tx, ty, tz, fov, roll]. Cubic through the keys with
 * finite-difference tangents, so speed never jumps inside one rail; a cut is simply another rail.
 */
export function rail(keys, { soft = true } = {}) {
  const n = keys.length, size = keys[0].length;
  const slope = keys.map((k, i) => {
    if (i === 0 || i === n - 1) return Array(size).fill(0).map((_, j) => { if (soft || n < 2) return 0; const o = i ? i - 1 : 1; return (keys[o][j] - k[j]) / (keys[o][0] - k[0]); });
    const a = keys[i - 1], b = keys[i + 1];
    return k.map((_, j) => (b[j] - a[j]) / (b[0] - a[0]));
  });
  return (t) => {
    const x = clamp(t, keys[0][0], keys[n - 1][0]);
    let i = 0;
    while (i < n - 2 && x > keys[i + 1][0]) i += 1;
    const a = keys[i], b = keys[i + 1], d = b[0] - a[0], u = (x - a[0]) / d, u2 = u * u, u3 = u2 * u;
    return a.map((v, j) => v * (2 * u3 - 3 * u2 + 1) + slope[i][j] * d * (u3 - 2 * u2 + u) + b[j] * (3 * u2 - 2 * u3) + slope[i + 1][j] * d * (u3 - u2)).slice(1);
  };
}

const at = new THREE.Vector3();
/** Where the visitor glances during the show, relative to the scripted view (phone movement or mouse). */
export const glance = new THREE.Quaternion();
/** Puts the camera on a rail value, with a breath of hand-held movement. */
export function aim(camera, [ex, ey, ez, tx, ty, tz, , roll = 0], time, shake = 0) {
  const wob = (k, s) => Math.sin(time * 1.13 * s + k) * 0.6 + Math.sin(time * 2.37 * s + k * 2.1) * 0.4;
  const jolt = (k) => Math.sin(time * 61 + k * 1.7) * Math.sin(time * 43 + k);
  const far = Math.hypot(ex - tx, ey - ty, ez - tz);
  camera.position.set(ex, ey, ez);
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  // straight up or down needs another "up"
  if (Math.hypot(ex - tx, ez - tz) < far * 0.12) camera.up.set(Math.sin(roll), 0, Math.cos(roll) * Math.sign(ty - ey));
  camera.lookAt(at.set(tx + far * (0.004 * wob(1, 1) + 0.02 * shake * jolt(0)), ty + far * (0.004 * wob(4, 0.9) + 0.02 * shake * jolt(3)), tz));
  camera.quaternion.multiply(glance);
}
