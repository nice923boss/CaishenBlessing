import * as THREE from 'three';

/**
 * Sparks that need no simulation: every one knows where and when it is born and the shader does the rest.
 * Each spark: { o: [x,y,z], t: birth, v: [x,y,z], life, drag, fall, size, tail (seconds of streak), c: [r,g,b], blink }.
 */
export function createSparks(list, { near = 0.02 } = {}) {
  const n = list.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 4), d = new Float32Array(n * 4);
  list.forEach((s, i) => {
    a.set([...s.o, s.t], i * 4);
    b.set([...s.v, s.life], i * 4);
    c.set([s.drag ?? 1, s.fall ?? 0, s.size, s.tail ?? 0.05], i * 4);
    d.set([...s.c, s.blink ?? 0], i * 4);
  });
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = n;
  [['aBirth', a], ['aSpeed', b], ['aRule', c], ['aTint', d]].forEach(([name, data]) => g.setAttribute(name, new THREE.InstancedBufferAttribute(data, 4)));
  const uniforms = { uTime: { value: 0 }, uGain: { value: 1 }, uHalf: { value: new THREE.Vector2(960, 540) } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 aBirth, aSpeed, aRule, aTint;
      uniform float uTime, uGain; uniform vec2 uHalf;
      varying vec2 vUv; varying vec3 vTint; varying float vLong;
      vec3 where(float s){
        float k = max(aRule.x, 0.001), e = (1.0 - exp(-k * s)) / k;
        return aBirth.xyz + aSpeed.xyz * e - vec3(0.0, aRule.y * (s - e) / k, 0.0);
      }
      void main(){
        float s = uTime - aBirth.w, u = s / aSpeed.w;
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vUv = vec2(0.0); vTint = vec3(0.0); vLong = 1.0;
        if (s < 0.0 || u >= 1.0) return;
        vec4 head = projectionMatrix * modelViewMatrix * vec4(where(s), 1.0);
        vec4 tail = projectionMatrix * modelViewMatrix * vec4(where(max(0.0, s - aRule.w)), 1.0);
        if (head.w < ${near.toFixed(3)} || tail.w < ${near.toFixed(3)}) return;
        vec2 h = head.xy / head.w * uHalf, t = tail.xy / tail.w * uHalf, along = h - t;
        float far = length(along); vec2 dir = far > 0.01 ? along / far : vec2(1.0, 0.0), side = vec2(-dir.y, dir.x);
        float px = aRule.z * projectionMatrix[1][1] * uHalf.y / head.w * (1.0 - 0.6 * u), wide = max(px, 0.9);
        float fade = min(1.0, px / wide); // thinner than a pixel: dimmer instead
        vec2 at = position.x > 0.0 ? h + dir * wide : t - dir * wide;
        at += side * wide * position.y;
        vUv = position.xy; vLong = far / wide;
        float blink = mix(1.0, step(0.35, fract(sin(floor(uTime * 24.0) * 12.9898 + aBirth.x * 7.7 + aSpeed.x * 3.1) * 43758.5453)) * 1.5, aTint.w * smoothstep(0.35, 0.7, u));
        vTint = aTint.rgb * uGain * fade * fade * blink * (1.0 - u) * (1.0 - u * 0.4) * smoothstep(0.0, 0.03, s) / (1.0 + 0.10 * vLong);
        gl_Position = vec4(at / uHalf * head.w, head.z, head.w);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec3 vTint; varying float vLong;
      void main(){
        float x = vUv.x * (1.0 + vLong * 0.5), end = max(0.0, abs(x) - vLong * 0.5);
        float d = length(vec2(end, vUv.y)), along = clamp(vUv.x * 0.5 + 0.5, 0.0, 1.0);
        float k = pow(max(0.0, 1.0 - d), 2.0) * mix(1.0, along * along, smoothstep(0.5, 3.0, vLong));
        gl_FragColor = vec4(vTint * k + vTint * vTint * k * k * 0.35, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  return { mesh, uniforms, count: n };
}
