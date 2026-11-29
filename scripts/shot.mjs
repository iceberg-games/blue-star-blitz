// Quick screenshot helper: node scripts/shot.mjs "<query>" out.png [waitMs] [mobile]
import { chromium, devices } from 'playwright';
const [q = '?offline&vote=1', out = '/tmp/shot.png', wait = '2500', mob] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext(mob ? devices['iPhone 13 landscape'] : { viewport: { width: 1280, height: 720 } });
const p = await ctx.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://localhost:5301/' + q); await p.waitForFunction(() => window.__game?.mode === 'menu');
await p.click('#btn-play'); await p.waitForFunction(() => window.__game.phase === 'round', null, { timeout: 20000 });
await new Promise(r => setTimeout(r, Number(wait)));
await p.screenshot({ path: out }); await b.close();
