import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => console.log('ERR', e.message, e.stack?.split('\n').slice(0,3).join(' | '))); p.on('console', m => m.type() === 'error' && console.log('CERR', m.text()));
await p.goto('http://localhost:5300/?offline&nowarn&desktop&capture&quality=low'); await p.waitForFunction(() => window.__game?.step);
await p.evaluate(() => { window.__game.enterSandbox(); window.__game.step(5); });
const which = process.argv[2] || 'tent', times = process.argv.slice(3).map(Number);
await p.evaluate((w) => { const g = window.__game, L = g.local; const pos = w === 'tent' ? [0, -7] : w === 'shred' ? [-15, -0.3] : [15, 2]; L.p = { x: pos[0], y: 0, z: pos[1] }; L.yaw = 0; L.pitch = w === 'shred' ? -0.75 : 0.05; L.view = w === 'shred' ? 'fp' : 'tp'; g.step(3); g.sandbox.feed(w); }, which);
let cur = 0;
for (const t of times) { const n = Math.round((t - cur) * 30); await p.evaluate((n) => { const g = window.__game; for (let i = 0; i < n; i++) { g.step(1); } }, n); cur = t; await p.screenshot({ path: `/tmp/m-${which}-${t}.png` }); }
console.log(await p.evaluate(() => document.getElementById('subtitle').textContent));
await b.close();
