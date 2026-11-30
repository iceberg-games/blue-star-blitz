// Records the sandbox tentacle machine (frame-stepped) to an mp4 with Colin's voice line + tear SFX muxed at the
// machine's own beat times. Usage: node scripts/record-tentacle-demo.mjs [out.mp4] [seconds]
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const out = process.argv[2] || '/workspace/r6shooter-media/tentacle-machine-demo.mp4', secs = Number(process.argv[3] || 19);
const BASE = process.env.BASE || 'http://localhost:5300', Q = process.env.Q || 'medium';
const dir = '/tmp/tent-frames'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => console.error('pageerror', e.message));
await p.goto(`${BASE}/?offline&nowarn&desktop&capture&quality=${Q}`); await p.waitForFunction(() => window.__game?.step);
await p.evaluate(() => { const g = window.__game; g.enterSandbox(); g.step(5); const L = g.local; L.p = { x: 1.4, y: 0, z: -10.3 }; L.yaw = 0.22; L.pitch = 0.27; L.view = 'fp'; g.selectSlot(L.guns.length + 2); document.getElementById('sandbox-hud')?.style.setProperty('display', 'none'); g.step(3); g.sandbox.feed('tent'); });
let rigStart = null, tear = null;
for (let i = 0; i < secs * 30; i++) {
  const st = await p.evaluate(() => { const g = window.__game; g.step(1); const r = g.sandbox.rig; return r ? { t: r.t, torn: !!r.torn } : null; });
  if (st && rigStart == null) rigStart = i / 30 - st.t;
  if (st?.torn && tear == null) tear = i / 30;
  await p.screenshot({ path: `${dir}/f${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 86 });
}
await b.close();
const voice = 'public/sounds/tentacle-voice.mp3', rip = 'public/sounds/gore/rip.mp3';
const vd = Math.max(0, Math.round((rigStart ?? 0) * 1000)), td = Math.round((tear ?? (rigStart + 11.2)) * 1000);
console.log('rig start', rigStart, 'tear', tear);
execSync(`ffmpeg -loglevel error -y -framerate 30 -i ${dir}/f%05d.jpg -i ${voice} -i ${rip} -filter_complex "[1:a]adelay=${vd}|${vd},volume=1.6[v];[2:a]adelay=${td}|${td}[r];[v][r]amix=inputs=2:duration=longest:normalize=0,apad[a]" -map 0:v -map "[a]" -c:v libx264 -pix_fmt yuv420p -crf 20 -c:a aac -b:a 160k -t ${secs} ${out}`);
console.log('wrote', out);
