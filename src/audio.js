// Synthesized WebAudio sounds (no files): a distinct shot per gun, minigun motor, coins, kill ding, UI clicks.
let ctx = null, master = null, noiseBuf = null, volume = 0.7;
export function setVolume(v) { volume = v; if (master) master.gain.value = v; }
export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = volume;
    const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}
function env(g, t, a, peak, decay) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + decay); }
function noise(t, { type = 'bandpass', freq = 1500, q = 0.8, peak = 0.8, decay = 0.15, sweep = null, out }) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + decay);
  const g = ctx.createGain(); env(g, t, 0.002, peak, decay);
  s.connect(f); f.connect(g); g.connect(out || master); s.start(t, Math.random() * 0.5); s.stop(t + decay + 0.05);
}
function tone(t, { type = 'sine', f0 = 120, f1 = 40, peak = 0.6, decay = 0.15, out }) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + decay);
  const g = ctx.createGain(); env(g, t, 0.003, peak, decay); o.connect(g); g.connect(out || master); o.start(t); o.stop(t + decay + 0.05);
}
function panner(dist = 0, pan = 0) {
  const g = ctx.createGain(); g.gain.value = Math.max(0.06, 1 / (1 + dist * 0.08));
  const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (p) { p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(master); } else g.connect(master);
  return g;
}

const SHOTS = {
  pistol(t, out) { noise(t, { freq: 2200, q: 0.7, peak: 0.9, decay: 0.12, sweep: 700, out }); tone(t, { f0: 180, f1: 60, peak: 0.6, decay: 0.09, out }); },
  smg(t, out) { noise(t, { freq: 3000, q: 1.1, peak: 0.6, decay: 0.06, sweep: 1200, out }); tone(t, { type: 'square', f0: 140, f1: 70, peak: 0.18, decay: 0.04, out }); },
  shotgun(t, out) { noise(t, { type: 'lowpass', freq: 3200, q: 0.5, peak: 1.0, decay: 0.38, sweep: 300, out }); tone(t, { f0: 110, f1: 35, peak: 0.9, decay: 0.25, out });
    noise(t + 0.32, { freq: 900, q: 4, peak: 0.25, decay: 0.05, out }); noise(t + 0.42, { freq: 1300, q: 4, peak: 0.25, decay: 0.05, out }); }, // pump clack
  sniper(t, out) { noise(t, { freq: 4000, q: 0.6, peak: 1.0, decay: 0.08, sweep: 1500, out }); tone(t, { f0: 220, f1: 40, peak: 0.9, decay: 0.3, out });
    noise(t + 0.05, { type: 'lowpass', freq: 1200, q: 0.5, peak: 0.35, decay: 0.9, sweep: 200, out }); }, // echo tail
  minigun(t, out) { noise(t, { freq: 2600, q: 1.4, peak: 0.45, decay: 0.035, out }); tone(t, { type: 'square', f0: 95, f1: 60, peak: 0.12, decay: 0.03, out }); },
};
/** Play a gun sound. dist = meters from listener, pan -1..1. */
export function playShot(id, dist = 0, pan = 0) { if (!ctx) return; const t = ctx.currentTime; (SHOTS[id] || SHOTS.pistol)(t, panner(dist, pan)); }

let motor = null;
/** Minigun barrel spin whine. level 0..1 */
export function minigunMotor(level) {
  if (!ctx) return;
  if (!motor && level > 0.01) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o2.type = 'triangle';
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
    o.connect(f); o2.connect(f); f.connect(g); g.connect(master); g.gain.value = 0; o.start(); o2.start(); motor = { o, o2, g };
  }
  if (!motor) return;
  motor.o.frequency.value = 40 + level * 110; motor.o2.frequency.value = 80 + level * 220;
  motor.g.gain.value = level * 0.08;
  if (level <= 0.01) { motor.o.stop(); motor.o2.stop(); motor = null; }
}
export function playCoin() { if (!ctx) return; const t = ctx.currentTime; tone(t, { type: 'triangle', f0: 1320, f1: 1320, peak: 0.25, decay: 0.08 }); tone(t + 0.07, { type: 'triangle', f0: 1760, f1: 1760, peak: 0.25, decay: 0.18 }); }
export function playKill() { if (!ctx) return; const t = ctx.currentTime; tone(t, { type: 'sine', f0: 880, f1: 880, peak: 0.3, decay: 0.12 }); tone(t + 0.09, { type: 'sine', f0: 1175, f1: 1175, peak: 0.3, decay: 0.2 }); }
export function playHit() { if (!ctx) return; noise(ctx.currentTime, { freq: 500, q: 1, peak: 0.4, decay: 0.08 }); }
export function playClick() { if (!ctx) return; tone(ctx.currentTime, { type: 'triangle', f0: 600, f1: 900, peak: 0.15, decay: 0.05 }); }
export function playBuy() { if (!ctx) return; const t = ctx.currentTime; [880, 1108, 1318, 1760].forEach((f, i) => tone(t + i * 0.07, { type: 'triangle', f0: f, f1: f, peak: 0.22, decay: 0.15 })); }

// ---------- file sounds (spatial): Colin's tentacle voice line, gore SFX (public/sounds/gore/manifest.json) ----------
const bufs = new Map(), loading = new Map();
let listenerPos = [0, 0, 0];
export function audioReady() { return !!ctx; }
export function loadSound(url) {
  if (bufs.has(url)) return Promise.resolve(bufs.get(url));
  if (loading.has(url)) return loading.get(url);
  if (!ctx) return Promise.resolve(null);
  const p = fetch(url).then(r => (r.ok ? r.arrayBuffer() : null)).then(b => (b ? ctx.decodeAudioData(b) : null)).then(b => { bufs.set(url, b); return b; }).catch(() => { bufs.set(url, null); return null; });
  loading.set(url, p); return p;
}
/** Camera position + orientation each frame (spatial file sounds). */
export function setListener(pos, fwd, up) {
  listenerPos = [pos.x, pos.y, pos.z]; if (!ctx) return; const L = ctx.listener;
  if (L.positionX) { L.positionX.value = pos.x; L.positionY.value = pos.y; L.positionZ.value = pos.z; L.forwardX.value = fwd.x; L.forwardY.value = fwd.y; L.forwardZ.value = fwd.z; L.upX.value = up.x; L.upY.value = up.y; L.upZ.value = up.z; }
  else { L.setPosition?.(pos.x, pos.y, pos.z); L.setOrientation?.(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z); }
}
/** Play a decoded buffer at a world position (HRTF panner, distance falloff) through the master volume. Returns { stop, duration }. */
export function playBufferAt(buf, pos, { gain = 1, rate = 1, refDistance = 4 } = {}) {
  if (!ctx || !buf) return null;
  const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
  const g = ctx.createGain(); g.gain.value = gain; s.connect(g);
  if (pos) {
    const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = refDistance; p.rolloffFactor = 1.1; p.maxDistance = 120;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y, pos.z);
    g.connect(p); p.connect(master);
  } else g.connect(master);
  s.start(); return { stop: () => { try { s.stop(); } catch {} }, duration: buf.duration / rate };
}
// gore SFX: the manifest maps a kind (hit, sever, pop, grind, squish, tear, burst) to clip files. Missing -> silent.
let goreManifest = null, goreOn = () => true;
export function initGoreSounds(base, isGoreOn) {
  goreOn = isGoreOn;
  fetch(base + 'sounds/gore/manifest.json').then(r => (r.ok ? r.json() : null)).then(m => { goreManifest = m ? { base: base + 'sounds/gore/', ...m } : null; }).catch(() => {});
}
export function preloadGore() { if (!goreManifest || !ctx) return; for (const files of Object.values(goreManifest.kinds || {})) for (const f of files) loadSound(goreManifest.base + f); }
const ALIAS = { squish: 'crush', burst: 'explode', thud: 'hit', clamp: null, strain: null };
/** Gore sound of a kind at a position (silent when gore is off or no clip exists). */
export function playGore(kind, pos, { gain = 1 } = {}) {
  if (!ctx || !goreManifest || !goreOn()) return;
  const k = goreManifest.kinds?.[kind] ? kind : ALIAS[kind]; const list = k && goreManifest.kinds?.[k]; if (!list?.length) return;
  const url = goreManifest.base + list[Math.floor(Math.random() * list.length)];
  const b = bufs.get(url); const vol = (goreManifest.gain?.[k] ?? 1) * gain;
  if (b) playBufferAt(b, pos, { gain: vol, rate: 0.92 + Math.random() * 0.16 }); else loadSound(url).then(bb => bb && playBufferAt(bb, pos, { gain: vol }));
}
/** Crunchy candy bite + happy chime (not gore: plays with gore off too). */
export function playEat() {
  if (!ctx) return; const t = ctx.currentTime;
  for (let i = 0; i < 4; i++) noise(t + i * 0.11, { type: 'bandpass', freq: 2400 + Math.random() * 1500, q: 1.2, peak: 0.45, decay: 0.06 });
  tone(t + 0.5, { type: 'sine', f0: 660, f1: 990, peak: 0.25, decay: 0.25 }); tone(t + 0.68, { type: 'sine', f0: 990, f1: 1320, peak: 0.2, decay: 0.3 });
}
/** Machine noises (synth, not gore): clamp clank, servo strain. */
export function playMachine(kind) {
  if (!ctx) return; const t = ctx.currentTime;
  if (kind === 'clamp') { noise(t, { freq: 1800, q: 3, peak: 0.5, decay: 0.08 }); tone(t, { type: 'square', f0: 220, f1: 90, peak: 0.2, decay: 0.12 }); }
  else if (kind === 'strain') { tone(t, { type: 'sawtooth', f0: 70, f1: 140, peak: 0.12, decay: 2.5 }); }
  else if (kind === 'saw') { tone(t, { type: 'sawtooth', f0: 900, f1: 1300, peak: 0.08, decay: 1.0 }); }
  else if (kind === 'press') { noise(t, { type: 'lowpass', freq: 300, q: 0.7, peak: 0.6, decay: 0.3 }); tone(t, { type: 'square', f0: 90, f1: 40, peak: 0.25, decay: 0.3 }); }
  else if (kind === 'grind') { for (let i = 0; i < 6; i++) noise(t + i * 0.12, { type: 'lowpass', freq: 600, q: 0.7, peak: 0.35, decay: 0.2 }); }
}

// ---------- rain ambience: looping filtered noise (hiss + low patter); louder in the open, muffled under cover ----------
let rainNodes = null;
/** level 0..1 (0 = off). covered: under a roof/bunker -> lowpassed and quieter. */
export function setRain(level, covered = false) {
  if (!ctx) return;
  if (!rainNodes && level > 0) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 400;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
    const g = ctx.createGain(); g.gain.value = 0;
    const src2 = ctx.createBufferSource(); src2.buffer = noiseBuf; src2.loop = true; src2.playbackRate.value = 0.5;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
    src.connect(hp); hp.connect(lp); src2.connect(bp); bp.connect(lp); lp.connect(g); g.connect(master); src.start(); src2.start();
    rainNodes = { src, src2, lp, g };
  }
  if (!rainNodes) return;
  const t = ctx.currentTime;
  rainNodes.g.gain.setTargetAtTime(level * (covered ? 0.07 : 0.16), t, 0.3);
  rainNodes.lp.frequency.setTargetAtTime(covered ? 650 : 7000, t, 0.3);
}
export function rainState() { return rainNodes ? { gain: rainNodes.g.gain.value, lp: rainNodes.lp.frequency.value } : null; }
