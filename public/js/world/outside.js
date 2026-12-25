import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaceUniforms } from '../core/surface.js';
import { random } from '../core/util.js';
import { MOON_AT } from './sky.js';

const MIST = 'vec3(0.066, 0.076, 0.108)';

/** Land around the temple: moonlit ground with a lamp-lit road, forest canopies, mist toward the mountains. */
export function createOutside() {
  const group = new THREE.Group(), uniforms = { uNoise: surfaceUniforms().uNoise };
  const ground = new THREE.Mesh(new THREE.RingGeometry(0.1, 620, 64, 6).rotateX(-Math.PI / 2).translate(0, -0.12, 12), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec3 vP;
      void main(){
        float n = texture2D(uNoise, vP.xz * 0.021).r, m = texture2D(uNoise, vP.xz * 0.13).g;
        vec3 c = mix(vec3(0.006, 0.013, 0.013), vec3(0.016, 0.030, 0.030), n) * (0.6 + 0.8 * m);
        float road = smoothstep(3.6, 2.6, abs(vP.x - sin((vP.z - 34.0) * 0.045) * 6.0 * smoothstep(34.0, 60.0, vP.z))) * step(33.0, vP.z);
        c = mix(c, vec3(0.075, 0.052, 0.035) * (0.6 + 0.6 * m), road);
        float d = length(vP.xz - vec2(0.0, 12.0));
        gl_FragColor = vec4(mix(c, ${MIST}, 1.0 - exp(-max(0.0, d - 22.0) * 0.0105)), 1.0);
      }`,
  }));
  const ball = new THREE.IcosahedronGeometry(1, 3); ball.deleteAttribute('uv'); ball.deleteAttribute('normal');
  const crown = mergeVertices(ball), p = crown.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) { v.fromBufferAttribute(p, i); v.multiplyScalar(0.88 + 0.12 * Math.sin(v.x * 6 + v.z * 4) * Math.cos(v.y * 5 + v.x * 3) + 0.05 * Math.sin(v.y * 13 + v.z * 11)); p.setXYZ(i, v.x, v.y * 0.92, v.z); }
  crown.computeVertexNormals();
  const count = 620, forest = new THREE.InstancedMesh(crown, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uMoon: { value: MOON_AT } },
    vertexShader: 'varying vec3 vP, vN; varying float vT; void main(){ vec4 w = instanceMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); vT = fract(instanceMatrix[3].x * 7.13 + instanceMatrix[3].z * 3.7); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec3 uMoon; varying vec3 vP, vN; varying float vT;
      float foliage(vec3 w, float k){ return texture2D(uNoise, vP.xy * k + vT).g * w.z + texture2D(uNoise, vP.zy * k + vT).g * w.x + texture2D(uNoise, vP.xz * k + vT).g * w.y; }
      void main(){
        vec3 n = normalize(vN), w = abs(n); w /= w.x + w.y + w.z;
        float big = foliage(w, 0.42), fine = foliage(w, 1.7);
        if (dot(n, normalize(cameraPosition - vP)) < (0.72 - fine) * 0.95) discard; // ragged, leafy outline
        float leaf = 0.25 + 0.95 * smoothstep(0.36, 0.64, big * 0.4 + fine * 0.6);
        vec3 c = mix(vec3(0.018, 0.040, 0.030), vec3(0.034, 0.050, 0.026), vT) * (0.35 + 0.35 * n.y + 1.5 * max(0.0, dot(n, uMoon))) * (0.12 + leaf);
        vec3 toTemple = vec3(0.0, 4.0, 12.0) - vP; float r = dot(toTemple, toTemple);
        c += vec3(1.0, 0.45, 0.16) * leaf * max(0.0, dot(n, normalize(toTemple))) * 11.0 / r;
        float d = length(vP.xz - vec2(0.0, 12.0));
        gl_FragColor = vec4(mix(c, ${MIST}, (1.0 - exp(-max(0.0, d - 22.0) * 0.0105)) * (1.0 - 0.3 * smoothstep(0.0, 9.0, vP.y))), 1.0);
      }`,
  }), count);
  const rnd = random(21), dummy = new THREE.Object3D();
  for (let i = 0; i < count;) {
    const a = rnd() * 6.283, r = 17 + 150 * rnd() ** 1.7, x = Math.sin(a) * r * 1.1, z = 11 + Math.cos(a) * (r + 12);
    const road = z > 30 && Math.abs(x - Math.sin((z - 34) * 0.045) * 6 * Math.min(1, Math.max(0, (z - 34) / 26))) < 6.5;
    if (road || (Math.abs(x) < 15.5 && z > -14 && z < 38)) continue;
    const s = 1.5 + 1.9 * rnd();
    dummy.position.set(x, s * 0.72, z); dummy.scale.set(s, s * (0.95 + 0.6 * rnd()), s); dummy.rotation.y = rnd() * 6; dummy.updateMatrix();
    forest.setMatrixAt(i, dummy.matrix); i += 1;
  }
  group.add(ground, forest);
  return { group };
}
