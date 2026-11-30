// Records: carry a soldier dummy with the grab tool to the grinder pit and drop him in (frame-stepped, close camera),
// grinding with blood + organs, mixed with the gore grinder SFX. node scripts/record-shredder-demo.mjs [out] [secs]
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const out = process.argv[2] || '/workspace/r6shooter-media/shredder-demo.mp4', secs = Number(process.argv[3] || 13);
const BASE = process.env.BASE || 'http://localhost:5300', Q = process.env.Q || 'medium';
const dir = '/tmp/shred-frames'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => console.error('pageerror', e.message));
await p.goto(`${BASE}/?offline&nowarn&desktop&capture&quality=${Q}`); await p.waitForFunction(() => window.__game?.step);
await p.evaluate(() => {
  const g = window.__game, s = g.sandbox; g.enterSandbox(); g.step(5); document.getElementById('sandbox-hud').style.display = 'none';
  const L = g.local; L.view = 'fp'; L.p = { x: -15, y: 0, z: 3.6 }; L.yaw = 0; L.pitch = -0.15; g.selectSlot(L.guns.length + 2);
  for (const d of s.dummies) d.av.root.position.x += 30;                // move the starting dummies out of the shot
  const d = s.spawn(false, L.p); d.av.root.position.set(-15, 0, 1.6); d.state = 'idle'; g.step(3);
  d.state = 'held'; d.vel = d.av.root.position.clone().set(0, 0, 0); window.__d = d; window.__t = 0;
});
let grindAt = null;
for (let i = 0; i < secs * 30; i++) {
  const r = await p.evaluate((i) => {
    const g = window.__game, s = g.sandbox, L = g.local, d = window.__d, t = i / 30;
    if (t < 2.6) L.p.z = 3.6 - Math.min(1, t / 2.4) * 3.0;                       // walk to the rail carrying him
    L.pitch = t < 2.9 ? -0.32 : L.pitch + ((-0.95) - L.pitch) * 0.1; if (t > 2.9) L.p.z += (-0.9 - L.p.z) * 0.05;
    if (d.state === 'held') { const R = d.av.root; R.position.set(L.p.x + 0.7, 1.0 + Math.sin(t * 6) * 0.05, L.p.z - 1.9); R.rotation.set(Math.sin(t * 5) * 0.1, Math.PI, Math.sin(t * 3.3) * 0.1); }
    if (i === Math.round(2.9 * 30)) { s.throwIt(d, d.av.root.position.clone().set(0, 1.2, -0.4)); d.av.root.position.set(-15, 2.3, -3.7); }   // toss over the rail into the pit
    g.step(1); return { grind: !!s.grind, st: d.state };
  }, i);
  if (r.grind && grindAt == null) grindAt = i / 30;
  await p.screenshot({ path: `${dir}/f${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 86 });
}
await b.close();
console.log('grind start', grindAt);
const man = JSON.parse(fs.readFileSync('public/sounds/gore/manifest.json', 'utf8'));
const pick = (k) => { const v = man.kinds?.[k] || []; const f = Array.isArray(v) ? v[0] : v; return f ? 'public/sounds/gore/' + (typeof f === 'string' ? f : f.file) : null; };
const g1 = pick('grind') || 'public/sounds/gore/splash-flowing-1.mp3', g2 = pick('squish') || pick('crush') || 'public/sounds/gore/squish-1.mp3';
const gd = Math.round((grindAt ?? 3.4) * 1000);
execSync(`ffmpeg -loglevel error -y -framerate 30 -i ${dir}/f%05d.jpg -i ${g1} -i ${g2} -i ${g1} -filter_complex "[1:a]adelay=${gd}|${gd}[a1];[2:a]adelay=${gd + 300}|${gd + 300}[a2];[3:a]adelay=${gd + 2500}|${gd + 2500}[a3];[a1][a2][a3]amix=inputs=3:duration=longest:normalize=0,apad[a]" -map 0:v -map "[a]" -c:v libx264 -pix_fmt yuv420p -crf 20 -c:a aac -b:a 160k -t ${secs} ${out}`);
console.log('wrote', out, 'sfx', g1, g2);
