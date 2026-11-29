import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://localhost:5300/demo2.html?capture=1'); await p.waitForFunction(() => window.__step);
const at = [5.0];
for (const T of at) { await p.evaluate((T) => { while (window.__t < T) window.__step(); }, T); await p.screenshot({ path: `/tmp/peek-${T}.png` }); }
await b.close(); console.log('ok');
