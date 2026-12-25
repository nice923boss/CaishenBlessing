import * as THREE from 'three';
import { surfaceUniforms } from '../core/surface.js';

export const MOON_AT = new THREE.Vector3(-0.42, 0.74, 0.52).normalize();

/** Night sky painted by a shader: stars, moon, drifting cloud bands, layered mountains with village lights. */
export function createSky({ moon = MOON_AT, moonSize = 0.045, gold = 0, mountains = 1 } = {}) {
  const uniforms = {
    uNoise: surfaceUniforms().uNoise, uTime: { value: 0 }, uMoon: { value: moon.clone() }, uMoonSize: { value: moonSize }, uGold: { value: gold }, uMountains: { value: mountains }, uDim: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime, uMoonSize, uGold, uMountains, uDim; uniform vec3 uMoon; varying vec3 vDir;
      float hash(vec3 p){ p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
      float fbm(vec2 p){ return texture2D(uNoise, p).r * 0.55 + texture2D(uNoise, p * 2.3 + 0.37).g * 0.3 + texture2D(uNoise, p * 5.1 + 0.71).r * 0.15; }
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y, up = max(h, 0.0), a = atan(d.x, -d.z) / 6.2831853;
        vec3 zenith = mix(vec3(0.0035, 0.008, 0.026), vec3(0.018, 0.011, 0.03), uGold), low = mix(vec3(0.030, 0.045, 0.085), vec3(0.42, 0.17, 0.045), uGold);
        vec3 c = mix(low, zenith, pow(clamp(up * 1.5, 0.0, 1.0), 0.55)) + vec3(0.10, 0.045, 0.018) * exp(-up * 9.0) * (1.0 + uGold);
        // stars: one per cell of a cube around the viewer
        for (int k = 0; k < 2; k++) {
          float n = k == 0 ? 70.0 : 130.0;
          vec3 q = d * n, cell = floor(q), at = fract(q) - 0.5;
          float r = hash(cell + float(k) * 7.0);
          if (r > 0.965) { vec3 o = vec3(hash(cell + 1.3), hash(cell + 2.7), hash(cell + 4.1)) - 0.5;
            float s = exp(-dot(at - o * 0.6, at - o * 0.6) * 150.0), tw = 0.65 + 0.35 * sin(uTime * (1.0 + 3.0 * o.x) + r * 900.0);
            c += mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.82, 0.6), step(0.3, o.y)) * s * tw * (k == 0 ? 1.5 : 0.7) * smoothstep(0.02, 0.3, h) * (1.0 - uGold * 0.4); }
        }
        // moon with maria and a halo
        float m = distance(d, uMoon);
        vec3 side = normalize(cross(uMoon, vec3(0.0, 1.0, 0.0))); vec2 mq = vec2(dot(d, side), dot(d, cross(side, uMoon))) / uMoonSize;
        float disc = 1.0 - smoothstep(uMoonSize * 0.985, uMoonSize * 1.015, m);
        c = mix(c, vec3(1.0, 0.95, 0.84) * (1.55 - 0.75 * smoothstep(0.42, 0.7, fbm(mq * 0.16 + 0.2))) * (1.0 - 0.25 * dot(mq, mq)), disc);
        c += vec3(0.62, 0.72, 1.0) * (0.09 * exp(-m * 6.0) + 0.24 * exp(-(m - uMoonSize) * 26.0)) * (1.0 - disc);
        // cloud bands
        vec2 cp = d.xz / (up + 0.16) * 0.085 + uTime * vec2(0.0011, 0.0004);
        float cl = smoothstep(0.47, 0.76, fbm(cp)) * smoothstep(0.015, 0.2, h) * 0.75;
        float edge = smoothstep(0.47, 0.76, fbm(cp + normalize(uMoon.xz - d.xz + 1e-4) * 0.008));
        c = mix(c, mix(vec3(0.035, 0.05, 0.085), vec3(0.30, 0.13, 0.05), uGold) + (vec3(0.34, 0.42, 0.6) * exp(-m * 2.4) + vec3(0.05)) * max(0.0, cl - edge + 0.34), cl);
        // mountains, far to near
        if (uMountains > 0.5 && h < 0.2) for (int k = 0; k < 3; k++) {
          float f = float(k), x = a * (4.0 + 2.0 * f) + f * 0.37;
          float top = 0.105 - 0.03 * f + (textureLod(uNoise, vec2(x * 0.5, 0.13 + f * 0.21), 0.0).r - 0.5) * (0.17 - 0.03 * f) + (textureLod(uNoise, vec2(x * 2.5, 0.61 + f * 0.1), 0.0).g - 0.5) * 0.035;
          float in_ = smoothstep(0.0, 0.0022, top - h);
          vec3 rock = mix(vec3(0.030, 0.045, 0.078), vec3(0.007, 0.012, 0.022), f / 2.0) + vec3(0.02, 0.03, 0.05) * smoothstep(0.05, 0.0, top - h) ;
          rock = mix(rock, vec3(0.066, 0.076, 0.108), smoothstep(0.075, -0.012, h)); // the mist of world/outside.js
          c = mix(c, rock, in_);
          if (k == 2) { vec2 v = vec2(a * 900.0, h * 420.0); vec2 id = floor(v); float r = hash(vec3(id, 3.0)); c += in_ * vec3(1.0, 0.55, 0.2) * step(0.975, r) * exp(-dot(fract(v) - 0.5, fract(v) - 0.5) * 22.0) * smoothstep(0.03, 0.0, h) * 1.3; }
        }
        gl_FragColor = vec4(c * uDim, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), material);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, uniforms };
}
