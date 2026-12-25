import * as THREE from 'three';
import { surface } from '../core/surface.js';
import { TAU, clamp, easeIn, lerp, random, smooth, window4 } from '../core/util.js';
import { CAISSON, COIN_BOX, COLUMNS, DEITY, FLOOR } from '../world/layout.js';
import { createBeam } from '../world/air.js';
import { trackOf } from '../world/dragon.js';
import { createCloudSea } from './clouds.js';
import { coinGeometry, createCoinSpring, createCoinWhirl } from './coins.js';
import { aim, rail } from './rail.js';
import { AT, BEAT, bar } from './script.js';
import { createSparks } from './sparks.js';

const SLOT = new THREE.Vector3(0, FLOOR + 1.124, COIN_BOX.z), AXIS = CAISSON.z, FACE = [0, DEITY.y + 2.3 * DEITY.scale, DEITY.z + 0.6];
const TIERS = Array.from({ length: CAISSON.tiers }, (_, i) => `caisson${i}`);

/** From the pillar out over the visitor, twice around the hall, then a tightening helix up the dome. */
function flight(entry) {
  const { side, points } = entry, list = points.slice();
  list.push([side * 2.9, FLOOR + 3.75, 0.9, 0, 1, 0], [side * 1.5, FLOOR + 3.1, 2.7, 0, 1, 0]);
  const from = Math.atan2(side * 1.5, 2.7 - AXIS) + 0.55, turns = 3.4;
  for (let i = 0; i <= 46; i += 1) {
    const k = i / 46, a = from + k * turns * TAU, wide = lerp(3.15, 1.35, smooth(0.35, 1, k)), y = FLOOR + lerp(2.6, 3.1, k) + 0.45 * Math.sin(a * 2 + side) * (1 - k) + 6.6 * smooth(0.42, 1, k);
    list.push([Math.sin(a) * wide, y, AXIS + Math.cos(a) * wide, -Math.sin(a) * 0.5, 1, -Math.cos(a) * 0.5]);
  }
  return trackOf(list);
}
const GROWN = 2.3; // the dragons grow as they leave the temple: drawn at this scale along a path shrunk by the same amount
/** Out of the roof in a widening double helix. */
const escape = (side) => shrunk(trackOf(Array.from({ length: 44 }, (_, i) => {
  const k = i / 43, a = k * 2.6 * TAU + (side < 0 ? 0 : Math.PI), wide = 1.6 + 8.5 * k ** 0.8;
  return [Math.sin(a) * wide, 7 + 74 * k, -0.6 + Math.cos(a) * wide + 7 * k, -Math.sin(a) * 0.4, 1, -Math.cos(a) * 0.4];
})));
function shrunk(track) { return (d, point, up) => { track(d * GROWN, point, up); point.multiplyScalar(1 / GROWN); }; }

/** The part of the show that plays inside and above the temple. */
export function createEarth({ meshes, temple, lite = false }) {
  const group = new THREE.Group(), rnd = random(21), thin = lite ? 0.55 : 1;
  const coin = new THREE.Mesh(coinGeometry(), surface({ key: 'heroCoin', envMapIntensity: 2.1, detail: 3, relief: 0.4 })); coin.scale.setScalar(0.078); group.add(coin);

  const tracks = temple.pillar.map(flight), out = [-1, 1].map(escape);
  const flown = (i, t) => { // distance travelled along the flight
    const s = Math.max(0, t - AT.fly - i * BEAT), rest = temple.pillar[i].rest.total;
    const whole = tracks[i].total - rest + 5, span = AT.open - AT.fly - i * BEAT, k = clamp(s / span);
    return rest + whole * (0.45 * k * k + 0.55 * k) * smooth(0, 0.9, s);
  };

  // ---------- sparks ----------
  const list = [], p = new THREE.Vector3(), u = new THREE.Vector3(), ball = () => { const y = rnd() * 2 - 1, a = rnd() * TAU, r = Math.sqrt(1 - y * y); return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  for (let i = 0; i < 420 * thin; i += 1) { // the coin lands
    const d = ball(), v = 2.2 + 5.5 * rnd() ** 2; d[1] = Math.abs(d[1]) * 1.25 + 0.25;
    list.push({ o: SLOT.toArray(), t: AT.drop + 0.02 * rnd(), v: d.map((q) => q * v), life: 0.9 + 1.5 * rnd(), drag: 1.7, fall: 3.6, size: 0.012 + 0.012 * rnd(), tail: 0.06, c: [5, 2.7 + rnd(), 0.8], blink: 0.6 });
  }
  for (let i = 0; i < 520 * thin; i += 1) { // embers rising from the floor all through the scene
    const a = rnd() * TAU, r = 1.2 + 5 * rnd();
    list.push({ o: [Math.sin(a) * r, FLOOR + 0.1 + rnd(), AXIS + Math.cos(a) * r * 1.1], t: AT.drop + 0.3 + rnd() * (AT.open - AT.drop - 1), v: [(rnd() - 0.5) * 0.5, 0.5 + 1.5 * rnd(), (rnd() - 0.5) * 0.5], life: 2 + 2 * rnd(), drag: 0.3, fall: -0.35, size: 0.012 + 0.01 * rnd(), tail: 0.05, c: [4.4, 2.0, 0.5], blink: 0.7 });
  }
  temple.pillar.forEach((entry, i) => { // a trail of gold behind each dragon
    for (let k = 0; k < 900 * thin; k += 1) {
      const t = AT.fly + 0.3 + (AT.open - AT.fly - 0.3) * rnd();
      tracks[i](flown(i, t) - rnd() * 5.5, p, u);
      list.push({ o: [p.x + (rnd() - 0.5) * 0.3, p.y + (rnd() - 0.5) * 0.3, p.z + (rnd() - 0.5) * 0.3], t, v: [(rnd() - 0.5) * 0.9, (rnd() - 0.3) * 0.7, (rnd() - 0.5) * 0.9], life: 0.8 + 1.4 * rnd(), drag: 0.8, fall: 0.6, size: 0.011 + 0.012 * rnd(), tail: 0.05, c: [4.6, 2.5, 0.7], blink: 0.6 });
    }
  });
  for (let i = 0; i < 700 * thin; i += 1) { // the roof opens
    const a = rnd() * TAU, r = rnd() * 2.2, v = 9 + 26 * rnd();
    list.push({ o: [Math.sin(a) * r, 13, -0.8 + Math.cos(a) * r], t: AT.open + 1.4 * rnd() ** 2, v: [Math.sin(a) * (3 + 6 * rnd()), v, Math.cos(a) * (3 + 6 * rnd())], life: 2 + 2 * rnd(), drag: 0.9, fall: 5, size: 0.05 + 0.05 * rnd(), tail: 0.14, c: [5, 2.6, 0.7], blink: 0.6 });
  }
  const sparks = createSparks(list); group.add(sparks.mesh);

  const spring = createCoinSpring(lite ? 110 : 260, 31), whirl = createCoinWhirl(lite ? 130 : 340, 33);
  const set = (o, values) => { for (const [k, v] of Object.entries(values)) if (Array.isArray(v)) o.uniforms[k].value.set(...v); else o.uniforms[k].value = v; };
  set(spring, { uFrom: SLOT.toArray(), uThrow: [0, 6.2, 0.9], uSpread: [2.3, 1.5, 1.9], uPull: 9, uLife: 1.5, uSize: 0.1, uStart: AT.drop + 0.12, uStop: AT.wake });
  set(whirl, { uAxis: [0, FLOOR, AXIS], uRise: 2.3, uTall: 8.6, uWide: 2.75, uSize: 0.062, uStart: AT.fly, uStop: AT.open });
  group.add(spring.mesh, whirl.mesh);

  // ---------- seen from above: a pillar of light, coins thrown skyward, mist over the woods ----------
  const pillar = createBeam({ top: 1.7, bottom: 6.5, height: 78, color: [1, 0.68, 0.3] }); pillar.mesh.scale.y = -1; pillar.mesh.position.set(0, 9.5, -0.6);
  const plume = createCoinWhirl(lite ? 120 : 300, 35); set(plume, { uAxis: [0, 10, -0.6], uRise: 15, uTall: 62, uWide: 8, uSize: 0.34, uStart: AT.open - 1.6, uStop: AT.heaven + 1 });
  const puffs = []; for (let i = 0; i < 46; i += 1) { const a = (i / 46) * TAU * 3 + rnd(), r = 40 + 20 * Math.floor(i / 15.4) + 9 * rnd(); puffs.push([Math.sin(a) * r, 3 + 6 * rnd(), 12 + Math.cos(a) * r * 1.1, 12 + 8 * rnd() + r * 0.08]); }
  const mist = createCloudSea({ glowAt: new THREE.Vector3(0, 24, -0.6), puffs }); mist.sea.visible = false; mist.uniforms.uSoft.value = 0.75; mist.uniforms.uFloor.value = 0; mist.uniforms.uFar.value = 260; mist.uniforms.uFog.value.setRGB(0.05, 0.06, 0.11);
  const sky = new THREE.Group(); sky.add(pillar.mesh, plume.mesh, mist.group); group.add(sky);

  // ---------- camera ----------
  const home = [0, FLOOR + 1.65, 0.05, 0, FLOOR + 2.6, -5, 66, 0];
  const left = COLUMNS[0], shots = [
    [0, null], // filled in by begin()
    [AT.drop, rail([[AT.drop, 0.35, 1.72, 1.9, 0, 2.6, -4, 62, 0.03], [AT.drop + 1, 0.12, 1.9, 2.9, 0, 3.0, -4, 66, 0], [AT.face, 0, 2.0, 3.4, 0, 3.4, -4, 68, 0]], { soft: false })],
    [AT.face, rail([[AT.face, -1.25, 3.7, -2.35, 0, 4.7, FACE[2], 50, 0.05], [AT.face + 1.2, -0.5, 4.75, -2.3, 0, 5.05, FACE[2], 46, 0.02], [AT.wake, 0.25, 5.25, -2.5, 0, 5.25, FACE[2], 42, 0]], { soft: false })],
    [AT.wake, rail([[AT.wake, left[0] + 1.75, FLOOR + 3.2, 0.35, left[0] + 0.3, FLOOR + 3.9, -2.4, 50, -0.06], [AT.fly, left[0] + 1.05, FLOOR + 4.25, 0.5, left[0] + 0.42, FLOOR + 4.2, -2, 46, 0]], { soft: false })],
    [AT.fly, rail([[AT.fly, 0, 1.3, 3.6, 0, 4.1, -2.4, 78, 0], [AT.fly + 1.2, 0, 1.4, 3.5, 0, 4.0, -2.4, 80, 0], [AT.spiral, 0.7, 1.7, 3.5, 0, 4.0, -1.6, 78, 0.04]], { soft: false })],
    [AT.spiral, rail([[AT.spiral, 3.1, 1.9, 3.3, -0.4, 3.8, -1.2, 74, 0.06], [bar(4.75), 1.5, 1.4, 3.6, 0, 4.0, -1.1, 76, 0], [bar(5.5), -1.2, 1.2, 2.9, 0, 5.2, -0.6, 78, -0.05], [AT.rise, -0.35, 1.1, 0.75, 0, 9.0, -0.5, 80, -0.1]], { soft: false })],
    [AT.rise, rail([[AT.rise, 0, 1.0, AXIS, 0, 10, AXIS, 82, 0], [bar(7), 0, 2.1, AXIS, 0, 10, AXIS, 80, 0.35], [bar(8), 0, 5.0, AXIS, 0, 10.6, AXIS, 76, 1.0], [AT.open, 0, 9.55, AXIS, 0, 13, AXIS, 88, 2.2]], { soft: false })],
    [AT.open, rail([[AT.open, -5.5, 16.2, 12.5, 0, 15.6, -0.4, 62, 0.12], [AT.open + 1.5, -11, 26, 18.5, 0, 17.5, 0.5, 58, 0.06], [AT.open + 3.2, -6, 47, 27, 0, 24, 3.5, 58, 0], [AT.heaven + 0.05, 0, 78, 34, 0, 44, 8, 62, -0.04]], { soft: false })],
    [AT.back, rail([[AT.back, 0, 3.6, 5.2, 0, 4.3, -5, 64, 0], [AT.card, 0, 2.7, 2.0, 0, 3.9, -5, 64, 0], [AT.end, ...home]])],
  ];
  function begin(camera, fov) {
    const e = camera.position, d = camera.getWorldDirection(new THREE.Vector3()), far = 2.4;
    shots[0][1] = rail([[0, e.x, e.y, e.z, e.x + d.x * far, e.y + d.y * far, e.z + d.z * far, fov, 0], [0.75, 0.3, 2.2, -0.35, 0, 2.02, -1.3, 52, 0], [1.7, 0.56, 2.06, -0.86, 0, 1.98, -1.42, 38, 0], [AT.drop, 0.5, 1.98, -0.92, 0, 1.78, SLOT.z, 32, 0.02]]);
  }

  const spin = (name, angle) => { const m = temple.areas[name]; m.rotation.y = angle; m.position.set(-Math.sin(angle) * AXIS, 0, AXIS - Math.cos(angle) * AXIS); };
  /** Rotates the five rings of the dome. */
  const turn = (t) => TIERS.forEach((name, i) => { const s = Math.max(0, t - AT.fly); spin(name, t < 0 ? 0 : (i % 2 ? -1 : 1) * (0.05 * s * s * smooth(0, 3, s) * (1 + i * 0.22)) * (1 - 0.35 * smooth(8, 14, s))); });

  function pose(t, stage) {
    const { camera, engine } = stage, dome = stage.sky, shot = shots.findLast(([from]) => t >= from) ?? shots[0], view = shot[1](t);
    const hit = t - AT.drop, after = Math.max(0, hit), kick = hit > 0 ? Math.exp(-after * 3.2) : 0, back = t >= AT.back, high = t >= AT.open && !back;
    const quake = kick * 0.5 + 0.12 * window4(AT.rise, AT.open - 1, AT.open, AT.open + 0.8, t);
    aim(camera, view, t, back ? 0 : quake);
    stage.setFov(view[6]); camera.updateMatrixWorld();

    // the coin: thrown, hangs in the light, drops
    const k = clamp((t - 0.35) / (AT.drop - 0.35)), slow = k < 0.8 ? k / 0.8 * 0.74 : 0.74 + 0.26 * easeIn((k - 0.8) / 0.2) ** 0.6;
    coin.visible = t < AT.drop && t > 0.3;
    coin.position.set(lerp(0.16, 0, smooth(0, 0.8, slow)), lerp(1.86, SLOT.y - 0.02, slow) + 1.36 * slow * (1 - slow), lerp(-0.62, SLOT.z, smooth(0, 0.85, slow)));
    coin.rotation.set((1 - slow) * TAU * 1.5, (1 - smooth(0, 0.8, slow)) * 0.9, (1 - slow) * 0.7);

    // light of the temple: it holds its breath, then everything catches
    const hush = 1 - 0.55 * smooth(0, 1.2, t) * (hit < 0 ? 1 : Math.exp(-after * 1.8)), glory = window4(AT.drop, AT.face, AT.open - 0.4, AT.open, t);
    const { shared, flames, votive, lanterns, beam, key, fill, motes } = temple;
    shared.uLamp.value = (hit < 0 ? hush : lerp(0.45, 1, smooth(0, 1.4, after)) + 0.32 * glory);
    shared.uWave.value.set(SLOT.x, SLOT.y, SLOT.z, after * 8.5); shared.uWaveGain.value = hit > 0 ? 2.6 * Math.exp(-after * 0.85) : 0;
    const glow = 26 * kick + 3.4 * window4(AT.drop, AT.drop + 0.4, AT.face, AT.fly, t) * (0.85 + 0.15 * Math.sin(t * 17)) + 0.35 * smooth(0.4, 2.2, t) * (hit < 0 ? 1 : 0);
    const lift = smooth(AT.wake, AT.rise, t);
    shared.uFlare.value.set(0, lerp(SLOT.y + 0.35, 4.6, lift), lerp(SLOT.z, AXIS, lift), 0.5);
    shared.uFlareColor.value.setRGB(1, 0.62, 0.24).multiplyScalar(glow + 11 * window4(AT.fly, AT.spiral, AT.open - 1, AT.open, t));
    flames.uniforms.uSurge.value = 1 + 1.5 * kick + 0.45 * glory; votive.uniforms.uShine.value = hit < 0 ? hush : lerp(0.45, 1, smooth(0.2, 1.6, after)) + 0.5 * glory;
    lanterns.uniforms.uShine.value = shared.uLamp.value; lanterns.uniforms.uGust.value = 1 + 3 * kick + 2.2 * window4(AT.fly, AT.spiral, AT.open, AT.heaven, t);
    beam.uniforms.uPower.value = 0.085 + 0.9 * window4(AT.drop, AT.drop + 0.5, AT.fly, AT.spiral + 1, t) * 0.35 + 0.42 * window4(AT.spiral, AT.rise, AT.open - 0.6, AT.open, t);
    motes.uniforms.uGlow.value = 1 + 1.6 * glory; motes.uniforms.uRise.value = 0.05;
    key.position.set(-2.6, 6.6, 2.2); key.target.position.set(0, FLOOR + 3.4, DEITY.z); key.target.updateMatrixWorld(); key.distance = 30; key.angle = 0.42; key.shadow.camera.near = 4; key.shadow.camera.far = 14; key.shadow.normalBias = 0.02; key.shadow.bias = -0.0006;
    key.intensity = 330 * (hit < 0 ? hush : lerp(0.45, 1, smooth(0.5, 2.3, after)) + 0.12 * window4(AT.face - 0.4, AT.face + 0.5, AT.wake, AT.fly, t));
    fill.position.set(lerp(2.6, 0, lift), lerp(FLOOR + 1.9, 4.6, lift), lerp(-2.2, 0.4, lift)); fill.distance = 14; fill.decay = 1.9; fill.intensity = 34 * hush + 60 * kick + 70 * window4(AT.fly - 0.6, AT.spiral, AT.open - 0.6, AT.open, t);

    temple.pillar.forEach((entry, i) => {
      const s = t - AT.open; entry.dragon.group.scale.setScalar(high ? GROWN : 1);
      if (high) { entry.path = out[i]; entry.u = (6 + 5 * s + 2.1 * s * s) / GROWN; } else if (t >= AT.fly && !back) { entry.path = tracks[i]; entry.u = flown(i, t); } else { entry.path = null; entry.u = 0; }
    });
    turn(back ? -1 : t);
    sky.visible = high;
    if (high) { // the temple glows from within and a ring of gold runs out over the woods
      const s = t - AT.open; shared.uFlare.value.set(0, 15.5, 1.5, 1.2); shared.uFlareColor.value.setRGB(1, 0.6, 0.24).multiplyScalar(30 + 60 * Math.exp(-s * 1.6));
      shared.uWave.value.set(0, 10, 0, 6 + s * 17); shared.uWaveGain.value = 1.8 * Math.exp(-s * 0.5); shared.uLamp.value = 1.35;
      pillar.uniforms.uPower.value = 0.5 + 0.9 * Math.exp(-s * 1.1);
      mist.uniforms.uTime.value = t; mist.uniforms.uGlow.value.setRGB(1, 0.55, 0.2).multiplyScalar(0.22 + 0.5 * Math.exp(-s * 0.8));
    }
    for (const o of [sparks, spring, whirl, plume]) o.uniforms.uTime.value = t;
    sparks.mesh.visible = hit > 0 && t < AT.heaven; spring.mesh.visible = hit > 0 && t < AT.fly + 1; whirl.mesh.visible = t > AT.fly && t < AT.open;
    sparks.uniforms.uHalf.value.set(engine.size[0] / 2, engine.size[1] / 2).multiplyScalar(engine.ratio);
    dome.uniforms.uMountains.value = 1; dome.uniforms.uGold.value = 0; dome.uniforms.uDim.value = 1;

    const grade = engine.grade;
    grade.uExposure.value = 1.15 + 0.2 * kick + (high ? 0.75 : 0);
    u.set(0, 9.9, AXIS); if (t < AT.rise) u.copy(SLOT); u.project(camera);
    grade.uSun.value.set(u.x * 0.5 + 0.5, u.y * 0.5 + 0.5); grade.uCentre.value.copy(grade.uSun.value);
    grade.uRays.value = high || back ? 0 : 0.7 * kick + 0.5 * window4(AT.rise, AT.rise + 1.5, AT.open - 0.2, AT.open, t);
    grade.uWarp.value = hit > 0 && after < 1.1 ? after / 1.1 : 0;
  }
  return { group, begin, pose, turn, coin, whirl, spring, sparks };
}
