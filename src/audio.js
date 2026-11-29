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
