import * as THREE from 'three';
import { createAmbience } from './core/ambience.js';
import { createEngine } from './core/engine.js';
import { loadMeshes } from './core/load.js';
import { createSky } from './world/sky.js';
import { createTemple } from './world/temple.js';

/** Vertical field of view that keeps the scene readable on wide and on upright screens. */
export const fitFov = (fov, aspect) => (aspect >= 1.45 ? fov : Math.min(96, (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * Math.min(1.75, (1.45 / aspect) ** 0.62)) * 180) / Math.PI));

export async function createStage(canvas, { scale = null, lite = false, onProgress = () => {} } = {}) {
  const engine = createEngine(canvas, { scale });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(66, 1, 0.06, 1500);
  const ambience = createAmbience(engine.renderer);
  scene.environment = ambience.hall;
  const share = [0, 0], tell = (i) => (v) => { share[i] = v; onProgress(share[0] * 0.8 + share[1] * 0.2); };
  const [world, meshes] = await Promise.all([loadMeshes(new URL('../world', import.meta.url), undefined, tell(0)), loadMeshes(new URL('../models', import.meta.url), undefined, tell(1))]);
  const sky = createSky(), temple = createTemple(world, meshes, { lite });
  scene.add(sky.mesh, temple.group, temple.key, temple.key.target, temple.fill, camera);
  let aspect = 1, wanted = 66; // the field of view asked for, before it is widened for portrait
  engine.onResize((value) => { aspect = value; camera.aspect = value; camera.updateProjectionMatrix(); });
  const setFov = (fov) => { wanted = fov; const v = fitFov(fov, aspect); if (Math.abs(v - camera.fov) > 0.01) { camera.fov = v; camera.updateProjectionMatrix(); } };
  function render(time) {
    sky.uniforms.uTime.value = time;
    temple.motes.uniforms.uPixel.value = engine.size[1] * engine.ratio;
    engine.render(scene, camera, time);
  }
  return { engine, scene, camera, ambience, sky, temple, meshes, world, lite, setFov, render, get aspect() { return aspect; }, get fov() { return wanted; } };
}
