import { chromium } from 'playwright';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
await p.goto(`http://localhost:5300/?offline&nowarn&vote=1&desktop&quality=${process.argv[2] || 'low'}`); await sleep(1500);
const rate = () => p.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else r(n / 3); }; requestAnimationFrame(f); }));
await p.click('#btn-war');
for (let i = 0; i < 60; i++) { await sleep(500); if (await p.evaluate(() => window.__game.phase === 'round' && window.__game.local.alive)) break; }
console.log('war fps', await rate());
await p.evaluate(() => { window.__game.fx.scene.getObjectByName('world:trenches').visible = false; });
console.log('no world fps', await rate());
await b.close();
