// Renders demo.html frame-by-frame (fixed 30 fps) and stitches an mp4 with ffmpeg.
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const out = process.argv[2] || '/workspace/r6shooter-media/launch-demo.mp4';
const dir = '/tmp/sbs-frames2'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', e => console.error('pageerror', e.message));
await page.goto('http://localhost:5300/demo2.html?capture=1');
await page.waitForFunction(() => window.__step);
const N = Number(process.env.FRAMES || 615);
for (let i = 0; i < N; i++) {
  await page.evaluate(() => window.__step());
  await page.screenshot({ path: `${dir}/f${String(i).padStart(4, '0')}.png` });
}
await browser.close();
execSync(`ffmpeg -v error -y -framerate 30 -i ${dir}/f%04d.png -c:v libx264 -pix_fmt yuv420p -crf 20 ${out}`);
console.log('wrote', out);
