// Records the full Mega Machine run (forced cutscene camera, gore on), then the player walking up to the brain candy and
// eating it, to an mp4 with the gore/machine SFX it triggered muxed at their frame times.
// Usage: node scripts/record-mega-demo.mjs [/workspace/r6shooter-media/mega-machine-demo.mp4]
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
// MONTAGE=1: progress cut - skips the conveyor travel and keeps only the first seconds of stations 1-6 (full sim + finale).
const MONTAGE = !!process.env.MONTAGE, KEEP = [3.5, 3.5, 3.5, 3.5, 3.5, 3.5, 99, 99, 99, 99];
const out = process.argv[2] || '/workspace/r6shooter-media/mega-machine-demo.mp4', BASE = process.env.BASE || 'http://localhost:5300', FPS = 30;
const dir = '/tmp/mega-frames'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => console.error('pageerror', e.message));
await p.goto(`${BASE}/?offline&nowarn&desktop&capture&novm&quality=medium`); await p.waitForFunction(() => window.__game?.step);
await p.addStyleTag({ content: '#hud,#hotbar,#sandbox-hud,#crosshair,#sb-skip{display:none!important}' });
await p.evaluate(() => {
  const g = window.__game; g.enterSandbox(); g.step(5); const L = g.local; L.view = 'fp'; g.fx.gore = true;
  window.__log = []; window.__f = 0; const fs0 = g.fx.sound; g.fx.sound = (k, pos) => { if (window.__rec !== false) window.__log.push([window.__f, k]); fs0(k, pos); };
  const s0 = g.sandbox.sound; g.sandbox.sound = (k, pos) => { if (['clamp', 'strain', 'saw', 'press'].includes(k) && window.__rec !== false) window.__log.push([window.__f, 'm:' + k]); s0(k, pos); };
  L.p = { x: 34, y: 0, z: -14 }; g.step(2); g.sandbox.megaRun();
});
let i = 0, ended = null, eatAt = null;
const shot = () => p.screenshot({ path: `${dir}/f${String(i++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 84 });
for (; i < FPS * 140;) {
  if (MONTAGE) await p.evaluate((KEEP) => { const g = window.__game, m = g.sandbox.mega, inWin = () => !m.run || m.run.phase === 'fly' || (m.run.phase === 'station' && m.run.pt < KEEP[m.run.idx]);
    if (inWin()) return; window.__rec = false; let n = 0; while (!inWin() && n++ < 9000) { g.sandbox.update(1 / 30); g.fx.update(1 / 30); } window.__rec = true; m.cam = null; }, KEEP);
  const s = await p.evaluate(() => { const g = window.__game; window.__f++; g.step(1); return !!g.sandbox.mega.run; });
  await shot(); if (!s) { ended = i / FPS; break; }
}
// control handed back: walk to the candy and eat it (~5 s)
const c0 = await p.evaluate(() => { const g = window.__game, c = g.sandbox.mega.candies[0]?.mesh.position; return c ? [c.x, c.z] : null; });
if (c0) {
  const start = [c0[0] - 1.5, c0[1] + 6];
  for (let k = 0; k < FPS * 5; k++) {
    const q = Math.min(1, k / (FPS * 3.2)), x = start[0] + (c0[0] - start[0]) * q, z = start[1] + (c0[1] - start[1]) * q;
    const eaten = await p.evaluate(([x, z, cx, cz]) => { const g = window.__game, L = g.local; window.__f++; L.p = { x, y: 0, z }; L.yaw = Math.atan2(-(cx - x), -(cz - z)) || L.yaw; L.pitch = -0.45; g.step(1); return g.sandbox.mega.stats.eaten || 0; }, [x, z, c0[0], c0[1] - 0.01]);
    if (eaten && eatAt == null) eatAt = i / FPS;
    await shot();
  }
}
const log = await p.evaluate(() => window.__log);
await b.close();
const secs = i / FPS;
// eat sound: crunchy noise bursts + a two-note chime
execSync(`ffmpeg -loglevel error -y -f lavfi -i "anoisesrc=d=0.45:c=pink:a=0.5" -f lavfi -i "sine=f=990:d=0.5" -filter_complex "[0:a]volume='if(lt(mod(t,0.11),0.05),1,0)':eval=frame,highpass=f=1800[n];[1:a]adelay=500|500,volume=0.25[s];[n][s]amix=inputs=2:duration=longest:normalize=0[a]" -map "[a]" -ar 44100 /tmp/eat.wav`);
const man = JSON.parse(fs.readFileSync('public/sounds/gore/manifest.json', 'utf8')).kinds, ALIAS = { squish: 'crush', burst: 'explode', thud: 'hit', 'm:press': 'hit', 'm:saw': 'grind' };
const ev = [], lastK = {};
for (const [f, k0] of log) { const k = man[k0] ? k0 : ALIAS[k0]; if (!k) continue; const t = (f - 1) / FPS; if (lastK[k] != null && t - lastK[k] < 0.3) continue; lastK[k] = t; const list = man[k]; ev.push([t, 'public/sounds/gore/' + list[ev.length % list.length], k0.startsWith('m:') ? 0.45 : 0.8]); }
if (eatAt != null) ev.push([eatAt, '/tmp/eat.wav', 1.4]);
const inputs = [], filt = []; let n = 1;
for (const [t, f, v] of ev.slice(0, 260)) { inputs.push(f); const d = Math.max(0, Math.round(t * 1000)); filt.push(`[${n}:a]adelay=${d}|${d},volume=${v}[a${n}]`); n++; }
fs.writeFileSync('/tmp/mega-mix.txt', `${filt.join(';')};${Array.from({ length: n - 1 }, (_, k) => `[a${k + 1}]`).join('')}amix=inputs=${n - 1}:duration=longest:normalize=0,alimiter=limit=0.95,apad[a]`);
console.log('run ended at', ended, 's; eat at', eatAt, 's; sfx', ev.length, '; total', secs.toFixed(1), 's');
execSync(`ffmpeg -loglevel error -y -framerate ${FPS} -i ${dir}/f%05d.jpg ${inputs.map(f => `-i ${f}`).join(' ')} -filter_complex_script /tmp/mega-mix.txt -map 0:v -map "[a]" -c:v libx264 -pix_fmt yuv420p -crf 22 -preset veryfast -c:a aac -b:a 160k -t ${secs} ${out}`, { maxBuffer: 1 << 26 });
console.log('wrote', out);
