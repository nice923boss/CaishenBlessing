const $ = (id) => document.getElementById(id);
const FAULTS = Object.freeze({
  old: '這個瀏覽器版本太舊，無法顯示神殿。請更新到 iOS 16.4、Chrome 111 以上的版本。',
  gpu: '這台裝置的瀏覽器沒有開啟 3D 顯示功能（WebGL 2），請換一個瀏覽器或裝置。',
  load: '神殿沒有載入完成，請檢查網路後重新整理頁面。',
});

/** Everything drawn with HTML over the canvas. Knows nothing about the scene. */
export function createUi(touch) {
  const el = Object.fromEntries(['cover', 'incense', 'status', 'enter', 'hud', 'guide', 'offer', 'gyro', 'sound', 'stick', 'hint', 'skip', 'join', 'joined', 'add', 'later', 'card', 'phrase', 'poem', 'again', 'keep', 'share'].map((id) => [id, $(id)]));
  const knob = el.stick.firstElementChild;
  let hintTimer = 0, skipTimer = 0;

  const setState = (name) => { document.body.dataset.state = name; };
  function progress(share) { el.incense.style.setProperty('--left', (1 - share * 0.96).toFixed(3)); el.incense.setAttribute('aria-valuenow', Math.round(share * 100)); }
  const status = (text) => { el.status.textContent = text; };
  function ready(label) { el.enter.textContent = label; el.enter.hidden = false; status(''); setState('cover'); el.enter.focus({ preventScroll: true }); }
  function fault(kind) { setState('fault'); el.enter.hidden = true; status(FAULTS[kind]); }
  function hint(text, seconds = 5) {
    clearTimeout(hintTimer); if (text) el.hint.textContent = text;
    el.hint.classList.toggle('on', Boolean(text)); if (text) hintTimer = setTimeout(() => el.hint.classList.remove('on'), seconds * 1000);
  }
  function near(yes, led) { el.hud.classList.toggle('near', yes); el.hud.classList.toggle('led', led); }

  // ---------- the stick shows where to put the thumb, then follows it ----------
  let used = false;
  function stick(x, y, dx, dy) {
    const held = x !== null; used ||= held;
    el.stick.className = held ? 'held' : used || !touch ? '' : 'idle';
    if (held) { el.stick.style.translate = `${x}px ${y}px`; knob.style.translate = `${dx}px ${dy}px`; } else if (!used) { el.stick.style.translate = `${Math.max(84, innerWidth * 0.2)}px ${innerHeight - 170}px`; }
  }

  // ---------- leaving the show early: the button appears only while the visitor moves ----------
  const stir = () => { if (document.body.dataset.state !== 'show') return; el.skip.classList.add('on'); clearTimeout(skipTimer); skipTimer = setTimeout(() => el.skip.classList.remove('on'), 2200); };
  addEventListener('pointerdown', stir); addEventListener('keydown', stir);
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && Math.hypot(e.movementX, e.movementY) > 5) stir(); });

  // LINE's own in-app browser has no tabs and would replace this page; the parameter sends the link to the phone's browser
  if (/\bLine\//i.test(navigator.userAgent)) for (const a of el.join.querySelectorAll('a')) a.href = 'https://lin.ee/6hhIzxw?openExternalBrowser=1';
  function openJoin() { el.join.classList.remove('waiting'); el.join.showModal(); }
  function openCard({ phrase, poem }) { setState('card'); el.phrase.textContent = phrase; el.poem.textContent = poem.join('\n'); el.card.showModal(); }
  return { el, setState, progress, status, ready, fault, hint, near, stick, openJoin, openCard };
}
