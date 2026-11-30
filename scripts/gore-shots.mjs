import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log('CERR', m.text()));
await p.goto('http://localhost:5300/tools-gore.html'); await p.waitForFunction(() => window.ready);
const ts = process.argv.slice(2).map(Number); let cur = 0;
for (const t of ts) { const n = Math.round((t - cur) * 30); for (let i = 0; i < n; i++) await p.evaluate(() => window.step(1)); cur = t; await p.screenshot({ path: `/tmp/g-${t}.png` }); }
await b.close();
