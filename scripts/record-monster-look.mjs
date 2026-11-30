// Orbiting look at the two cage monsters idling (no gore). node scripts/record-monster-look.mjs [out] [secs]
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const out = process.argv[2] || '/workspace/r6shooter-media/monster-look.mp4', secs = Number(process.argv[3] || 7);
const BASE = process.env.BASE || 'http://localhost:5300', dir = '/tmp/look-frames'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => console.error('pageerror', e.message));
await p.goto(`${BASE}/?offline&nowarn&desktop&capture&novm&quality=medium`); await p.waitForFunction(() => window.__game?.step);
await p.addStyleTag({ content: '#hud,#hotbar,#sandbox-hud,#crosshair,#toast,#subtitle{display:none!important}' });
await p.evaluate(() => { const g = window.__game; g.enterSandbox(); g.step(5); g.local.view = 'fp'; for (const d of g.sandbox.dummies) d.av.root.visible = false; g.step(3); });
for (let i = 0; i < secs * 30; i++) {
  await p.evaluate((i) => {
    const g = window.__game, cx = 25.6, cz = -9, a = -2.2 + (i / 30) * 0.42, R = 5.4, L = g.local;
    const x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R; L.p = { x, y: 0, z }; L.yaw = Math.atan2(-(cx - x), -(cz - z)); L.pitch = -0.12; g.step(1);
    g.fx.camera; const c = window.__game; void c;
  }, i);
  await p.screenshot({ path: `${dir}/f${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 88 });
}
await b.close();
execSync(`ffmpeg -loglevel error -y -framerate 30 -i ${dir}/f%05d.jpg -c:v libx264 -pix_fmt yuv420p -crf 19 ${out}`);
console.log('wrote', out);
