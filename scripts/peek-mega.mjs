import { chromium } from 'playwright';
const marks = JSON.parse(process.argv[2]);   // [[idx, pt], ...]
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => console.error('pageerror', e.message));
await p.goto(`http://localhost:5300/?offline&nowarn&desktop&capture&novm`); await p.waitForFunction(() => window.__game?.step);
await p.evaluate(() => { const g = window.__game; g.enterSandbox(); g.step(5); g.fx.gore = true; g.sandbox.megaRun(); });
for (const [idx, pt] of marks) {
  await p.evaluate(([idx, pt]) => { const g = window.__game, m = g.sandbox.mega; let n = 0; while (m.run && !(m.run.idx === idx && m.run.phase === 'station' && m.run.pt >= pt) && n++ < 9000) { g.sandbox.update(1 / 30); g.fx.update?.(1 / 30); } m.cam = null; g.step(2); }, [idx, pt]);
  await p.screenshot({ path: `/tmp/pk-${idx + 1}-${pt}.jpg`, type: 'jpeg', quality: 75 });
}
await b.close();
