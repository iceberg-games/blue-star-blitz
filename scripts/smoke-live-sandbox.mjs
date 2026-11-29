// Live GitHub Pages smoke: warning, menu (online UI hidden), gore toggle, sandbox (still/moving, grab+throw, shredder, crusher, clean up), round with bots.
import { chromium, devices } from 'playwright';
const URL = process.env.URL || 'https://iceberg-games.github.io/blue-star-blitz/';
const sleep = (ms) => new Promise(r => setTimeout(r, ms)); let fails = 0;
const ok = (n, c, i = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${i ? '  — ' + i : ''}`); if (!c) fails++; };
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const mobile of [false, true]) {
  const T = mobile ? '[mobile]' : '[desktop]';
  const ctx = await b.newContext(mobile ? { ...devices['iPhone 13'] } : { viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL + '?v=' + Date.now(), { waitUntil: 'load' });
  await p.waitForSelector('#warning:not(.hidden)', { timeout: 20000 }).catch(() => {});
  ok(`${T} warning screen`, /gore and blood/.test(await p.textContent('#warning .warn-text')) && await p.isVisible('#warning'));
  await p.click('#btn-warn-ok'); await p.waitForSelector('#menu:not(.hidden)');
  ok(`${T} menu (Play/Shop/Avatar/Settings/Sandbox), online-only UI hidden`, await p.isVisible('#btn-play') && await p.isVisible('#btn-sandbox') && await p.isVisible('#btn-avatar') && await p.isHidden('#mm-bar') && await p.isHidden('#btn-private'));
  await p.click('#btn-settings'); const g0 = await p.isChecked('#set-gore');
  await p.uncheck('#set-gore'); await p.reload(); await sleep(1500);
  const g1 = await p.evaluate(() => window.__game.fx.gore === false && window.__game.store.get().settings.gore === false);
  ok(`${T} gore toggle on by default, off persists`, g0 && g1 && await p.isHidden('#warning'));
  await p.click('#btn-settings'); await p.check('#set-gore'); await p.click('#settings [data-back]');
  // sandbox
  await p.click('#btn-sandbox'); await sleep(800);
  await p.click('#sb-spawn'); await p.click('#sb-spawn-move');
  const pos0 = await p.evaluate(() => window.__game.sandbox.dummies.map(d => [d.state, d.av.root.position.x, d.av.root.position.z]));
  await sleep(1500);
  const pos1 = await p.evaluate(() => window.__game.sandbox.dummies.map(d => [d.av.root.position.x, d.av.root.position.z]));
  const mv = pos0.map((a, i) => Math.hypot(a[1] - pos1[i][0], a[2] - pos1[i][1]));
  ok(`${T} still + moving dummies`, mv[3] < 0.01 && mv[4] > 1, pos0.map((a, i) => `${a[0]}:${mv[i].toFixed(1)}`).join(' '));
  const drag = async (idx, to) => {
    const from = await p.evaluate((i) => { const r = window.__game.sandbox.dummies[i].av.root.position; return window.__game.project(r.x, 1.5, r.z); }, idx);
    const tgt = await p.evaluate((t) => window.__game.project(...t), to);
    const n0 = await p.evaluate(() => window.__game.sandbox.dummies.length); let held;
    if (mobile) {
      const cdp = await ctx.newCDPSession(p); const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      await tp('touchStart', ...from); for (let k = 1; k <= 8; k++) { await tp('touchMove', from[0] + (tgt[0] - from[0]) * k / 8, from[1] + (tgt[1] - from[1]) * k / 8); await sleep(40); }
      held = await p.evaluate(() => window.__game.sandbox.dummies.some(d => d.state === 'held')); await tp('touchEnd');
    } else {
      await p.mouse.move(...from); await p.mouse.down(); for (let k = 1; k <= 8; k++) { await p.mouse.move(from[0] + (tgt[0] - from[0]) * k / 8, from[1] + (tgt[1] - from[1]) * k / 8); await sleep(40); }
      held = await p.evaluate(() => window.__game.sandbox.dummies.some(d => d.state === 'held')); await p.mouse.up();
    }
    return { held, n0 };
  };
  const r1 = await drag(0, [-5, 0, -2]); await sleep(2500);
  const a1 = await p.evaluate(() => ({ n: window.__game.sandbox.dummies.length, mess: window.__game.fx.mess.size }));
  ok(`${T} grab + throw into shredder`, r1.held && a1.n === r1.n0 - 1 && a1.mess > 20, JSON.stringify(a1));
  const r2 = await drag(0, [5, 0, -2]); await sleep(3200);
  const a2 = await p.evaluate(() => window.__game.sandbox.dummies.length);
  ok(`${T} grab + throw onto crusher`, r2.held && a2 === r2.n0 - 1, `${r2.n0} -> ${a2}`);
  await p.click('#sb-shred'); await sleep(3000); await p.click('#sb-crush'); await sleep(3500);
  await p.screenshot({ path: `/workspace/r6shooter-media/live-sandbox-${mobile ? 'mobile' : 'desktop'}.png` });
  const before = await p.evaluate(() => window.__game.fx.mess.size);
  await p.click('#sb-clean'); await sleep(300);
  const after = await p.evaluate(() => window.__game.fx.mess.size);
  ok(`${T} SHREDDER + CRUSHER buttons, Clean Up`, before > 40 && after === 0, `${before} -> ${after}`);
  await p.click('#sb-exit'); await p.waitForSelector('#menu:not(.hidden)');
  // regular round with bots
  await p.click('#btn-play');
  await p.waitForFunction(() => window.__game.mode === 'game' && window.__game.snap, null, { timeout: 15000 });
  await p.waitForFunction(() => window.__game.phase === 'round', null, { timeout: 40000 }).catch(() => {});
  const r = await p.evaluate(() => ({ phase: window.__game.phase, online: window.__game.online, n: window.__game.snap.pl.length, bots: window.__game.snap.pl.filter(q => q.b).length }));
  ok(`${T} offline round with bots`, r.phase === 'round' && !r.online && r.bots >= 4, JSON.stringify(r));
  await sleep(1500); await p.screenshot({ path: `/workspace/r6shooter-media/live-round-${mobile ? 'mobile' : 'desktop'}.png` });
  ok(`${T} no console errors`, errs.length === 0, errs.slice(0, 3).join(' | '));
  await ctx.close();
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
