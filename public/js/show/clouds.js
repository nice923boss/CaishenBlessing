import * as THREE from 'three';
import { surfaceUniforms } from '../core/surface.js';
import { TAU, clamp, random } from '../core/util.js';

/** Tiling billows made of round bumps (inverted cell noise): r = height, g/b = slope, a = fine puffs. */
function billowTexture(size = 256) {
  const rnd = random(21);
  const cells = (n) => {
    const p = Array.from({ length: n * n }, () => [rnd(), rnd(), 0.75 + 0.5 * rnd()]);
    return (x, y) => {
      const u = x * n, v = y * n, i = Math.floor(u), j = Math.floor(v);
      let best = 9;
      for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) {
        const q = p[((i + a + n) % n) + n * ((j + b + n) % n)], dx = i + a + q[0] - u, dy = j + b + q[1] - v;
        best = Math.min(best, Math.sqrt(dx * dx + dy * dy) * q[2]);
      }
      return Math.sqrt(clamp(1 - best * best * 1.1));
    };
  };
  const [a, b, c, d] = [5, 11, 23, 47].map(cells), h = new Float32Array(size * size), fine = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const u = x / size, v = y / size, i = x + y * size, w = 0.012 * Math.sin(v * TAU * 3 + 2 * Math.sin(u * TAU * 2));
    const s = a((u + w + 1) % 1, v), m = b(u, (v + w + 1) % 1), k = c(u, v);
    h[i] = s * 0.6 + m * 0.28 * (0.4 + 0.6 * s) + k * 0.12 * (0.4 + 0.6 * m);
    fine[i] = k * 0.6 + d(u, v) * 0.4;
  }
  const data = new Uint16Array(size * size * 4), half = THREE.DataUtils.toHalfFloat, at = (x, y) => h[((x + size) % size) + size * ((y + size) % size)];
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const i = x + y * size;
    data.set([half(h[i]), half((at(x + 1, y) - at(x - 1, y)) * size * 0.5), half((at(x, y + 1) - at(x, y - 1)) * size * 0.5), half(fine[i])], i * 4);
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.HalfFloatType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

let billows = null;
const LIGHT = /* glsl */`
  uniform vec3 uMoonDir, uGlowAt, uGlow, uFog; uniform vec4 uBurst[3]; uniform vec3 uBurstColor[3]; uniform float uFar;
  /** Light on a cloud: moon from one side, gold from the God of Wealth, bursts of fireworks. thick: 0 thin edge .. 1 dense. */
  vec3 cloudLight(vec3 at, vec3 n, vec3 v, float open, float thick){
    vec3 c = mix(vec3(0.006, 0.008, 0.024), vec3(0.046, 0.054, 0.105), open);
    float moon = clamp(dot(n, uMoonDir) * 0.62 + 0.38, 0.0, 1.0);
    c += vec3(0.20, 0.27, 0.46) * moon * moon * (0.25 + 0.75 * open);
    vec3 to = uGlowAt - at; float d = length(to); to /= d;
    float lit = clamp(dot(n, to) * 0.6 + 0.4, 0.0, 1.0), through = pow(clamp(dot(-v, to), 0.0, 1.0), 3.0) * (1.0 - thick * 0.6);
    c += uGlow * (lit * lit * (0.3 + 0.7 * open) + through * 0.8) / (1.0 + d * d * 0.00006);
    for (int i = 0; i < 3; i++) { vec3 b = uBurst[i].xyz - at; float q = dot(b, b); c += uBurstColor[i] * uBurst[i].w * (0.35 + 0.65 * clamp(dot(n, b / sqrt(q)), 0.0, 1.0)) * open / (1.0 + q * 0.00035); }
    return c;
  }
  vec3 veil(vec3 c, float d){ return mix(uFog, c, exp(-pow(d / uFar, 1.5))); }`;

/** A sea of clouds under the camera, plus soft puffs that stand out of it. */
export function createCloudSea({ glowAt, puffs = [] }) {
  billows ??= billowTexture();
  const shared = {
    uBillow: { value: billows }, uNoise: surfaceUniforms().uNoise, uTime: { value: 0 }, uAt: { value: new THREE.Vector2() }, uHeight: { value: 13 }, uSoft: { value: 0.9 }, uFloor: { value: -200 },
    uMoonDir: { value: new THREE.Vector3(-0.42, 0.74, 0.52).normalize() }, uGlowAt: { value: glowAt.clone() }, uGlow: { value: new THREE.Color(0, 0, 0) }, uFog: { value: new THREE.Color(0.1, 0.08, 0.1) }, uFar: { value: 520 },
    uBurst: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uBurstColor: { value: [0, 1, 2].map(() => new THREE.Color(0, 0, 0)) },
  };
  // a disc of rings, finer near the camera
  const rings = 190, around = 220, pos = [], idx = [];
  for (let i = 0; i <= rings; i += 1) { const r = 1.5 * (1500 / 1.5) ** (i / rings); for (let k = 0; k <= around; k += 1) { const a = (k / around) * TAU; pos.push(Math.sin(a) * r, 0, Math.cos(a) * r); } }
  for (let i = 0; i < rings; i += 1) for (let k = 0; k < around; k += 1) { const a = i * (around + 1) + k, b = a + around + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const WAVE = /* glsl */`
    uniform sampler2D uBillow; uniform float uTime, uHeight;
    vec4 layer(vec2 p, float size, vec2 drift, float k){ vec4 t = texture2D(uBillow, p / size + drift * uTime); return vec4(t.r, t.gb / size, t.a) * vec4(k); }
    vec4 seaAt(vec2 p){ return layer(p, 330.0, vec2(0.0016, 0.0009), 1.0) + layer(p.yx + 71.0, 118.0, vec2(-0.003, 0.0021), 0.52).xzyw; }`;
  const sea = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: /* glsl */`
      uniform vec2 uAt; varying vec3 vAt; varying float vH; ${WAVE}
      void main(){
        vec3 p = position; p.xz += uAt; vec4 s = seaAt(p.xz); vH = s.r;
        p.y += (s.r - 1.1) * uHeight; vAt = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vAt; varying float vH; ${WAVE} ${LIGHT}
      void main(){
        vec4 s = seaAt(vAt.xz);
        vec4 f = layer(vAt.xz + 13.0, 41.0, vec2(0.006, -0.004), 0.16);
        vec3 to = vAt - cameraPosition; float d = length(to), near = exp(-d * 0.006);
        vec2 slope = (s.gb + f.gb * near) * uHeight * 1.15;
        vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y)), v = -to / d;
        float open = smoothstep(0.55, 1.42, s.r + (f.r - 0.08) * near);
        vec3 c = cloudLight(vAt, n, v, open, 0.8);
        float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
        c += (vec3(0.05, 0.065, 0.11) + uGlow * 0.10 / (1.0 + dot(uGlowAt - vAt, uGlowAt - vAt) * 0.00005)) * rim * open;
        gl_FragColor = vec4(veil(c, d), 1.0);
      }`,
  }));
  sea.frustumCulled = false; sea.renderOrder = -1;

  // puffs: [x, y, z, size]; camera-facing, shaded as if they were round
  const q = new THREE.InstancedBufferGeometry();
  q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
  q.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(puffs.flat()), 4)); q.instanceCount = puffs.length;
  const soft = new THREE.Mesh(q, new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec4 spot; uniform float uTime; varying vec2 vUv; varying vec3 vAt, vRight, vUp; varying float vSeed;
      void main(){
        vRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vSeed = fract(spot.x * 0.137 + spot.z * 0.071); vUv = position.xy;
        vec3 p = spot.xyz + vec3(sin(uTime * 0.05 + vSeed * 9.0) * spot.w * 0.15, 0.0, 0.0) + (vRight * position.x * 1.5 + vUp * position.y) * spot.w; vAt = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uBillow, uNoise; uniform float uTime, uSoft, uFloor; varying vec2 vUv; varying vec3 vAt, vRight, vUp; varying float vSeed; ${LIGHT}
      void main(){
        vec2 p = vUv * vec2(0.27, 0.18) + vSeed * vec2(3.1, 7.7) + uTime * 0.0022;
        vec4 t = texture2D(uBillow, p) * 0.7 + texture2D(uBillow, p.yx * 2.6 + 0.3).rbga * vec4(0.3, 0.12, 0.12, 0.3);
        float r = length(vUv * vec2(1.0, vUv.y > 0.0 ? 1.0 : 1.25)), a = smoothstep(1.05, 0.3, r + (0.62 - t.r) * 0.85) * smoothstep(1.0, 0.5, max(length(vUv), abs(vUv.x)));
        vec3 to = vAt - cameraPosition; float d = length(to); vec3 v = -to / d;
        a *= smoothstep(4.0, 34.0, d) * uSoft * smoothstep(uFloor, uFloor + 9.0, vAt.y);
        if (a < 0.004) discard;
        vec2 e = vUv * 0.75 - t.gb * 0.07;
        vec3 n = normalize(vRight * e.x + vUp * (e.y + 0.18) + v * sqrt(max(0.05, 1.0 - dot(e, e))));
        gl_FragColor = vec4(veil(cloudLight(vAt, n, v, 0.35 + 0.65 * smoothstep(-0.7, 0.6, vUv.y + (t.r - 0.6)), a), d), a);
      }`,
  }));
  soft.frustumCulled = false; soft.renderOrder = 3;
  const group = new THREE.Group(); group.add(sea, soft);
  return { group, sea, soft, uniforms: shared };
}
