import * as THREE from 'three';
import { surfaceUniforms } from '../core/surface.js';
import { clamp, smooth } from '../core/util.js';
import { CENSER, OFFER, STEPS, groundAt } from './layout.js';

const GAP = 6.55 / 6; // same step as the clouds woven into the carpet, so that marks fall between them
const MARKS = 11, NEAR = 1.3, FAR = 9.5;
const CARPET = 0.042;
const lift = (x, z) => groundAt(x, z) + (Math.abs(x) < 1.2 && z < 5.6 ? CARPET : 0.014);

/** Way points [x, z] from here to the coin box, passing the censer on the nearer side. */
export function routeFrom(x, z) {
  const list = [];
  if (z > CENSER.z) list.push([x < 0 ? -2.4 : 2.4, CENSER.z + 0.6]);
  if (z > 11.4) list.push([0, 10.4]);
  if (z > 5.6) list.push([0, 5.2]);
  return [...list, [OFFER.x, OFFER.z]];
}

/** Faint gold clouds on the ground that lead to the coin box while the visitor walks, and one line of text before it. */
export function createGuide(hint) {
  const group = new THREE.Group();
  const spot = new Float32Array(MARKS * 4), show = new Float32Array(MARKS * 2);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, -1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const spots = new THREE.InstancedBufferAttribute(spot, 4), shows = new THREE.InstancedBufferAttribute(show, 2);
  g.setAttribute('spot', spots); g.setAttribute('show', shows); g.instanceCount = MARKS;
  const common = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
  const marks = new THREE.Mesh(g, new THREE.ShaderMaterial({
    ...common, uniforms: { uClock: surfaceUniforms().uClock, uNoise: surfaceUniforms().uNoise },
    vertexShader: /* glsl */`
      attribute vec4 spot; attribute vec2 show; varying vec2 vUv, vShow; varying vec3 vAt;
      void main(){
        vUv = position.xz * vec2(1.0, -1.0); vShow = show; float s = sin(spot.w), c = cos(spot.w);
        vec3 p = spot.xyz + vec3(c * position.x + s * position.z, 0.0, -s * position.x + c * position.z) * 0.24; vAt = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uClock; varying vec2 vUv, vShow; varying vec3 vAt;
      float ring(vec2 p, float r){ return abs(length(p) - r); }
      void main(){ // the head of a ruyi: three curls that point the way
        vec2 p = vec2(abs(vUv.x), vUv.y);
        float d = min(ring(p - vec2(0.0, 0.22), 0.30) + step(p.y, 0.18) * 0.35, ring(p - vec2(0.36, -0.16), 0.24) + step(p.y, -0.34) * step(p.x, 0.3) * 0.3);
        d = min(d, abs(p.x * 0.75 + p.y + 0.42 - 0.04) + step(0.34, p.x) + step(p.y, -0.75));
        float line = smoothstep(0.075, 0.02, d), haze = pow(max(0.0, 1.0 - length(vUv)), 2.0);
        float drift = 0.55 + 0.9 * texture2D(uNoise, vAt.xz * 0.21 + uClock * 0.012).g;
        float pulse = pow(max(0.0, 0.5 + 0.5 * cos(vShow.y * 1.1 - uClock * 2.4)), 3.0); // runs toward the coin box
        gl_FragColor = vec4(vec3(1.0, 0.66, 0.26) * (line * 0.34 + haze * 0.085) * drift * (0.4 + 0.9 * pulse) * vShow.x, 1.0);
      }`,
  }));
  marks.frustumCulled = false;

  // the line of text lies on the floor in front of the coin box
  const canvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 128 }), pen = canvas.getContext('2d');
  const write = () => { pen.clearRect(0, 0, 1024, 128); pen.fillStyle = '#fff'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = '600 62px "Noto Serif TC", serif'; pen.fillText(hint, 512, 66, 1000); };
  write();
  const texture = new THREE.CanvasTexture(canvas); texture.anisotropy = 8;
  document.fonts?.load('600 62px "Noto Serif TC"', hint).then(() => { write(); texture.needsUpdate = true; }).catch(() => {});
  const words = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    ...common, uniforms: { uMap: { value: texture }, uShow: { value: 0 }, uClock: surfaceUniforms().uClock },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D uMap; uniform float uShow, uClock; varying vec2 vUv; void main(){ float sweep = 0.75 + 0.25 * sin(vUv.x * 5.0 - uClock * 1.3); gl_FragColor = vec4(vec3(1.0, 0.7, 0.32) * texture2D(uMap, vUv).a * uShow * sweep, 1.0); }',
  }));
  words.frustumCulled = false;
  group.add(marks, words); group.renderOrder = 1;

  const live = Array.from({ length: MARKS }, () => ({ id: null, x: 0, z: 0, yaw: 0, level: 0 }));
  let awake = 0, text = 0;
  /** at: where the visitor stands; speed in m/s; on: whether guidance is wanted at all. */
  function update(dt, at, speed, on) {
    awake = clamp(awake + (on && speed > 0.4 ? dt * 1.1 : -dt * 0.42)); // slower to leave than to come
    // walk the route once, end to start, so that marks keep their places on the ground
    const line = [[at.x, at.z], ...routeFrom(at.x, at.z)], legs = line.slice(1).map((p, i) => [line[i], p, Math.hypot(p[0] - line[i][0], p[1] - line[i][1])]);
    const total = legs.reduce((sum, [, , d]) => sum + d, 0), first = Math.floor((total - NEAR) / GAP), wanted = new Map();
    for (let n = first; n > first - MARKS && n * GAP > 0.9; n -= 1) {
      let s = total - n * GAP; // metres from the visitor
      const ahead = s;
      for (const [a, b, d] of legs) { if (s <= d || b === line[line.length - 1]) { const t = s / (d || 1); wanted.set(n, { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, yaw: Math.atan2(a[0] - b[0], a[1] - b[1]), ahead }); break; } s -= d; }
    }
    live.forEach((m, i) => {
      if (m.id === null || !wanted.has(m.id)) { m.level = Math.max(0, m.level - dt * 3); if (m.level === 0) { m.id = null; const free = [...wanted.keys()].find((n) => !live.some((o) => o.id === n)); if (free !== undefined) Object.assign(m, { id: free, ...wanted.get(free) }); } }
      const goal = wanted.get(m.id), k = 1 - Math.exp(-dt * 5);
      if (goal) {
        const jump = Math.hypot(goal.x - m.x, goal.z - m.z) > 0.9;
        if (jump) { m.level = Math.max(0, m.level - dt * 4); if (m.level === 0) Object.assign(m, goal); } else {
          m.x += (goal.x - m.x) * k; m.z += (goal.z - m.z) * k; m.yaw += Math.atan2(Math.sin(goal.yaw - m.yaw), Math.cos(goal.yaw - m.yaw)) * k;
          m.level += (smooth(NEAR * 0.6, NEAR + 0.9, goal.ahead) * smooth(FAR, FAR - 4, goal.ahead) - m.level) * k;
        }
      }
      const stair = smooth(STEPS.to + 0.35, STEPS.to + 0.05, m.z) * smooth(STEPS.from - 0.35, STEPS.from - 0.05, m.z); // no marks across the edges of steps
      spot.set([m.x, lift(m.x, m.z), m.z, m.yaw], i * 4); show.set([m.level * awake * (1 - stair), (m.id ?? 0) * GAP], i * 2);
    });
    spots.needsUpdate = shows.needsUpdate = true; marks.visible = awake > 0;
    const d = Math.hypot(at.x - OFFER.x, at.z - OFFER.z);
    text = clamp(text + (on && d < 6.5 && d > 0.2 ? dt * 0.8 : -dt * 1.2));
    words.material.uniforms.uShow.value = text * 0.5; words.visible = text > 0;
    words.position.set(0, lift(0, OFFER.z), OFFER.z);
  }
  return { group, update };
}
