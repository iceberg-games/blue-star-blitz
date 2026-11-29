// Sandbox: still vs moving dummies, grab/drag/throw with mouse and touch (into shredder + onto crusher).
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:5301';
const sleep = (ms) => new Promise(r => setTimeout(r, ms)); let fails = 0; const errs = [];
const ok = (n, c, i = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${i ? '  — ' + i : ''}`); if (!c) fails++; };
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const touch of [false, true]) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, hasTouch: touch });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(`${BASE}/?offline&nowarn${touch ? '&mobile' : ''}`); await sleep(1500);
  await p.click('#btn-sandbox'); await sleep(800);
  const tag = touch ? '[touch]' : '[mouse]';
  if (!touch) {
    await p.click('#sb-spawn-move'); await p.click('#sb-spawn');
    const st = await p.evaluate(() => window.__game.sandbox.dummies.map(d => d.state));
    const pos0 = await p.evaluate(() => window.__game.sandbox.dummies.map(d => d.av.root.position.toArray()));
    await sleep(1500);
    const pos1 = await p.evaluate(() => window.__game.sandbox.dummies.map(d => d.av.root.position.toArray()));
    const moved = pos0.map((a, i) => Math.hypot(a[0] - pos1[i][0], a[2] - pos1[i][2]));
    ok('moving dummy wanders, still dummies stay put', moved[3] > 1 && moved[4] < 0.01 && moved[0] < 0.01, `states ${st.join(',')} moved ${moved.map(m => m.toFixed(2)).join(',')}`);
  }
  // drag dummy 0 into the shredder via real pointer events
  const drag = async (idx, to) => {
    const from = await p.evaluate((i) => { const r = window.__game.sandbox.dummies[i].av.root.position; return window.__game.project(r.x, 1.5, r.z); }, idx);
    const tgt = await p.evaluate((t) => window.__game.project(...t), to);
    const n0 = await p.evaluate(() => window.__game.sandbox.dummies.length);
    if (touch) {
      const cdp = await ctx.newCDPSession(p);
      const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      await tp('touchStart', ...from);
      for (let k = 1; k <= 8; k++) { await tp('touchMove', from[0] + (tgt[0] - from[0]) * k / 8, from[1] + (tgt[1] - from[1]) * k / 8); await sleep(40); }
      const held = await p.evaluate(() => window.__game.sandbox.dummies.some(d => d.state === 'held'));
      await tp('touchEnd'); return { held, n0 };
    }
    await p.mouse.move(...from); await p.mouse.down();
    for (let k = 1; k <= 8; k++) { await p.mouse.move(from[0] + (tgt[0] - from[0]) * k / 8, from[1] + (tgt[1] - from[1]) * k / 8); await sleep(40); }
    const held = await p.evaluate(() => window.__game.sandbox.dummies.some(d => d.state === 'held'));
    await p.mouse.up(); return { held, n0 };
  };
  const r1 = await drag(0, [-5, 0, -2]);
  await sleep(2500);
  const after = await p.evaluate(() => ({ n: window.__game.sandbox.dummies.length, mess: window.__game.fx.mess.size }));
  ok(`${tag} grab + carry a dummy`, r1.held);
  ok(`${tag} throw into shredder chops it`, after.n === r1.n0 - 1 && after.mess > 20, JSON.stringify(after));
  await p.screenshot({ path: `/workspace/r6shooter-media/launch-shots/10-grab-shred${touch ? '-touch' : ''}.png` });
  const r2 = await drag(0, [5, 0, -2]);
  for (let t = 0; t < 120; t++) { await sleep(100); if (await p.evaluate((n0) => window.__game.sandbox.dummies.length === n0 - 1, r2.n0)) break; }
  const after2 = await p.evaluate(() => ({ n: window.__game.sandbox.dummies.length, busy: window.__game.sandbox.busy.crush }));
  ok(`${tag} throw onto crusher crushes it`, r2.held && after2.n === r2.n0 - 1, JSON.stringify(after2));
  await p.screenshot({ path: `/workspace/r6shooter-media/launch-shots/11-grab-crush${touch ? '-touch' : ''}.png` });
  await ctx.close();
}
ok('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
