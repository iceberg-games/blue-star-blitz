// Records tools-gore.html (frame-stepped) to an mp4. Usage: node scripts/record-gore-preview.mjs [out.mp4] [seconds]
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const out = process.argv[2] || '/workspace/r6shooter-media/soldier-gore-preview.mp4', secs = Number(process.argv[3] || 14);
const dir = '/tmp/gore-frames'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => console.error('pageerror', e.message));
await p.goto((process.env.BASE || 'http://localhost:5300') + '/tools-gore.html'); await p.waitForFunction(() => window.ready);
for (let i = 0; i < secs * 30; i++) { await p.evaluate(() => window.step(1)); await p.screenshot({ path: `${dir}/f${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 88 }); }
await b.close();
execSync(`ffmpeg -loglevel error -y -framerate 30 -i ${dir}/f%05d.jpg -c:v libx264 -pix_fmt yuv420p -crf 20 ${out}`); console.log('wrote', out);
