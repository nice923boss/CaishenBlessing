import * as THREE from 'three';
import * as C from '../core/palette.js';
import { join, lathe, painted, place } from '../core/build.js';
import { surface } from '../core/surface.js';
import { LAMP_WALL } from './layout.js';

/** One niche of the lamp wall (光明燈): gilded arch, little seated figure, glowing back. */
function niche(w, h) {
  const arch = new THREE.Shape([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map((p) => new THREE.Vector2(...p)));
  const a = w * 0.37, top = h * 0.4, hole = [[-a, -h * 0.32], [-a, h * 0.1], [-a * 0.86, h * 0.22], [-a * 0.45, h * 0.31], [0, top], [a * 0.45, h * 0.31], [a * 0.86, h * 0.22], [a, h * 0.1], [a, -h * 0.32]];
  arch.holes.push(new THREE.Path(hole.map((p) => new THREE.Vector2(...p))));
  const back = new THREE.PlaneGeometry(w * 0.8, h * 0.8, 4, 4);
  const figure = lathe([[0.062, -0.062], [0.066, -0.05], [0.044, -0.04], [0.058, -0.03], [0.044, -0.004], [0.034, 0.028], [0.014, 0.038], [0.024, 0.052], [0.02, 0.072], [0.007, 0.082], [0, 0.09]], 6, -Math.PI / 2, Math.PI);
  return join([
    painted(new THREE.ShapeGeometry(arch, 1), [...C.hex(0xd99a35), 0.9, 0.36, 0], place(0, 0, 0.17)),
    painted(back, (x, y) => { const d = Math.hypot(x / w, (y - 0.02) / h); return [...C.hex(0xff8f35), 0, 0.7, Math.max(0.12, 1.9 - 4.2 * d)]; }, place(0, 0, 0.02)),
    painted(figure, (x, y) => [...C.hex(0xf0a234), 0.8, 0.34, y > 0.03 ? 0.42 : 0.2], place(0, -0.018, 0.1)),
    painted(new THREE.PlaneGeometry(w * 0.72, h * 0.1), [...C.hex(0xc01a10), 0, 0.5, 0.2], place(0, -h * 0.41, 0.176)),
  ]);
}

export function createVotive() {
  const { x, y, z, columns, rows } = LAMP_WALL, bays = 5, per = columns / bays;
  const w = (z[1] - z[0]) / columns, h = (y[1] - y[0]) / rows;
  const uniforms = { uShine: { value: 1 } };
  const material = surface({
    uniforms, lit: false, key: 'votive', envMapIntensity: 0.5,
    vertex: {
      head: 'uniform float uClock, uShine, uWaveGain; uniform vec4 uWave;',
      position: /* glsl */`{
        vec3 at = instanceMatrix[3].xyz; float ph = fract(sin(dot(at.yz, vec2(41.3, 17.7))) * 4375.5) * 6.283;
        float ring = (distance(at, uWave.xyz) - uWave.w) * 0.6;
        vSurf.z *= (0.82 + 0.13 * sin(uClock * 1.4 + ph) + 0.05 * sin(uClock * 9.0 + ph * 3.0)) * uShine + uWaveGain * exp(-ring * ring) * 1.4; }`,
    },
  });
  const geometry = niche(w * 0.985, h * 0.985), group = new THREE.Group();
  for (const s of [-1, 1]) for (let b = 0; b < bays; b += 1) {
    const mesh = new THREE.InstancedMesh(geometry, material, per * rows);
    for (let i = 0; i < per * rows; i += 1) mesh.setMatrixAt(i, place(s * (x + 0.13), y[0] + (Math.floor(i / per) + 0.5) * h, z[0] + (b * per + (i % per) + 0.5) * w, 0, -s * Math.PI / 2));
    group.add(mesh);
  }
  return { group, uniforms };
}
