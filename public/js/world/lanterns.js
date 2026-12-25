import * as THREE from 'three';
import * as C from '../core/palette.js';
import { glyphShapes, join, lathe, painted, place } from '../core/build.js';
import { surface } from '../core/surface.js';
import { smooth } from '../core/util.js';
import { LANTERN } from '../text.js';
import { LANTERNS, STRINGS } from './layout.js';

const BODY = 0.86; // height of the paper body against its radius
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Red paper lantern of radius 1, hanging from y = 1.75, with a gold letter on both faces. */
export function lanternGeometry(letter, { segments = 40, rings = 13, bright = 1 } = {}) {
  const deep = C.hex(0xa80f08), hot = C.hex(0xff4d1c);
  const paper = new THREE.SphereGeometry(1, segments, rings, 0, Math.PI * 2, 0.34, Math.PI - 0.68);
  const p = paper.attributes.position, n = paper.attributes.normal;
  for (let i = 0; i < p.count; i += 1) { // bamboo ribs
    const a = Math.atan2(p.getX(i), p.getZ(i)), rib = 1 - 0.022 * (0.5 + 0.5 * Math.cos(a * segments * 0.5));
    p.setXYZ(i, p.getX(i) * rib, p.getY(i) * BODY, p.getZ(i) * rib);
    n.setY(i, n.getY(i) / BODY);
  }
  const list = [painted(paper, (x, y) => { const t = smooth(0.8, 0, Math.abs(y + 0.12)); return [...mix(deep, hot, t), 0, 0.55, bright * (0.35 + 1.75 * t)]; })];
  for (const s of [1, -1]) {
    list.push(painted(lathe([[0.3, 0], [0.4, 0.02], [0.42, 0.08], [0.38, 0.13], [0.24, 0.15], [0, 0.15]], 20), C.GOLD, place(0, s * 0.76, 0, 0, 0, s < 0 ? Math.PI : 0)));
    const face = new THREE.ShapeGeometry(glyphShapes(letter), 1), q = face.attributes.position, m = face.attributes.normal;
    for (let i = 0; i < q.count; i += 1) {
      const x = q.getX(i) * 0.98, y = q.getY(i) * 0.98, z = Math.sqrt(Math.max(0.05, 1 - x * x - (y / BODY) ** 2)) + 0.012;
      q.setXYZ(i, x, y, z); m.setXYZ(i, x, y, z);
    }
    list.push(painted(face, [...C.hex(0xffd27a), 0.3, 0.4, 1.1 * bright], place(0, 0, 0, 0, s > 0 ? 0 : Math.PI)));
  }
  list.push(painted(new THREE.CylinderGeometry(0.014, 0.014, 0.86, 5), C.OLD_GOLD, place(0, 1.33, 0)));
  list.push(painted(lathe([[0, 0.06], [0.08, 0.02], [0.1, -0.06], [0.05, -0.12]], 10), C.JADE, place(0, -1.0, 0)));
  list.push(painted(lathe([[0.06, 0], [0.13, -0.05], [0.12, -0.16], [0.16, -0.72], [0, -0.7]], 14), [...C.hex(0xc4160c), 0, 0.7, 0.1], place(0, -1.1, 0)));
  return join(list);
}

export function createLanterns() {
  const uniforms = { uGust: { value: 1 }, uShine: { value: 1 } };
  const material = surface({
    uniforms, lit: false, key: 'lantern', envMapIntensity: 0.4, side: THREE.DoubleSide,
    vertex: {
      head: 'uniform float uClock, uGust, uShine, uWaveGain; uniform vec4 uWave;',
      position: /* glsl */`{
        vec3 hook = instanceMatrix[3].xyz; float ph = hook.x * 1.7 + hook.z * 0.9, drop = 1.75 - transformed.y;
        vec2 sway = vec2(sin(uClock * 0.9 + ph) + 0.4 * sin(uClock * 2.1 + ph * 2.3), sin(uClock * 0.77 + ph * 1.4)) * 0.032 * uGust;
        transformed.xz += sway * drop;
        float ring = (distance(hook, uWave.xyz) - uWave.w) * 0.45;
        vSurf.z *= (uShine + uWaveGain * exp(-ring * ring)) * (0.95 + 0.05 * sin(uClock * 6.0 + ph * 5.0)); }`,
    },
  });
  const group = new THREE.Group();
  LANTERN.forEach((letter, k) => {
    const list = LANTERNS.filter((l) => l[4] === k);
    const mesh = new THREE.InstancedMesh(lanternGeometry(letter, { segments: 32, rings: 11 }), material, list.length);
    list.forEach(([x, y, z, size], i) => mesh.setMatrixAt(i, place(x, y, z, 0, Math.sin(i * 7.3 + k) * 0.35, 0, size)));
    group.add(mesh);
  });
  const rope = STRINGS.map((z) => {
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return new THREE.Vector3(-10.6 + 21.2 * t, 5.78 - 4.6 * t * (1 - t), z); }));
    return painted(new THREE.TubeGeometry(curve, 40, 0.014, 5), C.OLD_GOLD);
  });
  group.add(new THREE.Mesh(join(rope), surface({ envMapIntensity: 0.4 })));
  return { group, uniforms };
}
