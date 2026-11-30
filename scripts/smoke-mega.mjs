// Mega Machine smoke: run the whole line frame-stepped (gore on), check every station ran, the candy dropped and can
// be eaten; then gore off = poof; Clean Up resets. Screenshots per station -> /tmp/mega-shots. Usage: node scripts/smoke-mega.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:5300', SHOTS = process.env.SHOTS !== '0';
const dir = '/tmp/mega-shots'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(`${BASE}/?offline&nowarn&desktop&capture&novm`); await p.waitForFunction(() => window.__game?.step);
await p.evaluate(() => { const g = window.__game; g.enterSandbox(); g.step(5); g.fx.gore = true; });
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
ok(await p.evaluate(() => window.__game.sandbox.megaRun()), 'MEGA button starts a run');
let t = 0, lastIdx = -2, hud = null, maxT = 0;
for (let i = 0; i < (process.env.QUICK ? 0 : 30 * 160); i++) {
  const s = await p.evaluate(() => { const g = window.__game, m = g.sandbox.mega; g.step(1); return { run: !!m.run, idx: m.run?.idx, ph: m.run?.phase, pt: m.run?.pt, cs: document.body.classList.contains('cutscene'), skip: !document.getElementById('sb-skip').classList.contains('hidden'), sub: document.getElementById('subtitle').textContent, dream: m.dream }; });
  t = i / 30; if (!s.run) break; maxT = t;
  if (i === 60) hud = s;
  if (SHOTS && (s.idx !== lastIdx && s.ph === 'station' || (s.ph === 'station' && Math.abs(s.pt - 3) < 0.017) || (s.idx === 9 && Math.abs(s.pt - 8.6) < 0.017) || (s.idx === 6 && [2.5, 5, 7, 8.3, 10.2].some(x => Math.abs(s.pt - x) < 0.017)))) await p.screenshot({ path: `${dir}/s${String(s.idx + 1).padStart(2, '0')}-${s.pt.toFixed(1)}.jpg`, type: 'jpeg', quality: 70 });
  lastIdx = s.idx;
}
if (process.env.QUICK) await p.evaluate(() => { const g = window.__game; g.step(40); g.sandbox.mega.skip(); });
const st = await p.evaluate(() => window.__game.sandbox.mega.lastStats);
console.log('run length', maxT.toFixed(1), 's', JSON.stringify(st));
ok(hud?.cs && hud?.skip, 'cutscene: HUD hidden + SKIP shown');
ok(maxT > 85 && maxT < 125, 'full run 90-120 s (' + maxT.toFixed(1) + ')');
ok(st?.stations?.length === 10, '10 stations visited');
ok(st?.limbs === 4 && st?.shirt && st?.hair && st?.skull && st?.brain && st?.candy && st?.sim, 'finale: 4 limbs, shirt, hair, skull, brain, candy + simulation');
await p.evaluate(() => window.__game.step(60));
const candy = await p.evaluate(() => { const g = window.__game, c = g.sandbox.mega.candies[0]; if (!c) return null; const q = c.mesh.position; g.setPos(q.x, 0, q.z); g.step(3); return { left: g.sandbox.mega.candies.length, eaten: g.sandbox.mega.stats.eaten || 0, fast: g.local.candyUntil > performance.now() }; });
if (SHOTS) await p.screenshot({ path: `${dir}/z-eat.jpg`, type: 'jpeg', quality: 70 });
ok(candy && candy.eaten === 1 && candy.left === 0 && candy.fast, 'candy drops, player eats it (sugar rush) ' + JSON.stringify(candy));
// gore off -> poof
const poof = await p.evaluate(() => { const g = window.__game, m = g.sandbox.mega; g.sandbox.cleanUp(); g.fx.gore = false; m.reset(); g.sandbox.megaRun(); g.step(90); const r = { stats: m.lastStats, run: !!m.run }; g.fx.gore = true; return r; });
ok(poof.stats?.poof && !poof.run, 'gore off: poof on the deck');
// skip + clean up
const sk = await p.evaluate(() => { const g = window.__game, m = g.sandbox.mega, started = g.sandbox.megaRun(); g.step(30); const t0 = performance.now(); m.skip(); const ms = performance.now() - t0; g.step(2); const after = !!m.run; g.sandbox.cleanUp(); return { started, stats: m.lastStats?.stations?.length, after, ms, candies: m.candies.length, cs: document.body.classList.contains('cutscene') }; });
ok(sk.started && sk.stats === 10 && !sk.after && sk.candies === 0 && !sk.cs, 'SKIP ends the run, Clean Up clears the candy ' + JSON.stringify(sk));
// walk-in: a wandering dummy put on the LOAD pad
const walk = await p.evaluate(() => { const g = window.__game, sb = g.sandbox, d = sb.spawn(true); d.av.root.position.set(35, 0, -20); d.goal = null; g.step(3); const r = !!sb.mega.run; sb.cleanUp(); return r; });
ok(walk, 'walk onto LOAD pad starts the machine');
ok(errs.length === 0, 'no page errors ' + errs.slice(0, 3).join(' | '));
await b.close();
