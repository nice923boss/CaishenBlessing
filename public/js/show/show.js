import * as THREE from 'three';
import { window4 } from '../core/util.js';
import { createEarth } from './earth.js';
import { createHeaven } from './heaven.js';
import { AT, LENGTH } from './script.js';

const MIST = new THREE.Color(0.50, 0.56, 0.72), GOLD = new THREE.Color(1, 0.84, 0.46), EMBER = new THREE.Color(1, 0.46, 0.1);

/** The sixty seconds after the coin. Every frame depends only on the time, so any moment can be drawn on its own. */
export function createShow(stage) {
  const { scene, temple, ambience, engine, camera, sky } = stage;
  const earth = createEarth(stage), heaven = createHeaven(stage), shadow = engine.renderer.shadowMap;
  earth.group.visible = heaven.group.visible = false;
  scene.add(earth.group, heaven.group);
  let above = null, posed = -1, shift = 0;

  const place = (up) => {
    if (above === up) return;
    above = up;
    heaven.group.visible = up; earth.group.visible = temple.group.visible = !up;
    scene.environment = up ? ambience.sky : ambience.hall;
    shadow.needsUpdate = true;
  };
  /** now: the temple's own clock, so that flames, smoke and flags carry on without a jump. */
  function begin(phrase, now = 0) { shift = now; heaven.words.set(phrase); earth.begin(camera, stage.fov); above = null; posed = -1; }
  function at(t) {
    const up = t >= AT.heaven && t < AT.back;
    place(up);
    if (up) {
      heaven.at(t, stage);
      const act = t < AT.reveal ? 0 : t < AT.bow || t > AT.fire ? 1 : 2 + Math.floor((t - AT.bow) * 30); // his shadow follows the bow
      if (act !== posed) { shadow.needsUpdate = true; posed = act; }
    } else { earth.pose(t, stage); temple.update(shift + t, camera); }
    const g = engine.grade;
    const gold = Math.max(0.9 * window4(AT.open - 0.55, AT.open - 0.02, AT.open, AT.open + 0.9, t), 0.92 * window4(AT.reveal - 0.32, AT.reveal - 0.02, AT.reveal, AT.reveal + 0.75, t), window4(AT.back - 0.6, AT.back - 0.02, AT.back, AT.back + 1.1, t), 0.5 * window4(AT.drop - 0.02, AT.drop, AT.drop, AT.drop + 0.35, t));
    const mist = 0.96 * window4(AT.heaven - 0.7, AT.heaven - 0.05, AT.heaven + 0.05, AT.heaven + 0.9, t);
    g.uFlash.value = Math.max(gold, mist); if (mist > gold) g.uFlashColor.value.copy(MIST); else g.uFlashColor.value.copy(EMBER).lerp(GOLD, gold); // deep gold first, then light: a plain fade looks grey
    g.uFade.value = 1;
    if (up) { const s = t - AT.reveal; g.uWarp.value = s > 0 && s < 1.3 ? s / 1.3 : 0; if (s > 0) g.uCentre.value.copy(g.uSun.value); }
  }
  /** Hands the temple back exactly as the visitor left it. */
  function finish() {
    at(LENGTH); earth.turn(-1); above = null; place(false); earth.group.visible = false;
    const { shared, flames, votive, lanterns, beam, motes } = temple, g = engine.grade;
    shared.uLamp.value = 1; shared.uWaveGain.value = 0; shared.uFlareColor.value.setRGB(0, 0, 0);
    flames.uniforms.uSurge.value = votive.uniforms.uShine.value = lanterns.uniforms.uShine.value = lanterns.uniforms.uGust.value = motes.uniforms.uGlow.value = 1; beam.uniforms.uPower.value = 0.085;
    g.uFlash.value = g.uWarp.value = g.uRays.value = 0; g.uExposure.value = 1.15;
    sky.uniforms.uGold.value = 0; camera.up.set(0, 1, 0);
  }
  return { begin, at, finish, length: LENGTH, earth, heaven };
}
