// Records a sandbox device (frame-stepped) to an mp4 with the gore SFX it actually triggered (and Colin's voice line 2
// for the stab rig) muxed at their frame times. Usage: node scripts/record-device-demo.mjs stab|saw|cage out.mp4 [secs]
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const which = process.argv[2] || 'stab', out = process.argv[3] || `/workspace/r6shooter-media/${which}-demo.mp4`, secs = Number(process.argv[4] || { stab: 10.5, saw: 11, cage: 16 }[which]);
const BASE = process.env.BASE || 'http://localhost:5300', Q = process.env.Q || 'medium';
const dir = `/tmp/${which}-frames`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => console.error('pageerror', e.message));
await p.goto(`${BASE}/?offline&nowarn&desktop&capture&novm&quality=${Q}`); await p.waitForFunction(() => window.__game?.step);
await p.addStyleTag({ content: '#hud,#hotbar,#sandbox-hud,#crosshair,#toast,#sb-skip{display:none!important}' });
await p.evaluate((w) => {
  const g = window.__game; g.enterSandbox(); g.step(5); const L = g.local; L.view = 'fp'; g.selectSlot(L.guns.length + 2);
  window.__sfxLog = []; window.__f = 0; const fs0 = g.fx.sound; g.fx.sound = (k, pos) => { window.__sfxLog.push([window.__f, k]); fs0(k, pos); };
  if (w === 'cage') { L.p = { x: 17, y: 0, z: -9 }; L.yaw = -Math.PI / 2; L.pitch = 0; }
  g.step(3);
}, which);
// camera paths (FP player camera); the cage uses its own cutscene camera
const lerp = (a, b, k) => a + (b - a) * k, ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const camAt = (t) => {
  if (which === 'stab') { if (t < 7.4) { const k = ease(t / 7.4); return [lerp(8.4, 10.3, k), lerp(19.9, 21.2, k), lerp(-2.41, -2.55, k), lerp(0.12, 0.16, k)]; } return [12.7, 22.0, 2.86, 0.08]; }
  if (which === 'saw') { const k = ease(t / 11); return [lerp(-10.2, -9.6, k), lerp(26.9, 26.0, k), 0.93, -0.32]; }
  return null;
};
let voiceAt = null;
await p.evaluate((w) => { window.__game.sandbox[w](); }, which);
for (let i = 0; i < secs * 30; i++) {
  const c = camAt(i / 30);
  const v = await p.evaluate((c) => { const g = window.__game; window.__f++; if (c) { const L = g.local; L.p = { x: c[0], y: 0, z: c[1] }; L.yaw = c[2]; L.pitch = c[3]; } g.step(1); return window.__voice2 || 0; }, c);
  if (v && voiceAt == null) voiceAt = (i - 1) / 30;
  await p.screenshot({ path: `${dir}/f${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 86 });
}
const log = await p.evaluate(() => window.__sfxLog);
await b.close();
// SFX clips per kind (first file of the manifest list; aliases like the game)
const man = JSON.parse(fs.readFileSync('public/sounds/gore/manifest.json', 'utf8')).kinds, ALIAS = { squish: 'crush', burst: 'explode', thud: 'hit' };
const ev = []; const lastK = {};
for (const [f, k0] of log) { const k = man[k0] ? k0 : ALIAS[k0]; if (!k) continue; const t = (f - 1) / 30; if (lastK[k] != null && t - lastK[k] < 0.25) continue; lastK[k] = t; const list = man[k]; ev.push([t, 'public/sounds/gore/' + list[ev.length % list.length]]); }
const inputs = [], filt = []; let n = 1;
if (which === 'stab' && voiceAt != null) { inputs.push('public/sounds/stab-voice.mp3'); const d = Math.round(voiceAt * 1000); filt.push(`[${n}:a]adelay=${d}|${d},volume=1.7[a${n}]`); n++; }
for (const [t, f] of ev.slice(0, 40)) { inputs.push(f); const d = Math.max(0, Math.round(t * 1000)); filt.push(`[${n}:a]adelay=${d}|${d},volume=0.8[a${n}]`); n++; }
console.log('voice at', voiceAt, 'sfx', ev.length);
const mix = filt.length ? `${filt.join(';')};${Array.from({ length: n - 1 }, (_, i) => `[a${i + 1}]`).join('')}amix=inputs=${n - 1}:duration=longest:normalize=0,alimiter=limit=0.95,apad[a]` : 'anullsrc=r=44100:cl=stereo[a]';
execSync(`ffmpeg -loglevel error -y -framerate 30 -i ${dir}/f%05d.jpg ${inputs.map(f => `-i ${f}`).join(' ')} -filter_complex "${mix}" -map 0:v -map "[a]" -c:v libx264 -pix_fmt yuv420p -crf 20 -c:a aac -b:a 160k -t ${secs} ${out}`);
console.log('wrote', out);
