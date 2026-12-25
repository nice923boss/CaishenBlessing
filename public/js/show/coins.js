import * as THREE from 'three';
import * as C from '../core/palette.js';
import { glyphSolid, join, painted, place } from '../core/build.js';
import { surface } from '../core/surface.js';
import { random } from '../core/util.js';
import { SCROLL } from '../text.js';

const square = (r) => [[-r, -r], [-r, r], [r, r], [r, -r]].map(([x, y]) => new THREE.Vector2(x, y));
const ringShape = (outer, inner, steps) => {
  const s = new THREE.Shape(Array.from({ length: steps }, (_, i) => new THREE.Vector2(Math.cos((i / steps) * Math.PI * 2) * outer, Math.sin((i / steps) * Math.PI * 2) * outer)));
  s.holes = [new THREE.Path(inner)];
  return s;
};
const slab = (shape, depth, bevel, z) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 24 }).translate(0, 0, z);

/** A cash coin of radius 1 facing Z, with four raised characters on both sides. */
export function coinGeometry() {
  const round = (r, n) => Array.from({ length: n }, (_, i) => new THREE.Vector2(Math.cos((-i / n) * Math.PI * 2) * r, Math.sin((-i / n) * Math.PI * 2) * r));
  const parts = [
    painted(slab(ringShape(0.97, square(0.27), 72), 0.1, 0.01, -0.05), C.OLD_GOLD),
    painted(slab(ringShape(0.98, round(0.86, 72), 72), 0.16, 0.02, -0.08), C.GOLD),
    ...[-1, 1].map((s) => painted(slab((() => { const f = new THREE.Shape(square(0.33).reverse()); f.holes = [new THREE.Path(square(0.26))]; return f; })(), 0.03, 0.012, s > 0 ? 0.045 : -0.075), C.GOLD)),
  ];
  const spots = [[0, 0.585], [0, -0.585], [0.585, 0], [-0.585, 0]]; // read top, bottom, right, left
  for (const side of [0, Math.PI]) [...SCROLL].forEach((ch, i) => {
    parts.push(painted(glyphSolid(ch, 0.03, 0.01), C.GOLD, place(0, 0, 0, 0, side).multiply(place(spots[i][0], spots[i][1], 0.05, 0, 0, 0, [0.4, 0.4, 1]))));
  });
  return join(parts);
}

/** The same coin for crowds: under 200 triangles. */
function plainCoin() {
  const n = 18, p = [], f = [], tone = [];
  const ring = (r, z, t) => { const at = p.length; for (let i = 0; i < n; i += 1) { const a = (i / n) * Math.PI * 2; p.push([Math.cos(a) * r, Math.sin(a) * r, z]); tone.push(t); } return at; };
  const hole = (z, t) => { const at = p.length; for (let i = 0; i < n; i += 1) { const a = (i / n) * Math.PI * 2, k = 0.27 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); p.push([Math.cos(a) * k, Math.sin(a) * k, z]); tone.push(t); } return at; };
  const band = (a, b) => { for (let i = 0; i < n; i += 1) { const j = (i + 1) % n; f.push(a + i, a + j, b + i, b + i, a + j, b + j); } };
  const faces = [1, -1].map((s) => [ring(1, 0.075 * s, 1), ring(0.85, 0.08 * s, 1), ring(0.83, 0.04 * s, 0.45), hole(0.04 * s, 0.6)]);
  const [front, rear] = faces;
  for (let k = 0; k < 3; k += 1) { band(front[k], front[k + 1]); band(rear[k + 1], rear[k]); }
  band(rear[0], front[0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)); g.setIndex(f); g.computeVertexNormals();
  let i = -1;
  return painted(g, () => { i += 1; const k = tone[i]; return [C.GOLD[0] * k, C.GOLD[1] * k * (0.8 + 0.2 * k), C.GOLD[2] * k, 1, 0.24]; });
}

const SPIN = /* glsl */`
  attribute vec4 aSeed, aTurn; uniform float uTime; vec3 dropAt; float dropSize; mat3 dropFrame;
  mat3 turn(vec3 k, float a){ float s = sin(a), c = cos(a), o = 1.0 - c;
    return mat3(k.x*k.x*o + c, k.x*k.y*o + k.z*s, k.x*k.z*o - k.y*s, k.x*k.y*o - k.z*s, k.y*k.y*o + c, k.y*k.z*o + k.x*s, k.x*k.z*o + k.y*s, k.y*k.z*o - k.x*s, k.z*k.z*o + c); }`;

/**
 * Many tumbling things, placed by the shader. path: GLSL that sets dropAt and dropSize (0 hides) from
 * aSeed (4 random numbers), aTurn and uTime.
 */
function swarm(geometry, count, { head = '', path, uniforms, key, seed = 3, env = 1.5 }) {
  const rnd = random(seed), g = new THREE.InstancedBufferGeometry();
  for (const name of Object.keys(geometry.attributes)) g.setAttribute(name, geometry.attributes[name]);
  g.setIndex(geometry.index);
  g.instanceCount = count;
  const seeds = new Float32Array(count * 4), turns = new Float32Array(count * 4), axis = new THREE.Vector3();
  for (let i = 0; i < count; i += 1) {
    seeds.set([rnd(), rnd(), rnd(), rnd()], i * 4);
    axis.set(rnd() - 0.5, rnd() - 0.5, (rnd() - 0.5) * 0.5).normalize();
    turns.set([axis.x, axis.y, axis.z, (2.5 + 5 * rnd()) * (rnd() < 0.5 ? -1 : 1)], i * 4);
  }
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  g.setAttribute('aTurn', new THREE.InstancedBufferAttribute(turns, 4));
  const all = { uTime: { value: 0 }, ...uniforms };
  const material = surface({
    uniforms: all, key, envMapIntensity: env, detail: 1.2, relief: 0.6,
    vertex: {
      head: SPIN + head,
      normal: `{ ${path} dropFrame = turn(aTurn.xyz, uTime * aTurn.w + aSeed.x * 40.0); objectNormal = dropFrame * objectNormal; }`,
      position: 'transformed = dropAt + dropFrame * (transformed * dropSize);',
    },
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  return { mesh, uniforms: all };
}

/** Rain inside a box: it starts at the top at uStart, stops being fed at uStop, and never leaves the box empty in between. */
const RAIN = {
  head: 'uniform vec3 uBoxAt, uBox; uniform float uStart, uStop, uFall, uSize;',
  path: /* glsl */`
    float speed = uFall * (0.75 + 0.5 * aSeed.y), period = uBox.y / speed;
    float age = uTime - uStart - aSeed.w * period, turnNo = floor(age / period), into = age - turnNo * period;
    float born = uTime - into;
    vec2 spot = fract(aSeed.xz + turnNo * vec2(0.618, 0.382)) - 0.5;
    dropAt = uBoxAt + vec3(spot.x * uBox.x + sin(into * 1.3 + aSeed.z * 20.0) * 0.02 * uBox.x, uBox.y * 0.5 - speed * into, spot.y * uBox.z);
    dropSize = age < 0.0 || born > uStop ? 0.0 : uSize * (0.75 + 0.5 * aSeed.x);`,
};
/** Fountain: thrown from uFrom, pulled down again. */
const SPRING = {
  head: 'uniform vec3 uFrom, uThrow, uSpread; uniform float uStart, uStop, uPull, uLife, uSize;',
  path: /* glsl */`
    float age = uTime - uStart - aSeed.w * uLife, turnNo = floor(age / uLife), into = age - turnNo * uLife;
    float born = uTime - into;
    vec3 q = fract(aSeed.xyz + turnNo * vec3(0.618, 0.382, 0.237)) * 2.0 - 1.0;
    dropAt = uFrom + (uThrow + q * uSpread) * into - vec3(0.0, uPull * into * into * 0.5, 0.0);
    dropSize = age < 0.0 || born > uStop ? 0.0 : uSize * (0.75 + 0.5 * aSeed.x) * smoothstep(0.0, 0.12 * uLife, into) * (1.0 - smoothstep(0.9, 1.0, into / uLife));`,
};
const vec = () => ({ value: new THREE.Vector3() }), num = (v) => ({ value: v });
const rainUniforms = () => ({ uBoxAt: vec(), uBox: vec(), uStart: num(1e6), uStop: num(1e6), uFall: num(4), uSize: num(0.1) });
const springUniforms = () => ({ uFrom: vec(), uThrow: vec(), uSpread: vec(), uStart: num(1e6), uStop: num(1e6), uPull: num(9), uLife: num(2), uSize: num(0.1) });

let crowd = null;
export const createCoinRain = (count, seed) => swarm(crowd ??= plainCoin(), count, { ...RAIN, uniforms: rainUniforms(), key: 'coinRain', seed });
export const createIngotRain = (geometry, count, seed) => swarm(geometry, count, { ...RAIN, uniforms: rainUniforms(), key: 'coinRain', seed });
export const createCoinSpring = (count, seed) => swarm(crowd ??= plainCoin(), count, { ...SPRING, uniforms: springUniforms(), key: 'coinSpring', seed });

/** Whirl: coins lifted off the floor, circling up the axis at uAxis. */
const WHIRL = {
  head: 'uniform vec3 uAxis; uniform float uStart, uStop, uRise, uTall, uWide, uSize;',
  path: /* glsl */`
    float period = uTall / (uRise * (0.7 + 0.6 * aSeed.y)), age = uTime - uStart - aSeed.w * period, turnNo = floor(age / period), into = age - turnNo * period;
    float k = into / period, wide = uWide * (0.42 + 0.58 * aSeed.z) * mix(1.0, 0.62, k * k), a = aSeed.x * 6.2831853 + turnNo * 2.4 + into * (1.5 + 1.1 * aSeed.y);
    dropAt = uAxis + vec3(sin(a) * wide, uTall * (0.35 * k + 0.65 * k * k) + 0.05, cos(a) * wide);
    dropSize = age < 0.0 || uTime - into > uStop ? 0.0 : uSize * (0.75 + 0.5 * aSeed.x) * smoothstep(0.0, 0.1, k) * (1.0 - smoothstep(0.92, 1.0, k));`,
};
export const createCoinWhirl = (count, seed) => swarm(crowd ??= plainCoin(), count, {
  ...WHIRL, key: 'coinWhirl', seed, uniforms: { uAxis: vec(), uStart: num(1e6), uStop: num(1e6), uRise: num(2), uTall: num(8), uWide: num(2.6), uSize: num(0.1) },
});
