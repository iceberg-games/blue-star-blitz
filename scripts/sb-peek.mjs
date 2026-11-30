import { chromium } from 'playwright';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => console.log('ERR', e.message, e.stack?.split('\n')[1])); p.on('console', m => m.type() === 'error' && console.log('CERR', m.text()));
await p.goto('http://localhost:5300/?offline&nowarn&desktop&capture&quality=low'); await p.waitForFunction(() => window.__game?.step);
await p.evaluate(() => { window.__game.enterSandbox(); window.__game.step(10); });
console.log(await p.evaluate(() => ({ mode: window.__game.mode, phase: window.__game.phase, view: window.__game.local.view, d: window.__game.sandbox.dummies.length, p: window.__game.local.p })));
await p.screenshot({ path: '/tmp/sb0.png' });
const shots = process.argv.slice(2);
for (const s of shots) { await p.evaluate(s); await p.screenshot({ path: `/tmp/sb-${shots.indexOf(s)+1}.png` }); }
await b.close();
