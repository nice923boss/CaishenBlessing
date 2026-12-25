import * as THREE from 'three';
import * as C from '../core/palette.js';
import { join, painted } from '../core/build.js';
import { surface } from '../core/surface.js';
import { lerp } from '../core/util.js';

// A dragon is modelled straight (snout at +Z) and bent along its path in the vertex shader.
const LENGTH = 21, SAMPLES = 80;
const girth = (s) => (0.34 + 0.2 * Math.sin(Math.min(1, s * 1.5) * Math.PI * 0.5)) * (1 - s ** 2.6 * 0.8) * (s < 0.06 ? lerp(0.94, 1, s / 0.06) : 1);
let body = null;

function bodyGeometry() {
  const list = [];
  const rings = 130, around = 14;
  const skin = new THREE.BufferGeometry(), pos = [], nor = [], idx = [];
  for (let i = 0; i <= rings; i += 1) {
    const s = i / rings, r = girth(s);
    for (let k = 0; k <= around; k += 1) { const a = (k / around) * Math.PI * 2; pos.push(Math.sin(a) * r, Math.cos(a) * r, -s * LENGTH); nor.push(Math.sin(a), Math.cos(a), 0); }
    if (i < rings) for (let k = 0; k < around; k += 1) { const a = i * (around + 1) + k, b = a + around + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  skin.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); skin.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); skin.setIndex(idx);
  const under = [...C.hex(0x7a3a0c), 0.7, 0.5, 0, 0.55], ivory = [...C.hex(0xffe2a4), 0.55, 0.3, 0];
  list.push(painted(skin, (x, y) => (y < -0.1 && Math.abs(x) < 0.3 ? ivory : under)));

  // overlapping scales: a rounded plate whose free end lifts off the body
  const p = [], q = [], f = [], tone = [];
  const rows = 128, across = 11;
  const outline = [[-0.5, 0], [-0.52, 0.42], [-0.3, 0.86], [0, 1.08], [0.3, 0.86], [0.52, 0.42], [0.5, 0]];
  for (let j = 0; j < rows; j += 1) for (let k = 0; k < across; k += 1) {
    const s0 = (j + 0.2) / rows, half = 2.25, a0 = ((k + (j % 2 ? 0.75 : 0.25)) / across - 0.5) * 2 * half;
    const da = (2 * half) / across * 1.12, dz = (LENGTH / rows) * 1.75, base = p.length / 3;
    const put = (u, v, lift, edge) => {
      const a = a0 + u * da, s = Math.min(1, s0 + (v * dz) / LENGTH), r = girth(s) * (1.01 + lift);
      p.push(Math.sin(a) * r, Math.cos(a) * r, -s * LENGTH);
      const n = new THREE.Vector3(Math.sin(a + u * 0.35), Math.cos(a + u * 0.35), -0.28 * (1 - v)).normalize();
      q.push(n.x, n.y, n.z); tone.push(edge);
    };
    put(0, 0.5, 0.11, 0);
    for (const [u, v] of outline) put(u, v, 0.02 + 0.075 * v, 1);
    for (let e = 0; e < outline.length - 1; e += 1) f.push(base, base + e + 1, base + e + 2);
  }
  const scales = new THREE.BufferGeometry();
  scales.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); scales.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); scales.setIndex(f);
  const plate = painted(scales, C.GOLD), rim = C.hex(0xffd98a), mid = C.hex(0xd8841c);
  tone.forEach((e, i) => plate.attributes.color.set((e ? rim : mid).map((v) => Math.sqrt(v) * 255), i * 4));
  list.push(plate);

  // belly plates and the flame crest along the back
  for (let j = 0; j < 90; j += 1) {
    const s = (j + 0.5) / 92, r = girth(s) * 1.035, d = (LENGTH / 92) * 0.55;
    const g = new THREE.CylinderGeometry(r * 0.985, r * 1.045, d * 2, 7, 1, true, Math.PI - 0.72, 1.44).rotateX(Math.PI / 2);
    list.push(painted(g.translate(0, 0, -s * LENGTH), ivory));
  }
  const fin = (h, w) => {
    const g = new THREE.BufferGeometry(), v = [[0, 0, w], [0.05, 0, 0], [0, 0, -w], [-0.05, 0, 0], [0, h * 0.62, -w * 0.7], [0, h, -w * 2.3]];
    const t = [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [1, 5, 4], [3, 4, 5], [0, 4, 5], [2, 5, 4]];
    g.setAttribute('position', new THREE.Float32BufferAttribute(t.flat().flatMap((i) => v[i]), 3)); g.computeVertexNormals();
    return g;
  };
  for (let j = 0; j < 74; j += 1) {
    const s = 0.015 + (j / 74) * 0.95, h = (0.34 + 0.12 * (j % 2)) * (1 - 0.55 * s);
    list.push(painted(fin(h, 0.13), (x, y) => [...(y > h * 0.5 ? C.hex(0xffa838) : C.hex(0xc01c10)), 0.15, 0.4, 0.12]).translate(0, girth(s) * 0.97, -s * LENGTH));
  }
  return join(list);
}

const BEND = {
  head: /* glsl */`
    uniform sampler2D uSpine;
    uniform float uGirth;
    vec3 bendAt; mat3 bendFrame;
    vec4 bone(float x, int row){ float k = clamp(x, 0.0, 1.0) * ${(SAMPLES - 1).toFixed(1)}; int i = int(min(floor(k), ${(SAMPLES - 2).toFixed(1)}));
      return mix(texelFetch(uSpine, ivec2(i, row), 0), texelFetch(uSpine, ivec2(i + 1, row), 0), k - float(i)); }`,
  normal: /* glsl */`{
      float s = -position.z / ${LENGTH.toFixed(1)};
      bendAt = bone(s, 0).xyz;
      vec3 w = normalize(bone(s, 1).xyz), up = bone(s, 2).xyz, r = normalize(cross(up, w));
      bendFrame = mat3(r, cross(w, r), w);
      objectNormal = bendFrame * objectNormal; }`,
  position: 'transformed = bendAt + bendFrame * vec3(position.xy * uGirth, 0.0);',
};

/** scale: metres per model unit. The body is LENGTH * scale metres long. */
export function createDragon(meshes, { scale = 0.42, tint = 0xffffff, env = 1 } = {}) {
  body ??= bodyGeometry();
  const data = new Float32Array(SAMPLES * 3 * 4), spine = new THREE.DataTexture(data, SAMPLES, 3, THREE.RGBAFormat, THREE.FloatType);
  const group = new THREE.Group();
  const skin = surface({ uniforms: { uSpine: { value: spine }, uGirth: { value: scale } }, vertex: BEND, key: 'dragon', color: tint, side: THREE.DoubleSide, envMapIntensity: env });
  const solid = surface({ color: tint, envMapIntensity: env });
  const trunk = new THREE.Mesh(body, skin); trunk.frustumCulled = false;
  const part = (name) => { const m = new THREE.Mesh(meshes[name], solid); m.matrixAutoUpdate = false; m.frustumCulled = false; group.add(m); return m; };
  const head = part('dragonHead'), tail = part('dragonTail');
  const legs = [[0.2, 1], [0.2, -1], [0.62, 1], [0.62, -1]].map(([s, side]) => ({ s, side, mesh: part('dragonLeg') }));
  group.add(trunk);

  const P = Array.from({ length: SAMPLES }, () => new THREE.Vector3()), T = P.map(() => new THREE.Vector3()), U = P.map(() => new THREE.Vector3());
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), hint = new THREE.Vector3(), m = new THREE.Matrix4(), n = new THREE.Matrix4(), look = new THREE.Vector3();
  const frame = (s, out) => {
    const k = s * (SAMPLES - 1), i = Math.min(SAMPLES - 2, Math.floor(k)), t = k - i;
    z.lerpVectors(T[i], T[i + 1], t).normalize(); y.lerpVectors(U[i], U[i + 1], t); x.crossVectors(y, z).normalize(); y.crossVectors(z, x);
    out.makeBasis(x, y, z).setPosition(look.lerpVectors(P[i], P[i + 1], t));
    return out;
  };
  /** path(distance, point, up) writes the point and the preferred up vector; u: how far the neck has travelled. */
  function pose(path, u, time, { gaze = null, stretch = 1 } = {}) {
    const step = (LENGTH * scale * stretch) / (SAMPLES - 1);
    for (let i = 0; i < SAMPLES; i += 1) path(u - i * step, P[i], U[i]);
    for (let i = 0; i < SAMPLES; i += 1) T[i].subVectors(P[Math.max(0, i - 1)], P[Math.min(SAMPLES - 1, i + 1)]).normalize();
    for (let i = SAMPLES - 1; i >= 0; i -= 1) { // carry the frame from the tail so it never flips
      hint.copy(U[i]).addScaledVector(T[i], -U[i].dot(T[i])).normalize();
      if (i < SAMPLES - 1) { y.copy(U[i + 1]).addScaledVector(T[i], -U[i + 1].dot(T[i])).normalize(); U[i].lerpVectors(y, hint, 0.3).normalize(); } else U[i].copy(hint);
    }
    for (let i = 0; i < SAMPLES; i += 1) { P[i].toArray(data, i * 4); T[i].toArray(data, (SAMPLES + i) * 4); U[i].toArray(data, (SAMPLES * 2 + i) * 4); }
    spine.needsUpdate = true;
    frame(0, m);
    if (gaze) { // the head turns part of the way to what it is looking at
      hint.subVectors(gaze, P[0]).normalize();
      z.copy(T[0]).lerp(hint, 0.62).normalize(); y.copy(U[0]); x.crossVectors(y, z).normalize(); y.crossVectors(z, x);
      m.makeBasis(x, y, z).setPosition(P[0]);
    }
    head.matrix.copy(m).multiply(n.makeTranslation(0, 0.1 * scale, 0.34 * scale)).scale(x.setScalar(scale));
    frame(0.985, tail.matrix).scale(x.setScalar(scale * 0.95));
    for (const { s, side, mesh } of legs) {
      frame(s, m);
      const swing = Math.sin(time * 1.7 + s * 9 + side * 0.9) * 0.28;
      mesh.matrix.copy(m).multiply(n.makeRotationX(swing)).scale(x.set(side * scale, scale, scale));
      mesh.matrix.multiply(n.makeTranslation(girth(s) * 0.62, -0.12, 0));
    }
  }
  return { group, pose, length: LENGTH * scale, headAt: P[0], skin, solid };
}

/** Turns control points [x, y, z, upX, upY, upZ] into an arc-length path for pose(). Distances run past both ends in a straight line. */
export function trackOf(points, fine = 14) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal');
  const n = (points.length - 1) * fine, list = [], sum = [0];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n, k = Math.min(points.length - 2, Math.floor(t * (points.length - 1))), f = t * (points.length - 1) - k;
    const up = new THREE.Vector3(...points[k].slice(3)).lerp(new THREE.Vector3(...points[k + 1].slice(3)), f).normalize();
    list.push({ p: curve.getPoint(t), up });
    if (i) sum.push(sum[i - 1] + list[i].p.distanceTo(list[i - 1].p));
  }
  const total = sum[n];
  const path = (d, point, up) => {
    let a = 0, b = n;
    while (b - a > 1) { const c = (a + b) >> 1; if (sum[c] <= d) a = c; else b = c; }
    const f = (d - sum[a]) / (sum[b] - sum[a] || 1); // may leave 0..1 beyond the ends
    point.lerpVectors(list[a].p, list[b].p, f);
    up.lerpVectors(list[a].up, list[b].up, Math.min(1, Math.max(0, f))).normalize();
  };
  path.total = total;
  return path;
}
