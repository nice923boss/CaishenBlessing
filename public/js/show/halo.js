import * as THREE from 'three';
import * as C from '../core/palette.js';
import { glyphSolid, join, painted, place } from '../core/build.js';
import { surface, surfaceUniforms } from '../core/surface.js';
import { TAU, backOut, clamp, smooth } from '../core/util.js';
import { SCROLL } from '../text.js';
import { coinGeometry } from './coins.js';

const PALE = [...C.hex(0xffdf9a), 1, 0.2, 0.25], RED = [...C.hex(0xb3140c), 0.25, 0.3, 0.12], BLUE = [...C.hex(0x12507a), 0.3, 0.3, 0.1];
const spoke = (i, n, r, extra = place()) => place(0, 0, 0, 0, 0, (-i / n) * TAU).multiply(place(0, r, 0)).multiply(extra);
const around = (n, make) => Array.from({ length: n }, (_, i) => make(i)).flat();

/** A four-sided blade pointing up, ridge toward the viewer. */
function blade(width, length, thick) {
  const g = new THREE.BufferGeometry(), v = [[-width, 0, 0], [0, 0, thick], [width, 0, 0], [0, 0, -thick], [0, length, 0], [0, -length * 0.12, 0]];
  const f = [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [1, 0, 5], [2, 1, 5], [3, 2, 5], [0, 3, 5]];
  g.setAttribute('position', new THREE.Float32BufferAttribute(f.flat().flatMap((i) => v[i]), 3));
  g.computeVertexNormals();
  return g;
}
/** A curling flame, about 1 tall. */
function flame(depth) {
  const s = new THREE.Shape();
  s.moveTo(-0.3, 0); s.bezierCurveTo(-0.52, 0.34, -0.16, 0.5, -0.24, 0.8); s.bezierCurveTo(-0.02, 0.72, 0.02, 0.62, 0.04, 0.5);
  s.bezierCurveTo(0.12, 0.74, 0.02, 0.98, 0.2, 1.22); s.bezierCurveTo(0.26, 0.86, 0.56, 0.56, 0.3, 0); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -depth / 2);
}
const ringOf = (r, tube, paint, n = 120) => painted(new THREE.TorusGeometry(r, tube, 10, n), paint);
const band = (inner, outer, depth, paint) => {
  const s = new THREE.Shape(); s.absarc(0, 0, outer, 0, TAU); const h = new THREE.Path(); h.absarc(0, 0, inner, 0, TAU, true); s.holes = [h];
  return painted(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 90 }).translate(0, 0, -depth / 2), paint);
};

/** Wheels of gold behind the God of Wealth, in metres, facing +Z. They unfold with `open` and turn against each other. */
export function createHalo() {
  const uniforms = { uHot: { value: 0 }, uTime: { value: 0 } };
  const material = surface({
    uniforms, key: 'halo', envMapIntensity: 1.5, detail: 0.4, relief: 0.4,
    fragment: { head: 'uniform float uHot, uTime;', paint: /* glsl */`{
      float r = length(vObj.xy), a = atan(vObj.x, vObj.y);
      float run = 0.5 + 0.5 * sin(a * 3.0 - uTime * 2.6 + r * 0.12);
      glowAdd = vColor.rgb * uHot * (0.32 + 0.9 * run * run * run); }` },
  });
  const wheels = [
    // [geometry, turning speed, depth, order of unfolding]
    [join([
      ringOf(15.2, 0.5, PALE), ringOf(18.6, 0.34, C.GOLD), band(15.4, 18.5, 0.5, RED),
      ...around(48, (i) => painted(new THREE.SphereGeometry(i % 4 ? 0.42 : 0.8, 12, 8), i % 4 ? PALE : [...C.hex(0x1aa06a), 0.2, 0.15, 0.9], spoke(i, 48, 16.95, place(0, 0, 0.35)))),
    ]), 0.16, 0, 0],
    [join([
      ringOf(20.4, 0.3, PALE), ringOf(27.4, 0.5, C.GOLD), band(20.5, 27.3, 0.5, BLUE),
      ...around(12, (i) => [
        painted(glyphSolid(SCROLL[i % 4], 0.14, 0.02), PALE, spoke(i, 12, 23.9, place(0, 0, 0.35, 0, 0, 0, [4.6, 4.6, 5]))),
        painted(new THREE.TorusGeometry(2.9, 0.16, 8, 40), C.GOLD, spoke(i, 12, 23.9, place(0, 0, 0.3))),
        painted(new THREE.OctahedronGeometry(0.85), [...C.hex(0xff3a24), 0.2, 0.1, 1.2], spoke(i + 0.5, 12, 23.9, place(0, 0, 0.4, 0, 0, 0, [0.7, 1.7, 0.6]))),
      ]),
    ]), -0.11, -1.4, 1],
    [join([
      ...around(24, (i) => painted(blade(1.15, i % 2 ? 9 : 14.5, 0.7), i % 2 ? C.OLD_GOLD : PALE, spoke(i, 24, 28.4))),
      ...around(48, (i) => painted(blade(0.34, 7.5, 0.3), C.GOLD, spoke(i + 0.5, 48, 28.2))),
      ringOf(28.4, 0.42, C.GOLD),
    ]), 0.07, -2.6, 2],
    [join(around(8, (i) => { const g = coinGeometry(), m = spoke(i + 0.5, 8, 40.5, place(0, 0, 0, 0, 0, 0, 3.7)); g.applyMatrix4(m); return [g, painted(new THREE.TorusGeometry(4.3, 0.22, 8, 48), PALE, spoke(i + 0.5, 8, 40.5))]; })), -0.09, -1.6, 3],
    [join([
      ...around(32, (i) => painted(flame(0.3), (x, y) => { const k = clamp(y / 1.2); return [...C.hex(0xff9a20).map((v, j) => v * (1 - k) + C.hex(0xff3512)[j] * k), 0.6, 0.28, 0.35 + 0.5 * k]; }, spoke(i, 32, 47.2, place(0, 0, 0, 0, i % 2 ? Math.PI : 0, 0, [6.6, i % 2 ? 6.6 : 9.4, 3.4])))),
      ringOf(46.6, 0.7, PALE), ringOf(45.0, 0.22, C.GOLD),
    ]), 0.045, -3.4, 4],
  ];
  const group = new THREE.Group();
  const meshes = wheels.map(([g, speed, z, order]) => { const m = new THREE.Mesh(g, material); m.position.z = z; group.add(m); return { m, speed, order }; });

  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...uniforms, uNoise: surfaceUniforms().uNoise, uPower: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform float uTime, uPower; uniform sampler2D uNoise; varying vec2 vUv;
      void main(){
        float r = length(vUv), a = atan(vUv.x, vUv.y) / 6.2831853;
        float rays = texture2D(uNoise, vec2(a * 4.0 + uTime * 0.008, 0.31)).r * texture2D(uNoise, vec2(a * 7.0 - uTime * 0.011, 0.77)).g * 2.6;
        float fall = pow(max(0.0, 1.0 - r), 2.0);
        vec3 c = vec3(1.0, 0.62, 0.22) * fall * (0.30 + 1.1 * rays * smoothstep(0.1, 0.5, r)) + vec3(1.0, 0.85, 0.55) * exp(-r * r * 34.0) * 1.1;
        gl_FragColor = vec4(c * uPower, 1.0);
      }`,
  }));
  glow.scale.setScalar(150); glow.position.z = -6; glow.renderOrder = 1; group.add(glow);

  /** open: seconds since the wheels began to unfold. */
  function update(time, open, hot = 0.6) {
    uniforms.uTime.value = time; uniforms.uHot.value = hot;
    for (const { m, speed, order } of meshes) {
      const k = clamp((open - order * 0.16) / 0.85), size = k <= 0 ? 0.001 : backOut(k, 1.1);
      m.visible = k > 0;
      m.scale.set(size, size, 1);
      m.rotation.z = time * speed * 2 + Math.sign(speed) * (1 - k) ** 2 * 2.4;
    }
    glow.material.uniforms.uPower.value = smooth(0, 1.2, open) * (0.75 + 0.7 * Math.exp(-Math.max(0, open - 0.6) * 1.1));
    glow.visible = open > 0;
  }
  return { group, update, uniforms };
}
