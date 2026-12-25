import * as THREE from 'three';
import { surface, surfaceUniforms } from '../core/surface.js';
import { createDeity } from '../models/deity.js';
import { CANDLES, SMOKES, createBeam, createFlames, createMotes, createSmoke } from './air.js';
import { createDragon, trackOf } from './dragon.js';
import { createLanterns } from './lanterns.js';
import { CAISSON, COLUMNS, DEITY, FLOOR, HALL } from './layout.js';
import { createOutside } from './outside.js';
import { createVotive } from './votive.js';

const TAU = Math.PI * 2;

/** Tail to head: up around a pillar, then leaning out toward the visitor. */
function coil([cx, cz], side) {
  const list = [], turns = 1.9, end = side > 0 ? -0.62 : 0.62; // angle (from +Z) where the neck leaves the pillar
  for (let i = 0; i <= 26; i += 1) {
    const t = i / 26, a = end - side * (1 - t) * turns * TAU, r = 0.47 + 0.05 * Math.sin(t * 9);
    list.push([cx + Math.sin(a) * r, FLOOR + 0.75 + 3.05 * t, cz + Math.cos(a) * r, Math.sin(a), 0.15, Math.cos(a)]);
  }
  list.push([cx - side * 0.2, FLOOR + 4.22, cz + 0.95, -side * 0.2, 0.8, 0.5], [cx - side * 0.42, FLOOR + 4.28, cz + 1.4, 0, 1, 0.1]);
  return list;
}
/** Two dragons on the ridge, meeting at the pearl. */
const crest = (x) => 12.9 + 1.55 * Math.abs(x / 8.2) ** 3.2;
const ridge = (side) => Array.from({ length: 22 }, (_, i) => {
  const t = i / 21, x = side * (8.3 - 7.2 * t);
  return [x, crest(x) + 0.32 + 0.42 * (0.5 - 0.5 * Math.cos(t * 5.5 * TAU / 2)) * (0.35 + 0.65 * t) + 0.55 * t ** 6, -1.2 + 0.1 * Math.sin(t * 11), 0, 1, 0];
});

/** Everything on the ground: the baked temple and all that moves or burns in it. */
export function createTemple(world, meshes, { lite = false } = {}) {
  const group = new THREE.Group(), areas = {};
  const baked = surface({ baked: true, envMapIntensity: 0.4, relief: 0.45 });
  for (const [name, geometry] of Object.entries(world)) { const m = new THREE.Mesh(geometry, baked); m.name = name; areas[name] = m; group.add(m); }

  const deity = createDeity(meshes, { envMapIntensity: 1.25 }), throne = new THREE.Mesh(meshes.throne, surface({ envMapIntensity: 1.0 }));
  throne.castShadow = throne.receiveShadow = true;
  deity.add(throne); deity.position.set(0, DEITY.y, DEITY.z); deity.scale.setScalar(DEITY.scale); group.add(deity);

  // lights for what is not baked: the statue and the dragons
  const key = new THREE.SpotLight(0xffd9a8, 330, 30, 0.42, 0.7); key.position.set(-2.6, 6.6, 2.2); key.target.position.set(0, FLOOR + 3.4, DEITY.z);
  key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.camera.near = 4; key.shadow.camera.far = 14; key.shadow.radius = 3;
  const fill = new THREE.PointLight(0xff9a50, 34, 14, 1.9); fill.position.set(2.6, FLOOR + 1.9, -2.2);


  const lanterns = createLanterns(), votive = createVotive(), outside = createOutside();
  const flames = createFlames(CANDLES), smoke = createSmoke(SMOKES), motes = createMotes(lite ? 200 : 420);
  const beam = createBeam({ top: 0.9, bottom: 2.3, height: 8.4 }); beam.mesh.position.set(0, HALL.ceiling + 2.2, CAISSON.z); beam.uniforms.uPower.value = 0.085;
  group.add(outside.group, lanterns.group, votive.group, flames.mesh, beam.mesh, smoke.mesh, motes.mesh);

  const pillar = [0, 1].map((i) => {
    const side = COLUMNS[i][0] < 0 ? -1 : 1, points = coil(COLUMNS[i], side), dragon = createDragon(meshes, { scale: 0.3, env: 1.1 });
    group.add(dragon.group);
    return { dragon, side, points, rest: trackOf(points), path: null, u: 0, gaze: true };
  });
  const roof = [-1, 1].map((side) => {
    const dragon = createDragon(meshes, { scale: 0.36, env: 0.9 }), points = ridge(side);
    group.add(dragon.group);
    return { dragon, side, points, rest: trackOf(points), path: null, u: 0 };
  });
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.7, 0.7) }));
  pearl.position.set(0, crest(0) + 1.12, -1.2); group.add(pearl);

  const shared = surfaceUniforms(), eye = new THREE.Vector3(), aim = new THREE.Vector3();
  function update(time, camera) {
    shared.uClock.value = time;
    camera.getWorldPosition(eye);
    const inside = eye.z < HALL.front + 0.4 && eye.z > HALL.back && Math.abs(eye.x) < HALL.x && eye.y < HALL.ceiling + 3;
    const low = eye.y < 4.5, yard = !inside && low;
    for (const name of ['ceiling', 'caisson0', 'caisson1', 'caisson2', 'caisson3', 'caisson4']) areas[name].visible = !(yard && eye.z > 9.5) && eye.y < HALL.ceiling + 6;
    for (const name of ['roof', 'trees', 'gate', 'lions', 'walls2', 'censer', 'yard', 'lamps']) areas[name].visible = !(inside && camera.getWorldDirection(aim).z < -0.55);
    outside.group.visible = areas.yard.visible;
    beam.mesh.visible = inside || eye.z < 16;
    votive.group.visible = eye.y < HALL.ceiling + 3 && eye.z < 24;
    const above = eye.y > HALL.ceiling + 3;
    deity.visible = !above;
    for (const { dragon, side, rest, path, u, gaze } of pillar) {
      dragon.group.visible = !above || Boolean(path);
      if (!dragon.group.visible) continue;
      const near = gaze && !path && eye.distanceTo(aim.set(side * 4.2, 4.6, -2)) < 11;
      dragon.pose(path ?? rest, path ? u : rest.total + 0.05 * Math.sin(time * 0.8 + side), time, { gaze: near ? eye : null });
    }
    for (const { dragon, rest, path, u, side } of roof) {
      dragon.group.visible = Boolean(path) || (!inside && eye.z > 7);
      if (dragon.group.visible) dragon.pose(path ?? rest, path ? u : rest.total + 0.12 * Math.sin(time * 0.6 + side), time);
    }
    pearl.visible = !inside; pearl.scale.setScalar(1 + 0.05 * Math.sin(time * 2.2));
  }
  return { group, areas, baked, deity, key, fill, lanterns, votive, flames, smoke, motes, beam, pillar, roof, pearl, outside, shared, update };
}
