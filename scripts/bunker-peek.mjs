// Screenshots of the Snow Bunker map at a few spots. node scripts/bunker-peek.mjs [quality]
import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log('CERR', m.text()));
await p.goto(`${process.env.BASE || 'http://localhost:5300'}/?offline&nowarn&desktop&capture&vote=0.1&bots=0&quality=${process.argv[2] || 'medium'}`); await p.waitForFunction(() => window.__game?.step);
await p.evaluate(() => { document.getElementById('btn-bunker').click(); });
await p.waitForFunction(() => window.__game.phase === 'round' || (window.__game.step(5), false), null, { timeout: 60000, polling: 200 });
const spots = [['yard', 0, 30, 0, -0.05], ['portal', 2, 13, 0.1, 0.1], ['hall', 0, 6, 0, 0], ['rift', 0, -7.5, 0, -0.1], ['servers', 15, -8, 0.3, 0], ['gen', 0, -27, Math.PI, -0.05]];
for (const [n, x, z, yaw, pitch] of spots) {
  await p.evaluate(([x, z, yaw, pitch]) => { const g = window.__game, L = g.local; L.p = { x, y: 0, z }; L.yaw = yaw; L.pitch = pitch; L.view = 'fp'; g.step(4); }, [x, z, yaw, pitch]);
  await p.screenshot({ path: `/tmp/bk-${n}.png` });
}
console.log(await p.evaluate(() => ({ map: window.__game.snap.map, rain: window.__rain })));
await b.close();
