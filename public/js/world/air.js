import * as THREE from 'three';
import { surfaceUniforms } from '../core/surface.js';
import { random } from '../core/util.js';
import { CENSER, FLOOR, TABLE } from './layout.js';

const corners = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 2, 0, -1, 2, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};
const instanced = (geometry, name, list, size) => geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), size));
const sprite = (geometry, options) => { const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...options })); m.frustumCulled = false; return m; };

/** Candle flames: [x, y, z, height]. */
export function createFlames(list) {
  const uniforms = { uClock: surfaceUniforms().uClock, uNoise: surfaceUniforms().uNoise, uSurge: { value: 1 } };
  const geometry = corners();
  instanced(geometry, 'spot', list, 4);
  const mesh = sprite(geometry, {
    uniforms, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 spot; uniform float uClock, uSurge; varying vec2 vUv; varying float vSeed;
      void main(){
        vSeed = fract(dot(spot.xyz, vec3(3.17, 1.31, 2.73))); vUv = position.xy;
        vec3 to = cameraPosition - spot.xyz, side = normalize(vec3(to.z, 0.0, -to.x));
        float tall = spot.w * (0.9 + 0.1 * sin(uClock * 11.0 + vSeed * 40.0)) * uSurge;
        float lean = (sin(uClock * 2.3 + vSeed * 17.0) + 0.5 * sin(uClock * 5.1 + vSeed * 9.0)) * 0.05 * position.y * position.y * spot.w;
        vec3 p = spot.xyz + side * (position.x * spot.w * 0.62 * sqrt(uSurge) + lean) + vec3(0.0, position.y * tall * 0.72 - spot.w * 0.2, 0.0) + normalize(to) * 0.02;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uClock; varying vec2 vUv; varying float vSeed;
      void main(){
        float y = vUv.y * 0.5, wob = (texture2D(uNoise, vec2(vSeed + vUv.x * 0.07, y * 0.35 - uClock * 0.55 + vSeed * 3.0)).r - 0.5) * 0.5 * y;
        float x = vUv.x + wob;
        float t = clamp((y - 0.12) / 0.8, 0.0, 1.0), wide = 0.42 * sqrt(t) * pow(1.0 - t, 0.62) * 1.75;
        float body = smoothstep(wide, wide * 0.35, abs(x)) * step(0.12, y) * smoothstep(1.0, 0.8, t);
        float core = smoothstep(wide * 0.62, 0.0, abs(x)) * smoothstep(0.75, 0.1, t);
        vec3 c = mix(vec3(1.0, 0.26, 0.03), vec3(1.0, 0.72, 0.28), core) * body * 3.4 + vec3(1.0, 0.86, 0.6) * core * core * 4.0;
        c = mix(c, vec3(0.1, 0.22, 1.0) * body * 0.8, smoothstep(0.16, 0.0, t));
        float r = length(vec2(vUv.x, (y - 0.42) * 1.5));
        c += vec3(1.0, 0.42, 0.12) * 0.13 * pow(max(0.0, 1.0 - r), 2.0);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  return { mesh, uniforms };
}

/** Incense smoke. sources: [x, y, z, radius, rise, count]. */
export function createSmoke(sources, seed = 5) {
  const rnd = random(seed), spot = [], look = [];
  for (const [x, y, z, radius, rise, count] of sources) for (let i = 0; i < count; i += 1) {
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * radius;
    spot.push([x + Math.sin(a) * r, y, z + Math.cos(a) * r, rise]); look.push([(i + rnd() * 0.5) / count, rnd(), radius]);
  }
  const uniforms = { uClock: surfaceUniforms().uClock, uNoise: surfaceUniforms().uNoise, uAmount: { value: 1 }, uTint: { value: new THREE.Color(0.30, 0.24, 0.20) } };
  const geometry = corners();
  instanced(geometry, 'spot', spot, 4); instanced(geometry, 'look', look, 3);
  const mesh = sprite(geometry, {
    uniforms,
    vertexShader: /* glsl */`
      attribute vec4 spot; attribute vec3 look; uniform float uClock; varying vec2 vUv; varying vec3 vLife;
      void main(){
        float life = fract(look.x + uClock * (0.055 + 0.02 * look.y));
        vUv = position.xy - vec2(0.0, 1.0); vLife = vec3(life, look.y, look.z);
        float size = (0.10 + 0.55 * look.z) * (0.45 + 2.3 * life) * (0.7 + spot.w * 0.12);
        vec3 p = spot.xyz + vec3(0.0, spot.w * (life * 0.55 + life * life * 0.45), 0.0);
        p.xz += vec2(sin(life * 7.0 + look.y * 6.3 + uClock * 0.23), cos(life * 6.0 + look.y * 9.0 + uClock * 0.19)) * life * spot.w * 0.09 + vec2(0.55, 0.12) * life * life * spot.w * 0.25;
        float a = look.y * 6.28 + life * (look.y - 0.5) * 3.0, c = cos(a), s = sin(a);
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec2 q = mat2(c, s, -s, c) * vUv * size;
        gl_Position = projectionMatrix * viewMatrix * vec4(p + right * q.x + up * q.y, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uAmount; uniform vec3 uTint; varying vec2 vUv; varying vec3 vLife;
      void main(){
        float n = texture2D(uNoise, vUv * 0.16 + vLife.y * 7.0).r * 0.65 + texture2D(uNoise, vUv * 0.41 + vLife.y * 3.0).g * 0.35;
        float a = smoothstep(1.0, 0.1, length(vUv)) * smoothstep(0.34 + vLife.x * 0.12, 0.86, n);
        a *= smoothstep(0.0, 0.1, vLife.x) * pow(1.0 - vLife.x, 1.3) * 0.62 * uAmount;
        gl_FragColor = vec4(uTint, a);
      }`,
  });
  return { mesh, uniforms };
}

/** Gold motes that fill a box around the camera and never run out. */
export function createMotes(count = 420, box = 9) {
  const rnd = random(9), pos = new Float32Array(count * 3).map(() => rnd());
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const uniforms = { uClock: surfaceUniforms().uClock, uBox: { value: box }, uGlow: { value: 1 }, uPixel: { value: 700 }, uRise: { value: 0.05 } };
  const mesh = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uClock, uBox, uPixel, uRise, uGlow; varying float vA;
      void main(){
        vec3 p = position * uBox + vec3(sin(uClock * 0.21 + position.y * 40.0) * 0.5, uClock * uRise * (0.4 + position.x), cos(uClock * 0.17 + position.x * 40.0) * 0.5);
        p = mod(p - cameraPosition, uBox) - uBox * 0.5;
        float d = length(p);
        vec4 v = viewMatrix * vec4(p + cameraPosition, 1.0);
        gl_Position = projectionMatrix * v;
        gl_PointSize = clamp(uPixel * (0.006 + 0.008 * position.z) / max(0.2, -v.z), 1.0, 22.0);
        vA = smoothstep(uBox * 0.5, uBox * 0.25, d) * smoothstep(0.3, 1.0, d) * (0.45 + 0.55 * sin(uClock * (0.7 + position.z) + position.x * 90.0)) * uGlow;
      }`,
    fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.66, 0.26) * max(0.0, vA) * pow(max(0.0, 1.0 - d), 1.6) * 1.5, 1.0); }',
  }));
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

/** Beam of light between two rings, brightest at the top. */
export function createBeam({ top = 1.3, bottom = 2.4, height = 7, color = [1, 0.72, 0.36] } = {}) {
  const uniforms = { uClock: surfaceUniforms().uClock, uNoise: surfaceUniforms().uNoise, uPower: { value: 0.1 }, uColor: { value: new THREE.Color(...color) } };
  const mesh = sprite(new THREE.CylinderGeometry(top, bottom, height, 48, 1, true).translate(0, -height / 2, 0), {
    uniforms, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -v.xyz; gl_Position = projectionMatrix * v; }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uClock, uPower; uniform vec3 uColor; varying vec2 vUv; varying vec3 vN, vV;
      void main(){
        float rim = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
        float streak = 0.35 + 1.1 * texture2D(uNoise, vec2(vUv.x * 2.0 + uClock * 0.006, 0.3 + uClock * 0.004)).g * texture2D(uNoise, vec2(vUv.x * 5.0 - uClock * 0.01, 0.7)).r * 1.7;
        gl_FragColor = vec4(uColor * uPower * rim * streak * pow(clamp(vUv.y, 0.0, 1.0), 1.4) * smoothstep(1.0, 0.94, vUv.y), 1.0);
      }`,
  });
  return { mesh, uniforms };
}

export const CANDLES = [
  ...[-1.38, 1.38].map((x) => [x, FLOOR + 1.7, TABLE.z + 0.08, 0.17]),
  ...[-2.95, 2.95].map((x) => [x, FLOOR + 2.27, -5.0, 0.24]),
];
export const SMOKES = [[0, 1.75, CENSER.z, 0.62, 5.2, 46], [0, FLOOR + 1.86, TABLE.z, 0.05, 2.6, 14]];
