// Snow Bunker smoke (desktop + mobile): menu button, Soldiers vs Evil on the bunker (12 soldiers, teams spawn on the
// surface / generator hall), snowfall outside, muffled ambience under the roof, bots fight, no page errors.
// BASE=http://localhost:5300 node scripts/smoke-bunker.mjs
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:5301';
let fails = 0; const ok = (c, n, x = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${x !== '' ? '  — ' + JSON.stringify(x) : ''}`); if (!c) fails++; };
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const mobile of [false, true]) {
  const tag = mobile ? '[mobile] ' : '[desktop] ';
  const ctx = await b.newContext(mobile ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 620 } });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/favicon|404/.test(m.text()) && errs.push(m.text()));
  await p.goto(`${BASE}/?offline&nowarn&capture&quality=low${mobile ? '&mobile' : '&desktop'}`); await p.waitForFunction(() => window.__game?.step);
  ok(await p.evaluate(() => !!document.getElementById('btn-bunker')?.offsetParent), tag + 'menu shows SNOW BUNKER');
  await p.evaluate(() => document.getElementById('btn-bunker').click());
  await p.waitForFunction(() => { const g = window.__game; g.step(10); return g.phase === 'round' && g.local.alive; }, null, { timeout: 60000, polling: 100 });
  const st = await p.evaluate(() => { const g = window.__game, s = g.snap, me = s.pl.find(x => x.id === g.myId); return { map: s.map, mode: s.mode, n: s.pl.length, soldiers: g.avatarIds().every(id => g.avatarOf(id).isSoldier), z: g.local.p.z }; });
  ok(st.map === 'bunker' && st.n === 12 && st.soldiers && (st.z > 20 || st.z < -26), tag + 'Soldiers vs Evil on the Snow Bunker: 12 soldiers, team spawn', st);
  const amb = await p.evaluate(() => { const g = window.__game, L = g.local; L.p = { x: 0, y: 0, z: 28 }; g.step(30); const out = { ...window.__rain }; L.p = { x: 0, y: 0, z: -4 }; g.step(30); return { out, inside: { ...window.__rain } }; });
  ok(amb.out.covered === false && amb.inside.covered === true && amb.inside.lp < amb.out.lp, tag + 'storm ambience: open outside, muffled under the bunker roof', amb);
  if (!mobile) {
    const k = await p.evaluate(() => { const g = window.__game; let n = 0; for (let i = 0; i < 40; i++) { g.step(15); } return g.snap.pl.reduce((t, x) => t + x.k, 0); });
    ok(k > 0, tag + 'bots navigate the bunker and fight', k);
  }
  ok(errs.length === 0, tag + 'no page/console errors', errs.slice(0, 4));
  await ctx.close();
}
await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
