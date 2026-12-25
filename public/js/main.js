import * as THREE from 'three';
import { createAudio } from './audio.js';
import { BLESSINGS } from './blessings.js';
import { clamp, smooth } from './core/util.js';
import { createPlayer } from './player.js';
import { glance } from './show/rail.js';
import { AT, LENGTH } from './show/script.js';
import { createShow } from './show/show.js';
import { createStage } from './stage.js';
import { createUi } from './ui.js';
import { createGuide } from './world/guide.js';
import { OFFER } from './world/layout.js';

const TOUCH = matchMedia('(pointer: coarse)').matches;
const JOINED = 'caishen.joined', LEFT = 'caishen.left'; // remembered: has joined once; went to LINE at this moment
const RETURN_WITHIN = 30 * 60 * 1000;
const WARM = [0.6, 5, 9.6, 12, 18, 21.5, 24, 27.5, 31, 34, 39, 44, 48, 52.5, 57]; // one moment of every scene of the show
const canvas = document.getElementById('view'), ui = createUi(TOUCH), audio = createAudio();

const store = { get: (key) => { try { return localStorage.getItem(key); } catch { return null; } }, set: (key, value) => { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* private browsing */ } } };
const frame = () => new Promise((go) => requestAnimationFrame(go));
const cameBack = () => Date.now() - Number(store.get(LEFT) ?? 0) < RETURN_WITHIN;

async function open() {
  if (!('DecompressionStream' in window) || !HTMLDialogElement) return ui.fault('old');
  if (!document.createElement('canvas').getContext('webgl2')) return ui.fault('gpu');
  ui.progress(0);
  audio.fetchFile('temple').catch(() => {}); audio.fetchFile('touches').catch(() => {});
  const stage = await createStage(canvas, { lite: TOUCH, onProgress: (share) => ui.progress(share * 0.8) });
  const { camera, engine, temple } = stage;
  const player = createPlayer(camera, canvas), show = createShow(stage), guide = createGuide('加入 LINE 好友，開啟祈福動畫');
  stage.scene.add(guide.group);

  // ---------- behind the cover: draw every scene once, so that nothing stalls later ----------
  ui.status('點燈中');
  player.update(0.001, 0);
  await engine.renderer.compileAsync(stage.scene, camera);
  show.begin(BLESSINGS[0].phrase);
  for (const [i, t] of WARM.entries()) { show.at(t); stage.render(t); ui.progress(0.8 + (0.2 * (i + 1)) / WARM.length); await frame(); }
  show.finish(); show.heaven.group.visible = false;
  audio.fetchFile('show').catch(() => {});

  let mode = 'cover', clock = 0, t = 0, blessing = null, carded = false, last = performance.now(), swayStep = 0, moved = 0, wake = null, wentFull = false;
  const heading = cameBack() && store.get(JOINED);
  player.state.onStick = (x, y, dx, dy) => ui.stick(x, y, dx, dy);

  // ---------- walking ----------
  async function keepAwake() { try { wake = await navigator.wakeLock?.request('screen'); } catch { wake = null; } }
  async function gyroOn() {
    const answer = await player.startGyro();
    ui.el.gyro.setAttribute('aria-pressed', answer === 'on');
    if (answer === 'denied') ui.hint('沒有取得動作感測的許可，改用手指滑動環顧四周', 6);
    return answer;
  }
  function walk() { mode = 'walk'; ui.setState('walk'); player.enable(true); ui.stick(null); }
  async function enter() {
    audio.unlock(); keepAwake();
    const gyro = TOUCH ? gyroOn() : Promise.resolve('none'); // iOS wants the question inside the tap
    if (heading) { player.moveTo(OFFER.x, OFFER.z, 0, 0.19); return startShow(); }
    audio.touch('gate', 0.8); audio.setTemple(1, 4); setTimeout(() => audio.touch('gong', 0.45), 900);
    walk();
    const answer = await gyro;
    if (mode === 'walk') ui.hint(!TOUCH ? '按方向鍵往前走，點一下畫面可用滑鼠環顧' : answer === 'on' ? '左下角拖曳往前走，轉動手機環顧四周' : '左下角拖曳往前走，右側滑動環顧四周', 7);
  }

  // ---------- the coin: join on LINE, then the show ----------
  function offer() {
    if (mode !== 'walk' || !player.nearOffer()) return;
    ui.hint(''); audio.touch('coin', 0.5);
    if (store.get(JOINED)) return startShow();
    mode = 'join'; player.enable(false); ui.setState('join'); ui.openJoin();
  }
  function closeJoin() { if (ui.el.join.open) ui.el.join.close(); }
  function accept() { store.set(JOINED, '1'); closeJoin(); startShow(); }
  /** Back from LINE: the show starts by itself. */
  function returned() { if (mode === 'join' && ui.el.join.classList.contains('waiting') && document.visibilityState === 'visible') setTimeout(() => { if (mode === 'join') accept(); }, 700); }

  async function startShow() {
    mode = 'wait'; player.enable(false); store.set(LEFT, null); ui.setState('show'); ui.hint(''); keepAwake();
    if (!TOUCH && !document.fullscreenElement && document.documentElement.requestFullscreen) {
      wentFull = await document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => true, () => false);
      if (wentFull) await new Promise((go) => setTimeout(go, 350));
    }
    await Promise.race([audio.showReady(), new Promise((go) => setTimeout(go, 6000))]);
    const others = BLESSINGS.filter((one) => one !== blessing); // never the same lot twice in a row
    blessing = others[Math.floor(Math.random() * others.length)];
    show.begin(blessing.phrase, clock); t = 0; carded = false; mode = 'show';
    audio.startShow(0);
  }
  function endShow() {
    clock += Math.min(t, LENGTH); glance.identity(); show.finish(); show.heaven.group.visible = false; stage.setFov(66);
    player.moveTo(OFFER.x, OFFER.z, 0, 0.19); audio.setTemple(1, 5);
    mode = 'card'; if (!carded) { carded = true; ui.openCard(blessing); }
  }
  function skip() { if (mode !== 'show') return; audio.stopShow(1.2); endShow(); }
  function leaveCard() { if (ui.el.card.open) ui.el.card.close(); if (wentFull && document.fullscreenElement) document.exitFullscreen().catch(() => {}); wentFull = false; }
  function keep() { if (mode === 'show') { audio.stopShow(2); endShow(); } leaveCard(); audio.touch('twinkle', 0.6); walk(); }
  function again() { if (mode === 'show') endShow(); if (ui.el.card.open) ui.el.card.close(); audio.stopShow(0.4); startShow(); }
  async function share() {
    const data = { title: document.title, text: `我在財神殿求得「${blessing.phrase}」，也為你祈一份福。`, url: location.origin + location.pathname };
    if (navigator.share) try { return await navigator.share(data); } catch (error) { if (error.name === 'AbortError') return; } // closed by the visitor
    try { await navigator.clipboard.writeText(`${data.text}\n${data.url}`); ui.el.share.textContent = '已複製連結'; setTimeout(() => { ui.el.share.textContent = '分享給親友'; }, 2500); } catch { ui.el.share.textContent = '無法複製連結'; }
  }

  // ---------- input ----------
  const on = (name, run) => ui.el[name].addEventListener('click', run);
  on('enter', enter); on('offer', offer); on('joined', accept); on('skip', skip); on('keep', keep); on('again', again); on('share', share);
  on('guide', () => { player.goToOffer(); ui.hint(''); canvas.focus({ preventScroll: true }); });
  on('later', () => ui.el.join.close());
  on('add', () => { store.set(JOINED, '1'); store.set(LEFT, String(Date.now())); ui.el.join.classList.add('waiting'); });
  on('sound', () => { const muted = !audio.state.muted; audio.mute(muted); ui.el.sound.setAttribute('aria-pressed', !muted); });
  on('gyro', () => { if (player.state.gyro) { player.stopGyro(); ui.el.gyro.setAttribute('aria-pressed', false); } else gyroOn().then((answer) => { if (answer === 'none') ui.hint('這台裝置沒有動作感測，請用手指滑動環顧四周'); }); });
  ui.el.join.addEventListener('close', () => { if (mode === 'join') walk(); });
  ui.el.card.addEventListener('cancel', (e) => { e.preventDefault(); keep(); });
  addEventListener('keydown', (e) => { if ((e.code === 'KeyE' || (e.code === 'Space' && document.activeElement === canvas)) && !e.repeat && mode === 'walk') { e.preventDefault(); offer(); } });
  canvas.addEventListener('click', () => { if (document.pointerLockElement === canvas) offer(); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('pointerdown', () => audio.resume(), true);
  // thumb on the stick plus a finger on the view looks like a pinch: the page itself must never zoom
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('visibilitychange', () => { if (document.hidden) audio.suspend(); else { last = performance.now(); audio.resume(); if (mode !== 'cover') keepAwake(); returned(); } });
  addEventListener('focus', returned); addEventListener('pageshow', returned);
  canvas.addEventListener('webglcontextlost', () => location.reload()); // phones drop it in the background; the page picks up from storage

  // ---------- one frame ----------
  function tick(now) {
    requestAnimationFrame(tick);
    const passed = now - last, dt = Math.min(0.05, Math.max(0, passed / 1000)); last = now;
    engine.govern(passed);
    if (mode === 'show') {
      t += dt;
      const heard = audio.showTime(), off = heard === null ? 0 : heard - t;
      if (off < -0.3) audio.startShow(t); else t = off > 1 ? heard : t + off * Math.min(1, dt * 6); // the picture follows the score
      if (t >= AT.card && !carded) { carded = true; ui.openCard(blessing); }
      if (t >= LENGTH) endShow(); else {
        player.glance(dt, smooth(1, 3, t) * smooth(LENGTH - 1, AT.card, t), glance);
        show.at(t); stage.render(clock + t);
        return;
      }
    }
    clock += dt;
    player.update(dt, clock);
    const pace = player.speed.length(), foot = Math.floor(player.state.sway / Math.PI);
    if (foot !== swayStep) { swayStep = foot; if (pace > 0.6) audio.step(clamp(0.45 + pace * 0.1)); }
    const walking = mode === 'walk';
    guide.update(dt, player.at, pace, walking);
    if (walking) { ui.near(player.nearOffer(), Boolean(player.state.guide)); if (pace > 1 && (moved += dt) > 2.5) { ui.hint(''); moved = -Infinity; } }
    temple.update(clock, camera); stage.render(clock);
  }
  if (new URLSearchParams(location.search).has('debug')) window.debug = { stage, player, show, audio, ui, glance, get state() { return { mode, t, clock, wentFull }; }, seek: (to) => { t = to; audio.startShow(to); } };
  requestAnimationFrame(tick);
  await new Promise((go) => setTimeout(go, 400));
  ui.ready(heading ? '開始祈福' : '進入神殿');
  if (heading) ui.status('歡迎回來，財神爺在等你');
}

open().catch((error) => { console.error(error); ui.fault('load'); });
