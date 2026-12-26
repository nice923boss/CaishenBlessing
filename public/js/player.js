import * as THREE from 'three';
import { clamp, lerp } from './core/util.js';
import { routeFrom } from './world/guide.js';
import { CENSER, COIN_BOX, COLUMNS, LAMP_POSTS, LIONS, PORCH_COLUMNS, START, TREES, groundAt } from './world/layout.js';

const EYE = 1.65, WALK = 3.1, RUN = 5.6, TURN = 1.7;
// Where feet may go: the union of these rectangles [x half width, z from, z to], minus round obstacles [x, z, radius].
const ROOMS = [[6.15, -2.8, 5.55], [1.9, 5.2, 6.95], [6.5, 6.55, 8.35], [4.0, 8.0, 10.3], [11.2, 10.15, 32.2]];
const ROUND = [
  ...COLUMNS.map(([x, z], i) => [x, z, i < 2 ? 1.0 : 0.62]), ...PORCH_COLUMNS.map(([x, z]) => [x, z, 0.66]), ...LIONS.map(([x, z]) => [x, z, 1.35]),
  ...LAMP_POSTS.map(([x, z]) => [x, z, 0.8]), ...TREES.map(([x, z, s]) => [x, z, 1.35 * s]), [0, CENSER.z, 1.75], [0, COIN_BOX.z, 0.98],
];
const open = (x, z) => ROOMS.some(([w, a, b]) => Math.abs(x) <= w && z >= a && z <= b);

export function createPlayer(camera, surfaceEl, { onLook = () => {} } = {}) {
  const at = new THREE.Vector3(START.x, 0, START.z), speed = new THREE.Vector2(), keys = new Set();
  const state = { yaw: 0, pitch: 0.06, enabled: false, gyro: false, sway: 0, floor: groundAt(START.x, START.z), stick: { x: 0, y: 0 }, guide: null, soft: 0 };
  const look = { yaw: 0, pitch: 0.06 }; // eased toward state so that mouse steps do not jerk
  const touch = matchMedia('(pointer: coarse)').matches;

  // ---------- keyboard ----------
  const WANTED = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight'];
  addEventListener('keydown', (e) => {
    if (!state.enabled || !WANTED.includes(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); keys.add(e.code); state.guide = null;
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); letGo(); });

  // ---------- mouse and touch ----------
  // the mouse steers the gaze; under a finger the scene follows sideways
  const turn = (dx, dy, k) => { state.yaw -= dx * k; if (!state.gyro) state.pitch = clamp(state.pitch - dy * k, -1.25, 1.35); onLook(); };
  let drag = null, stick = null;
  surfaceEl.addEventListener('pointerdown', (e) => {
    if (!state.enabled) return;
    if (e.pointerType === 'mouse') {
      if (e.button !== 0 || document.pointerLockElement) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      surfaceEl.requestPointerLock?.()?.catch?.(() => {}); // without the lock, dragging still looks around
      return;
    }
    if (e.isPrimary) letGo(); // the first finger down: whatever is still held is a leftover
    if (e.clientX < innerWidth * 0.45 && e.clientY > innerHeight * 0.45) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; state.stick = { x: 0, y: 0 }; state.guide = null; state.onStick?.(stick.x, stick.y, 0, 0); }
    else if (!drag) drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    surfaceEl.setPointerCapture(e.pointerId);
  });
  addEventListener('pointermove', (e) => {
    if (!state.enabled) return;
    if (document.pointerLockElement === surfaceEl) { if (Math.abs(e.movementX) < 400) turn(e.movementX, e.movementY, 0.0021); return; }
    if (drag?.id === e.pointerId) { const mouse = e.pointerType === 'mouse', dx = e.clientX - drag.x; turn(mouse ? dx : -dx, e.clientY - drag.y, mouse ? 0.0032 : 0.0052); drag = { ...drag, x: e.clientX, y: e.clientY }; }
    if (stick?.id === e.pointerId) {
      const r = 56, dx = e.clientX - stick.x, dy = e.clientY - stick.y, k = Math.min(1, r / (Math.hypot(dx, dy) || 1));
      state.stick = { x: (dx * k) / r, y: (dy * k) / r }; state.onStick?.(stick.x, stick.y, dx * k, dy * k);
    }
  });
  const lift = (e) => { if (drag?.id === e.pointerId) drag = null; if (stick?.id === e.pointerId) { stick = null; state.stick = { x: 0, y: 0 }; state.onStick?.(null); } };
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  // a phone may swallow a pointerup: once no finger is left on the glass, or the page is left, nothing may stay held
  function letGo() { drag = null; peek.from = null; if (stick) { stick = null; state.stick = { x: 0, y: 0 }; state.onStick?.(null); } }
  for (const end of ['touchend', 'touchcancel']) addEventListener(end, (e) => { if (!e.touches.length) letGo(); }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });

  // ---------- phone orientation: the view turns with the phone, as in a VR video ----------
  const device = { q: new THREE.Quaternion(), seen: false, offset: 0 }, euler = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  const flat = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), q = new THREE.Quaternion(), dir = new THREE.Vector3(), flatten = new THREE.Quaternion();
  const yawOf = (quat) => { dir.set(0, 0, -1).applyQuaternion(quat); if (Math.hypot(dir.x, dir.z) < 0.25) dir.set(0, 1, 0).applyQuaternion(quat).multiplyScalar(dir.y > 0 ? -1 : 1); return Math.atan2(-dir.x, -dir.z); };
  function onDevice(e) {
    if (e.alpha === null || e.beta === null) return;
    const rad = Math.PI / 180, turned = (screen.orientation?.angle ?? window.orientation ?? 0) * rad;
    device.q.setFromEuler(euler.set(e.beta * rad, e.alpha * rad, -e.gamma * rad, 'YXZ')).multiply(flat).multiply(q.setFromAxisAngle(Z, -turned));
    if (!device.seen) { device.seen = true; state.gyro = true; device.offset = -yawOf(device.q); state.onGyro?.(true); }
  }
  /** Must run inside a tap: iOS asks for permission. Resolves to 'on', 'denied' or 'none'. */
  async function startGyro() {
    if (!('DeviceOrientationEvent' in window) || !touch) return 'none';
    if (DeviceOrientationEvent.requestPermission) {
      try { if ((await DeviceOrientationEvent.requestPermission()) !== 'granted') return 'denied'; } catch { return 'denied'; }
    }
    addEventListener('deviceorientation', onDevice);
    await new Promise((go) => setTimeout(go, 700));
    return device.seen ? 'on' : 'none';
  }
  const stopGyro = () => { removeEventListener('deviceorientation', onDevice); state.yaw = look.yaw = yawOf(camera.quaternion); state.pitch = look.pitch = Math.asin(clamp(dir.set(0, 0, -1).applyQuaternion(camera.quaternion).y, -0.9, 0.9)); device.seen = false; state.gyro = false; };
  const recentre = (yaw = 0) => { state.yaw = look.yaw = yaw; if (state.gyro) device.offset = -yawOf(device.q); };

  // ---------- glancing about while the show moves the camera: follows the hand, then drifts back to the composed view ----------
  const peek = { on: false, yaw: 0, pitch: 0, from: null, held: null }, REACH = 0.4;
  addEventListener('pointermove', (e) => {
    if (!peek.on) return;
    const mouse = e.pointerType === 'mouse', k = mouse ? 0.0008 : 0.0032;
    if (peek.from) { peek.yaw = clamp(peek.yaw - (e.clientX - peek.from[0]) * (mouse ? k : -k), -REACH, REACH); peek.pitch = clamp(peek.pitch - (e.clientY - peek.from[1]) * k, -REACH * 0.6, REACH * 0.6); }
    peek.from = [e.clientX, e.clientY];
  });
  addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') peek.from = null; });
  function glance(dt, strength, out) {
    peek.on = strength > 0;
    if (!peek.on) { peek.yaw = peek.pitch = 0; peek.from = peek.held = null; return out.identity(); }
    const back = Math.exp(-dt * 0.55); peek.yaw *= back; peek.pitch *= back;
    out.setFromEuler(euler.set(peek.pitch * strength, peek.yaw * strength, 0, 'YXZ'));
    if (!state.gyro) return out;
    if (!peek.held) peek.held = device.q.clone(); else peek.held.slerp(device.q, 1 - Math.exp(-dt * 0.22));
    q.copy(peek.held).invert().multiply(device.q);
    const angle = 2 * Math.acos(clamp(Math.abs(q.w), 0, 1)), most = REACH * strength;
    return out.multiply(angle > most ? flatten.identity().slerp(q, most / angle) : q);
  }

  // ---------- walking ----------
  function step(x, z) {
    for (const [cx, cz, r] of ROUND) { const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz); if (d < r) { const k = r / (d || 1e-3); x = cx + dx * k; z = cz + dz * k; } }
    if (open(x, z)) { at.x = x; at.z = z; } else if (open(x, at.z)) at.x = x; else if (open(at.x, z)) at.z = z;
  }
  function update(dt, time) {
    const on = (...codes) => (codes.some((c) => keys.has(c)) ? 1 : 0);
    let ahead = on('ArrowUp', 'KeyW') - on('ArrowDown', 'KeyS') - state.stick.y, side = on('KeyD') - on('KeyA') + state.stick.x;
    if (state.enabled) state.yaw += (on('ArrowLeft') - on('ArrowRight')) * TURN * dt;
    let pace = on('ShiftLeft', 'ShiftRight') ? RUN : WALK;
    if (state.guide) { // walk by itself to a point, around the censer
      const goal = state.guide[0], dx = goal.x - at.x, dz = goal.z - at.z, d = Math.hypot(dx, dz);
      if (d < 0.35) { state.guide = state.guide.length > 1 ? state.guide.slice(1) : null; if (!state.guide) state.onArrive?.(); } else {
        const want = Math.atan2(-dx, -dz); // yaw that faces the goal
        if (!state.gyro) { let turnBy = (want - state.yaw) % (Math.PI * 2); if (turnBy > Math.PI) turnBy -= Math.PI * 2; if (turnBy < -Math.PI) turnBy += Math.PI * 2; state.yaw += turnBy * Math.min(1, dt * 2.6); state.pitch = lerp(state.pitch, at.z < 9 ? 0.12 : 0.1, Math.min(1, dt * 1.5)); }
        const face = heading(), rel = want - face; ahead = Math.cos(rel); side = -Math.sin(rel); pace = 4.6;
      }
    }
    const size = Math.hypot(ahead, side); if (size > 1) { ahead /= size; side /= size; }
    const yaw = heading(), s = Math.sin(yaw), c = Math.cos(yaw), k = 1 - Math.exp(-dt * 9);
    speed.x = lerp(speed.x, state.enabled ? (-s * ahead + c * side) * pace : 0, k); speed.y = lerp(speed.y, state.enabled ? (-c * ahead - s * side) * pace : 0, k);
    if (speed.lengthSq() > 1e-4) step(at.x + speed.x * dt, at.z + speed.y * dt);
    state.floor = lerp(state.floor, groundAt(at.x, at.z), 1 - Math.exp(-dt * 12));
    state.sway += speed.length() * dt * 2.05;
    place(dt, time);
  }
  const heading = () => (state.gyro ? yawOf(camera.quaternion) : state.yaw);
  function place(dt, time) {
    const bob = Math.min(1, speed.length() / WALK) * 0.026;
    camera.position.set(at.x, state.floor + EYE + Math.abs(Math.sin(state.sway)) * bob + Math.sin(time * 0.9) * 0.004, at.z);
    if (state.gyro) { q.setFromAxisAngle(UP, state.yaw + device.offset).multiply(device.q); state.soft = Math.max(0, state.soft - dt / 1.6); camera.quaternion.slerp(q, 1 - Math.exp(-dt * lerp(18, 1.6, state.soft))); } else {
      const k = 1 - Math.exp(-dt * 22); look.yaw = lerp(look.yaw, state.yaw, k); look.pitch = lerp(look.pitch, state.pitch, k);
      camera.rotation.set(look.pitch, look.yaw, 0, 'YXZ');
    }
  }
  /** Walks to the coin box; from the yard it passes the censer on the nearer side. */
  const goToOffer = () => { state.guide = routeFrom(at.x, at.z).map(([x, z]) => ({ x, z })); };
  function moveTo(x, z, yaw = 0, pitch = 0.1) { at.x = x; at.z = z; state.floor = groundAt(x, z); state.pitch = look.pitch = pitch; speed.set(0, 0); state.soft = 1; recentre(yaw); }
  function enable(yes) { state.enabled = yes; if (!yes) { keys.clear(); state.stick = { x: 0, y: 0 }; stick = drag = null; state.guide = null; state.onStick?.(null); if (document.pointerLockElement) document.exitPointerLock(); } }
  return { state, at, speed, touch, update, enable, glance, startGyro, stopGyro, recentre, goToOffer, moveTo, nearOffer: () => Math.hypot(at.x, at.z - COIN_BOX.z) < 2.6 && at.z > COIN_BOX.z - 0.2 };
}
