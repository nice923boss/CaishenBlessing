import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';

const GRADE = {
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: /* glsl */`
    uniform sampler2D tScene;
    uniform float uTime, uExposure, uFlash, uFade, uAspect, uRays, uWarp;
    uniform vec2 uSun, uCentre;
    uniform vec3 uFlashColor;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 aces(vec3 v){
      v = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777) * v;
      v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081);
      return clamp(mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602) * v, 0.0, 1.0);
    }
    void main(){
      vec2 uv = vUv;
      vec2 away = (uv - uCentre) * vec2(uAspect, 1.0);
      float ring = length(away);
      if (uWarp > 0.0) { // expanding shock ring
        float w = exp(-pow(abs(ring - uWarp * 1.7) * 9.0, 2.0)) * (1.0 - uWarp);
        uv -= normalize(away + 1e-5) * w * 0.045;
      }
      vec2 off = (uv - 0.5) * 0.0022 * (1.0 + 4.0 * uWarp * (1.0 - uWarp));
      vec3 c = vec3(texture2D(tScene, uv + off).r, texture2D(tScene, uv).g, texture2D(tScene, uv - off).b);
      if (uRays > 0.0) {
        vec2 d = (uSun - uv) / 14.0;
        vec2 p = uv + d * hash(gl_FragCoord.xy + uTime);
        vec3 sum = vec3(0.0);
        float k = 1.0;
        for (int i = 0; i < 14; i++) { sum += max(texture2D(tScene, p).rgb - 0.9, 0.0) * k; k *= 0.93; p += d; }
        c += min(sum, vec3(30.0)) * uRays * vec3(1.0, 0.82, 0.5) / 14.0;
      }
      c = aces(c * uExposure);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(c, c * vec3(0.93, 1.0, 1.09), (1.0 - smoothstep(0.0, 0.35, l)) * 0.6);
      c = mix(vec3(l), c, 1.08);
      vec2 q = vUv - 0.5;
      c *= 1.0 - dot(q, q) * 0.72;
      c = mix(c, uFlashColor, uFlash);
      float red = 1.0 - smoothstep(0.04, 0.16, c.g / max(c.r, 1e-4)); // golds have more green than this and stay as they are
      c = max(c, vec3(max(l, 0.0) * 0.055 * red)) * uFade; // the saturation above can push a channel below zero; a trace of grey keeps deep reds natural
      c = pow(c, vec3(1.0 / 2.2));
      c += (hash(gl_FragCoord.xy + fract(uTime) * 91.7) - 0.5) * 0.022;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

/** Renderer, HDR target, half-resolution bloom, grading, and a resolution governor for integrated GPUs. */
export function createEngine(canvas, { scale = null } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;

  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.62, 1.0);
  // small mirror-like highlights must not flood the picture
  bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace('texture2D( tDiffuse, vUv )', 'min( texture2D( tDiffuse, vUv ), vec4( 7.0 ) )');
  const grade = new THREE.ShaderMaterial({
    ...GRADE,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tScene: { value: target.texture },
      uTime: { value: 0 }, uExposure: { value: 1 }, uFlash: { value: 0 }, uFade: { value: 1 }, uAspect: { value: 1 },
      uRays: { value: 0 }, uWarp: { value: 0 }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uCentre: { value: new THREE.Vector2(0.5, 0.5) },
      uFlashColor: { value: new THREE.Color(1, 0.93, 0.72) },
    },
  });
  const quad = new FullScreenQuad(grade);
  // the cheap tier: no multisampling, edges smoothed on the graded picture instead (half the cost on integrated GPUs)
  const plain = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
  const smooth = new FullScreenQuad(new THREE.ShaderMaterial({ ...FXAAShader, depthTest: false, depthWrite: false, uniforms: { tDiffuse: { value: plain.texture }, resolution: { value: new THREE.Vector2() } } }));

  let width = 4, height = 4, ratio = scale ?? 1, fine = true;
  const listeners = new Set();

  function apply() {
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    const w = Math.max(2, Math.round(width * ratio)), h = Math.max(2, Math.round(height * ratio));
    renderer.domElement.width = w;
    renderer.domElement.height = h;
    renderer.setViewport(0, 0, w, h);
    if (target.samples !== (fine ? 4 : 0)) { target.samples = fine ? 4 : 0; target.dispose(); }
    target.setSize(w, h);
    plain.setSize(w, h);
    smooth.material.uniforms.resolution.value.set(1 / w, 1 / h);
    bloom.setSize(w >> 1, h >> 1);
    grade.uniforms.uAspect.value = w / h;
  }
  function resize() {
    width = canvas.clientWidth || innerWidth;
    height = canvas.clientHeight || innerHeight;
    if (scale === null) ratio = Math.min(devicePixelRatio, 1920 / Math.max(width, height), 1.5);
    apply();
    for (const run of listeners) run(width / height);
  }
  addEventListener('resize', resize);

  // ---------- resolution governor ----------
  let slow = 0, fast = 0, warm = 0;
  function govern(ms) {
    if (scale !== null || document.hidden || ms > 250) return;
    if ((warm += 1) < 60) return; // shader compilation and uploads are not a verdict on the GPU
    slow = ms > 21 ? slow + 1 : Math.max(0, slow - 2);
    fast = ms < 17.5 ? fast + 1 : 0;
    const floor = 0.5 * Math.min(1, 1280 / Math.max(width, height) + 0.35);
    if (slow > 24 && fine) { fine = false; slow = 0; warm = 20; apply(); }
    else if (slow > 24 && ratio > floor) { ratio = Math.max(floor, ratio * 0.86); slow = 0; warm = 20; apply(); }
    else if (fast > 900 && ratio < Math.min(devicePixelRatio, 1)) { ratio = Math.min(1, ratio * 1.1); fast = 0; warm = 20; apply(); }
  }

  function render(scene, camera, time) {
    renderer.info.reset();
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    bloom.render(renderer, null, target, 0, false);
    grade.uniforms.uTime.value = time % 100;
    renderer.setRenderTarget(fine ? null : plain);
    quad.render(renderer);
    if (fine) return;
    renderer.setRenderTarget(null);
    smooth.render(renderer);
  }

  resize();
  return {
    setQuality: (next) => { ratio = next.ratio ?? ratio; fine = next.fine ?? fine; apply(); },
    renderer, bloom, grade: grade.uniforms, render, govern, resize,
    onResize: (run) => { listeners.add(run); run(width / height); },
    get ratio() { return ratio; },
    get fine() { return fine; },
    get size() { return [width, height]; },
  };
}
