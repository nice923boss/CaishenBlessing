// Where each short sound starts in touches.mp3 and how long it is; tools/build_audio.py puts them there.
const TOUCHES = Object.freeze({ step0: [0, 0.57], step1: [1, 0.57], step2: [2, 0.57], coin: [3, 1.65], gong: [5, 3.9], gate: [9, 1.75], twinkle: [12, 1.5] });
const LOOP = [0.25, 60.25]; // temple.mp3 repeats between these seconds
const TEMPLE_GAIN = 0.85;

/** Temple sounds, short touches, and the score of the show, which also serves as the clock of the show. */
export function createAudio() {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  const files = {}, buffers = {}, state = { muted: false };
  let ctx = null, master, temple, bed = null, score = null, scoreGain = null, began = 0, foot = 0;

  /** Fetching needs no tap; decoding waits for the context. */
  const fetchFile = (name) => (files[name] ??= fetch(new URL(`../audio/${name}.mp3`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(`${name}.mp3 ${r.status}`); return r.arrayBuffer(); }));
  const ready = (name) => (buffers[name] ??= fetchFile(name).then((data) => ctx.decodeAudioData(data)));

  /** Must run inside a tap. */
  function unlock() {
    if (!Context) return;
    if (!ctx) {
      if (navigator.audioSession) navigator.audioSession.type = 'playback'; // otherwise the ring/silent switch of an iPhone mutes the page
      ctx = new Context();
      master = ctx.createGain(); master.gain.value = state.muted ? 0 : 1; master.connect(ctx.destination);
      temple = ctx.createGain(); temple.gain.value = 0; temple.connect(master);
      ready('temple').then((buffer) => { bed = play(buffer, temple, { loop: true }); }).catch(() => {});
      ready('touches').catch(() => {}); ready('show').catch(() => {});
    }
    resume();
  }
  const resume = () => { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); };
  const suspend = () => { if (ctx?.state === 'running') ctx.suspend().catch(() => {}); };

  function play(buffer, out, { loop = false, offset = 0, length, rate = 1 } = {}) {
    const source = ctx.createBufferSource();
    source.buffer = buffer; source.playbackRate.value = rate; source.connect(out);
    if (loop) { source.loop = true; [source.loopStart, source.loopEnd] = LOOP; }
    if (length) source.start(0, offset, length); else source.start(0, offset);
    return source;
  }
  function glide(gain, value, seconds) { gain.cancelScheduledValues(ctx.currentTime); gain.setTargetAtTime(value, ctx.currentTime, seconds / 3); }

  function touch(name, gain = 1, rate = 1) {
    if (!ctx || ctx.state !== 'running') return;
    ready('touches').then((buffer) => {
      const g = ctx.createGain(); g.gain.value = gain; g.connect(master);
      const [offset, length] = TOUCHES[name]; play(buffer, g, { offset, length, rate }).onended = () => g.disconnect();
    }).catch(() => {});
  }
  const step = (gain) => { foot = (foot + 1 + Math.floor(Math.random() * 2)) % 3; touch(`step${foot}`, gain, 0.94 + Math.random() * 0.12); };
  const setTemple = (level, seconds) => { if (ctx) glide(temple.gain, level * TEMPLE_GAIN, seconds); };

  /** Starts the score at a moment of the show; returns at once and plays when it can. */
  function startShow(at = 0) {
    if (!ctx) return;
    stopShow(0.05); setTemple(0, 1.2);
    const asked = ctx.currentTime;
    ready('show').then((buffer) => {
      const late = at + ctx.currentTime - asked;
      if (late > buffer.duration) return;
      scoreGain = ctx.createGain(); scoreGain.connect(master);
      score = play(buffer, scoreGain, { offset: late }); began = ctx.currentTime - late;
    }).catch(() => {});
  }
  function stopShow(seconds = 1) {
    if (!score) return;
    const old = score; glide(scoreGain.gain, 0, seconds); old.stop(ctx.currentTime + seconds); score = scoreGain = null;
  }
  /** Seconds of the show now being heard, or null while the score is not sounding. */
  const showTime = () => (score && ctx.state === 'running' ? ctx.currentTime - began - (ctx.outputLatency || 0) : null);
  const mute = (yes) => { state.muted = yes; if (ctx) glide(master.gain, yes ? 0 : 1, 0.2); };

  return { state, fetchFile, unlock, resume, suspend, touch, step, setTemple, startShow, stopShow, showTime, mute, showReady: () => (ctx ? ready('show').catch(() => {}) : Promise.resolve()), get running() { return ctx?.state === 'running'; }, get bed() { return bed; } };
}
