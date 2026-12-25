import * as THREE from 'three';
import * as C from '../core/palette.js';
import { glyphSolid, join, lathe, painted } from '../core/build.js';
import { surface } from '../core/surface.js';
import { clamp, easeOut, lerp, random, smooth, window4 } from '../core/util.js';
import { createDeity } from '../models/deity.js';
import { createDragon, trackOf } from '../world/dragon.js';
import { createCloudSea } from './clouds.js';
import { createCoinRain, createCoinSpring, createIngotRain } from './coins.js';
import { createFireworks } from './fireworks.js';
import { createHalo } from './halo.js';
import { aim, rail } from './rail.js';
import { AT, BEAT, bar } from './script.js';

export const LORD = new THREE.Vector3(0, 5, -212), SIZE = 20; // the giant stands 60 m tall on the clouds
const FACE = [0, LORD.y + 2.3 * SIZE, LORD.z + 9];
const GATE_AT = 40, GATE_SIZE = 6;

/** Paper lanterns drifting up out of the clouds. */
function skyLanterns(count) {
  const hot = [...C.hex(0xffa040), 0, 0.6], g = join([
    painted(lathe([[0.62, -0.9], [0.8, -0.35], [0.86, 0.2], [0.7, 0.75], [0.34, 1.0], [0, 1.05]], 12), (x, y) => { const k = smooth(1.0, -0.9, y); return [...hot, 0.5 + 2.6 * k * k]; }),
    painted(new THREE.TorusGeometry(0.62, 0.05, 6, 12).rotateX(Math.PI / 2).translate(0, -0.9, 0), C.OLD_GOLD),
    painted(new THREE.SphereGeometry(0.2, 8, 6).translate(0, -0.75, 0), [...C.hex(0xffe0a0), 0, 0.5, 4]),
  ]);
  const rnd = random(77), uniforms = { uTime: { value: 0 } }, at = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const mesh = new THREE.InstancedMesh(g, surface({
    uniforms, lit: false, key: 'skylantern', envMapIntensity: 0.5, side: THREE.DoubleSide,
    vertex: { head: 'uniform float uTime;', position: /* glsl */`{ vec3 o = instanceMatrix[3].xyz; float ph = o.x * 0.7 + o.z, k = length(instanceMatrix[0].xyz);
      transformed += vec3(sin(uTime * 0.4 + ph) * 1.6, mod(o.y + uTime * (1.6 + fract(ph) * 1.4), 130.0) - o.y, cos(uTime * 0.33 + ph) * 1.6) / k; vSurf.z *= 0.85 + 0.15 * sin(uTime * 7.0 + ph * 5.0); }` },
  }), count);
  for (let i = 0; i < count; i += 1) {
    const side = rnd() < 0.5 ? -1 : 1, z = 150 - rnd() * 520, x = side * (26 + rnd() ** 0.8 * 170);
    mesh.setMatrixAt(i, at.compose(p.set(x, rnd() * 130 - 6, z), q, s.setScalar(1.1 + rnd() * 1.3)));
  }
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

/** Four golden characters that slam into place one after another. */
function createWords() {
  const uniforms = { uHot: { value: 0 }, uTime: { value: 0 } }, group = new THREE.Group();
  const material = surface({
    uniforms, key: 'words', envMapIntensity: 1.15, detail: 1.4, relief: 0.5,
    fragment: { head: 'uniform float uHot, uTime;', paint: 'glowAdd = vColor.rgb * (uHot + 0.75 * exp(-pow(abs(vObj.x + vObj.y * 0.5 - mod(uTime * 1.5, 3.4) + 1.2) * 7.0, 2.0)));' },
  });
  let list = [];
  const set = (text) => {
    list.forEach((m) => { m.geometry.dispose(); group.remove(m); });
    list = [...text].map((ch) => { const m = new THREE.Mesh(join([painted(glyphSolid(ch, 0.2, 0.03), (x, y, z) => (z > 0.1 ? [...C.hex(0xffc24e), 1, 0.27, 0.07] : [...C.hex(0x8c1a08), 0.6, 0.32, 0.03]))]), material); m.frustumCulled = false; group.add(m); return m; });
  };
  /** t: seconds since the first beat; spots: where each character rests ([x, y]); size: metres per em. */
  const update = (time, t, spots, size, away) => {
    uniforms.uTime.value = time; uniforms.uHot.value = 0.03 + 1.3 * Math.exp(-((((t / BEAT) % 1) + 1) % 1) * 5) * (t > 0 && t < 4 * BEAT ? 1 : 0);
    group.visible = t > -BEAT && away < 1;
    list.forEach((m, i) => {
      const k = clamp((t - i * BEAT) / (BEAT * 0.62) + 1), land = t - i * BEAT; // lands exactly on its beat
      m.visible = k > 0;
      const near = 1 - k ** 2.4, bump = land > 0 ? 0.13 * Math.exp(-land * 7) * Math.cos(land * 24) : 0;
      m.position.set(spots[i][0] * (1 + near * 0.8), spots[i][1] + near * 16, near * 74 + Math.sin(time * 1.3 + i) * 0.25 + away ** 2 * 90);
      m.rotation.set(near * -0.7, near * (i % 2 ? 1.6 : -1.6) + Math.sin(time * 0.9 + i * 0.8) * 0.05, 0);
      m.scale.setScalar(size * (1 + bump));
    });
  };
  return { group, set, update };
}

/** Above the clouds: the sea, the gate, the God of Wealth with his wheels of light, two dragons, coins and fireworks. */
export function createHeaven({ world, meshes, lite = false }) {
  const group = new THREE.Group(), rnd = random(4), thin = lite ? 0.5 : 1;
  const puffs = [];
  const heap = (n, x, y, z, w, h, d, s) => { for (let i = 0; i < n; i += 1) puffs.push([x + (rnd() - 0.5) * w, y + (rnd() - 0.5) * h, z + (rnd() - 0.5) * d, s * (0.7 + 0.6 * rnd())]); };
  for (const side of [-1, 1]) {
    heap(5, side * 46, 3, GATE_AT + 4, 46, 6, 24, 17);
    heap(9, side * 62, 2, LORD.z + 6, 74, 12, 50, 26);
    heap(8, side * 150, 8, LORD.z - 40, 150, 22, 130, 44);
    heap(4, side * 70, 1, -70, 60, 6, 90, 17);
  }
  heap(7, 0, -1, LORD.z + 36, 84, 5, 12, 15);
  const sea = createCloudSea({ glowAt: new THREE.Vector3(0, 46, LORD.z + 10), puffs });
  group.add(sea.group);

  const gold = surface({
    key: 'heavenGate', envMapIntensity: 1.5, detail: 0.7, relief: 0.5,
    fragment: { paint: /* glsl */`{ float l = dot(diffuseColor.rgb, vec3(0.34)); bool red = vColor.r > vColor.g * 3.0 && vColor.r > 0.06;
      diffuseColor.rgb = red ? diffuseColor.rgb * vec3(1.5, 0.9, 0.7) : mix(diffuseColor.rgb, vec3(1.0, 0.68, 0.27) * (0.28 + 1.3 * l), 0.82); metalK = red ? 0.25 : max(metalK, 0.86); roughK = mix(roughK, 0.3, 0.6); }` },
  });
  const gate = new THREE.Mesh(world.gate, gold);
  gate.scale.setScalar(GATE_SIZE); gate.position.set(0, -2, GATE_AT - 33.2 * GATE_SIZE); group.add(gate);

  const lord = new THREE.Group(), deity = createDeity(meshes, { envMapIntensity: 1.35 }), lean = new THREE.Group();
  const throne = new THREE.Mesh(meshes.throne, surface({ envMapIntensity: 1.2 })); throne.castShadow = throne.receiveShadow = true;
  lean.position.y = 1.0; deity.position.y = -1.0; lean.add(deity); lord.add(lean, throne);
  const cloud = surface({ key: 'cloud', envMapIntensity: 1.1, color: 0xffe2b4 });
  for (const [name, x, y, z, s, turn] of [['cloudA', 0, -0.62, 1.05, 0.5, 0], ['cloudB', -1.75, -0.55, 0.45, 0.5, 0.35], ['cloudC', 1.75, -0.55, 0.45, 0.5, -0.35], ['cloudB', -2.7, -0.75, -0.5, 0.62, 0.2], ['cloudC', 2.7, -0.75, -0.5, 0.62, -0.2]]) {
    const m = new THREE.Mesh(meshes[name], cloud); m.position.set(x, y, z); m.rotation.y = turn; m.scale.setScalar(s); lord.add(m);
  }
  lord.position.copy(LORD); lord.scale.setScalar(SIZE); group.add(lord);
  const halo = createHalo(); halo.group.position.set(0, FACE[1] - 1, LORD.z - 20); group.add(halo.group);

  // ---------- dragons: first through the gate, then around the throne ----------
  const pair = [-1, 1].map((side) => {
    const dragon = createDragon(meshes, { scale: 3.7, env: 1.35 }); group.add(dragon.group);
    const way = trackOf([
      [side * 34, 30, 330, 0, 1, 0], [side * 30, 34, 260, 0, 1, 0], [side * 27, 24, 190, side * 0.4, 1, 0], [side * 15, 13, 138, side * -0.5, 1, 0], [side * 21, 22, 96, side * 0.6, 1, 0],
      [side * 8.6, 14, GATE_AT + 6, 0, 1, 0], [side * 8, 13, GATE_AT - 14, 0, 1, 0], [side * 24, 26, -30, 0, 1, 0], [side * 44, 44, -90, 0, 1, 0], [side * 50, 60, -150, 0, 1, 0],
    ]);
    const orbit = (rise) => (d, point, up) => {
      const a = side * (d / 66 + 2.2), r = 74 + 7 * Math.sin(a * 2) + 4.5 * Math.cos(d / 8.5), y = 30 + rise + side * 13 * Math.cos(a) + 5.5 * Math.sin(d / 8.5);
      point.set(Math.sin(a) * r, y, LORD.z + Math.cos(a) * r * 0.82); up.set(Math.sin(a) * 0.45, 1, Math.cos(a) * 0.45).normalize();
    };
    return { side, dragon, way, orbit };
  });

  // ---------- what falls and what rises ----------
  const lanterns = skyLanterns(lite ? 110 : 220); group.add(lanterns.mesh);
  const rain = createCoinRain(lite ? 260 : 620, 5), close = createCoinRain(lite ? 60 : 130, 15), ingots = createIngotRain(meshes.ingot, lite ? 14 : 34, 8), spring = createCoinSpring(lite ? 120 : 300, 9);
  const set = (u, values) => { for (const [k, v] of Object.entries(values)) if (Array.isArray(v)) u[k].value.set(...v); else u[k].value = v; };
  set(rain.uniforms, { uBoxAt: [0, 40, -168], uBox: [190, 130, 78], uFall: 17, uSize: 1.25, uStart: AT.bow + 0.6, uStop: AT.fire - 0.6 });
  set(close.uniforms, { uBoxAt: [0, 34, -46], uBox: [56, 56, 60], uFall: 12, uSize: 0.55, uStart: AT.bow + 1.4, uStop: AT.fire - 0.8 });
  set(ingots.uniforms, { uBoxAt: [0, 40, -164], uBox: [170, 130, 70], uFall: 19, uSize: 5.5, uStart: AT.bow + 1.6, uStop: AT.fire });
  group.add(rain.mesh, close.mesh, ingots.mesh, spring.mesh);

  const back = LORD.z - 90, shell = (t, x, y, z, kind, size, tint, more = {}) => ({ t, at: [x, y, z], kind, size, tint, ...more });
  const f = (n, beat) => bar(n, beat);
  // a second row far behind, two bursts a beat, so the sky never empties
  const far = random(77), tints = ['gold', 'red', 'amber', 'jade', 'gold', 'violet', 'rose', 'ice'];
  const row = Array.from({ length: lite ? 14 : 30 }, (_, i) => {
    const side = i % 2 ? 1 : -1, x = side * (30 + 190 * far()), y = 84 + 92 * far();
    return shell(AT.fire + 0.2 + (i / (lite ? 14 : 30)) * (AT.back - AT.fire - 1.6), x, y, back - 70 - 50 * far(), ['peony', 'peony', 'ring', 'palm', 'willow'][i % 5], 58 + 34 * far(), tints[i % 8], { second: tints[(i * 3 + 1) % 8], rise: false });
  });
  const fires = createFireworks([
    ...row,
    shell(f(18, 2), -96, 92, back, 'peony', 53, 'gold'), shell(f(19), 100, 104, back, 'ring', 56, 'red', { second: 'gold' }), shell(f(19, 2), -142, 70, back + 30, 'willow', 59, 'gold'),
    shell(f(20), -112, 108, back + 10, 'glyph', 59, 'gold', { text: '福', second: 'red' }), shell(f(20, 1), 146, 74, back, 'peony', 56, 'jade', { second: 'gold' }), shell(f(20, 2), 112, 110, back + 10, 'glyph', 59, 'gold', { text: '財', second: 'red' }),
    shell(f(20, 3), -170, 96, back - 20, 'palm', 65, 'amber'), shell(f(21), 0, 150, back - 40, 'willow', 96, 'gold', { second: 'red' }), shell(f(21, 0.5), 64, 124, back - 20, 'peony', 46, 'violet', { second: 'ice' }),
    shell(f(21, 1), -66, 128, back - 20, 'ring', 50, 'ice', { second: 'rose' }), shell(f(21, 2), 172, 112, back - 10, 'palm', 68, 'gold'), shell(f(21, 3), -150, 124, back, 'peony', 62, 'red', { second: 'gold' }),
    ...[0, 1, 2, 3].map((i) => shell(f(22, i), [-120, -44, 44, 120][i], [106, 138, 138, 106][i], back - 20, i % 2 ? 'ring' : 'peony', 56, ['gold', 'red', 'jade', 'gold'][i], { second: ['red', 'gold', 'gold', 'rose'][i] })),
    shell(f(23), 0, 140, back - 30, 'willow', 102, 'gold'), shell(f(23), -150, 96, back, 'willow', 74, 'amber'), shell(f(23), 150, 96, back, 'willow', 74, 'amber'), shell(f(23, 1), -84, 128, back - 10, 'peony', 62, 'rose', { second: 'gold' }), shell(f(23, 1), 84, 128, back - 10, 'peony', 62, 'violet', { second: 'gold' }),
    shell(f(23, 2), 0, 120, back - 30, 'palm', 93, 'gold'),
  ], { power: 1.25, thin });
  group.add(fires.mesh);
  const words = createWords(); words.group.position.set(0, 0, -118); group.add(words.group);

  // ---------- camera ----------
  const Z = LORD.z;
  const shots = [
    [AT.heaven, rail([[AT.heaven, 0, -5, 214, 0, 5, 120, 58, 0.05], [AT.heaven + 1.5, 0, 9, 196, 0, 20, 60, 58, 0.03], [AT.gate, -3, 15, 166, 0, 26, 40, 56, 0], [AT.gate + 2, 0, 13, 112, 0, 22, 20, 58, -0.02], [AT.reveal, 0, 11.5, 48, 0, 22, -60, 66, 0]], { soft: false })],
    [AT.reveal, rail([[AT.reveal, 0, 11, 6, 0, 44, Z, 62, 0], [AT.reveal + 2.2, 0, 15, -48, 0, 47, Z, 60, 0], [AT.near, 6, 24, -96, 0, 48, Z, 60, 0.02]], { soft: false })],
    [AT.near, rail([[AT.near, -46, 30, -128, 5, 47, Z + 8, 46, -0.05], [AT.near + 2.4, -20, 40, -138, 2, 49, Z + 8, 42, 0], [AT.bow, 8, 47, -142, 0, 50, Z + 8, 40, 0.02]], { soft: false })],
    [AT.bow, rail([[AT.bow, 0, 44, -118, 0, 45, Z, 50, 0], [AT.bow + 2.2, 0, 40, -106, 0, 42, Z, 54, 0], [AT.fire, 0, 36, -76, 0, 48, Z, 58, 0]], { soft: false })],
    [AT.fire, rail([[AT.fire, 40, 15, -96, 0, 80, Z, 74, 0.07], [AT.fire + 2.4, 4, 18, -92, 0, 84, Z, 74, -0.01], [AT.words, -14, 26, -74, 0, 72, Z, 70, -0.02]], { soft: false })],
    [AT.words, rail([[AT.words, 0, 34, -30, 0, 56, Z, 60, 0], [AT.words + 2.4, 0, 33, -38, 0, 55, Z, 58, 0], [AT.back, 0, 34, -66, 0, 50, Z, 60, 0]], { soft: false })],
  ];
  const sun = new THREE.Vector3(), burstGain = sea.uniforms;

  function at(t, stage) {
    const { camera, engine, sky, temple } = stage;
    const [, path] = shots.findLast(([from]) => t >= from) ?? shots[0], view = path(t);
    const seen = t >= AT.reveal, since = t - AT.reveal, open = smooth(AT.reveal, AT.reveal + 1.4, t);
    const beat = Math.exp(-(((t - AT.reveal) / BEAT) % 1 + 1) % 1 * 4);
    const slam = Math.max(0, ...[0, 1, 2, 3].map((i) => { const k = t - AT.words - i * BEAT; return k > 0 ? Math.exp(-k * 9) : 0; }));
    aim(camera, view, t, 0.35 * Math.exp(-Math.max(0, since) * 2.6) * (seen ? 1 : 0) + 0.45 * slam);
    stage.setFov(view[6]);
    camera.updateMatrixWorld();

    sky.uniforms.uMountains.value = 0; sky.uniforms.uGold.value = 0.08 + 0.42 * open; sky.uniforms.uDim.value = 1;
    const u = sea.uniforms; u.uTime.value = t; u.uAt.value.set(camera.position.x, camera.position.z);
    const dawn = smooth(AT.gate - 1, AT.reveal, t); // gold seeps through the clouds before he is seen
    u.uGlow.value.setRGB(1.0, 0.52, 0.17).multiplyScalar(0.25 * dawn + 1.15 * open + 0.9 * Math.exp(-Math.max(0, since) * 1.2) * (seen ? 1 : 0));
    u.uFog.value.setRGB(lerp(0.075, 0.2, open), lerp(0.082, 0.105, open), lerp(0.13, 0.085, open));

    lord.visible = seen; halo.group.visible = seen; gate.visible = t < AT.reveal || camera.position.z > GATE_AT;
    if (seen) {
      halo.update(t, since + 0.1, 0.55 + 0.5 * beat * smooth(AT.reveal, AT.near, t) + 2.2 * Math.exp(-since * 1.6));
      const bow = window4(AT.bow + 0.25, AT.bow + 1.75, AT.bow + 2.6, AT.fire - 0.2, t);
      lean.rotation.set(0.21 * bow + 0.008 * Math.sin(t * 1.4), 0.012 * Math.sin(t * 0.7), 0);
      lord.position.y = LORD.y + 0.6 * Math.sin(t * 0.8) - 9 * (1 - easeOut(clamp(since / 2.6)));
    }
    for (const { side, dragon, way, orbit } of pair) {
      if (seen) dragon.pose(orbit(-34 * (1 - smooth(AT.reveal - 0.4, AT.near - 1, t))), (t - AT.reveal) * 21 + 40, t);
      else dragon.pose(way, 44 + (t - AT.heaven) * 47 + side * 5, t);
    }
    for (const o of [lanterns, rain, close, ingots, spring]) o.uniforms.uTime.value = t;
    rain.mesh.visible = close.mesh.visible = ingots.mesh.visible = t > AT.bow; spring.mesh.visible = t > AT.bow && t < AT.words;
    const [cx, cy, cz] = view; close.uniforms.uBoxAt.value.set(cx, cy, cz - 34);
    fires.mesh.visible = t > AT.bow; fires.uniforms.uTime.value = t; fires.uniforms.uHalf.value.set(engine.size[0] / 2, engine.size[1] / 2).multiplyScalar(engine.ratio);
    const flash = fires.light(t, burstGain.uBurst.value, burstGain.uBurstColor.value, 0.16);

    const tall = stage.aspect < 0.95, size = tall ? 21 : 21.5, gap = tall ? 22 : 23.5, low = tall ? 9 : 22;
    const spots = tall ? [[-gap / 2, low + gap], [gap / 2, low + gap], [-gap / 2, low], [gap / 2, low]] : [-1.5, -0.5, 0.5, 1.5].map((x) => [x * gap, low]);
    words.update(t, t - AT.words, spots, size, smooth(AT.back - 0.5, AT.back, t));

    // the temple's two lamps become his lights: a shadowed key from the upper left, a warm fill that also carries the fireworks
    const { key, fill } = temple;
    key.position.set(-86, 118, Z + 120); key.target.position.set(0, 36, Z); key.target.updateMatrixWorld();
    key.distance = 0; key.angle = 0.36; key.intensity = (seen ? 1 : 0.32) * 95000; key.shadow.camera.near = 60; key.shadow.camera.far = 260; key.shadow.normalBias = 0.35; key.shadow.bias = -0.0004;
    fill.position.set(70, 26, Z + 78); fill.distance = 0; fill.decay = 2; fill.intensity = 16000 + 26000 * Math.min(1.5, flash);

    const grade = engine.grade;
    sun.set(0, halo.group.position.y, halo.group.position.z).project(camera);
    grade.uSun.value.set(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5);
    grade.uRays.value = seen ? 0.2 + 0.9 * Math.exp(-since * 1.1) : 0.25 * dawn;
    grade.uExposure.value = 1.12 + 0.25 * Math.exp(-Math.max(0, since) * 2) * (seen ? 1 : 0);
  }
  return { group, at, words, lord, gate, sea, halo, fires, pair, spring, rain, close, ingots, set };
}
