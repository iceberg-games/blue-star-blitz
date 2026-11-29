// Live GitHub Pages smoke for the tactical update: warning + gore toggle, menu, war mode (trenches, soldiers, first person,
// hotbar, grenade, locational damage), FFA round, sandbox (shredder/crusher/clean up), no page errors, no localhost; desktop + mobile.
import { chromium, devices } from 'playwright';
const URL = process.env.URL || 'https://iceberg-games.github.io/blue-star-blitz/';
const sleep = (ms) => new Promise(r => setTimeout(r, ms)); let fails = 0;
const ok = (n, c, i = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${i ? '  — ' + i : ''}`); if (!c) fails++; };
const until = async (p, fn, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(200); } return false; };
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [tag, opts] of [['desktop', { viewport: { width: 1280, height: 720 } }], ['mobile', { ...devices['iPhone 13 landscape'] }]]) {
  const ctx = await b.newContext(opts), p = await ctx.newPage(), errs = [], local = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('request', r => { if (/localhost|127\.0\.0\.1|:8850/.test(r.url())) local.push(r.url()); });
  const tap = (sel) => tag === 'mobile' ? p.tap(sel) : p.click(sel);
  await p.goto(URL + (tag === 'mobile' ? '?mobile&quality=low' : '?quality=low'), { waitUntil: 'load' });
  ok(`[${tag}] gore warning on first load`, await until(p, () => !document.getElementById('warning').classList.contains('hidden'), 20000));
  await tap('#btn-warn-ok'); await until(p, () => window.__game?.mode === 'menu');
  ok(`[${tag}] menu with PLAY + SOLDIERS VS EVIL + SANDBOX, online UI hidden`, await p.evaluate(() => ['btn-play', 'btn-war', 'btn-sandbox'].every(id => document.getElementById(id).offsetParent) && document.getElementById('mm-bar').classList.contains('hidden')));
  await tap('#btn-settings'); const g0 = await p.isChecked('#set-gore');
  await p.evaluate(() => { const c = document.getElementById('set-gore'); c.click(); }); const g1 = await p.evaluate(() => window.__game.fx.gore);
  await p.evaluate(() => { document.getElementById('set-gore').click(); }); const g2 = await p.evaluate(() => window.__game.fx.gore);
  ok(`[${tag}] gore toggle on by default, switches off/on`, g0 && g1 === false && g2 === true);
  await p.evaluate(() => document.querySelector('#settings [data-back]').click()); await sleep(300);
  // war mode
  await tap('#btn-war');
  const inRound = await until(p, () => window.__game.phase === 'round' && window.__game.local.alive, 60000);
  const st = await p.evaluate(() => { const g = window.__game, s = g.snap; return { map: s.map, n: s.pl.length, online: g.online, soldiers: g.avatarIds().every(id => g.avatarOf(id).isSoldier), view: g.local.view, slots: document.querySelectorAll('#guns-bar .slot').length }; });
  ok(`[${tag}] war mode: trenches, 12 soldiers, offline bots, first person, 5-slot hotbar`, inRound && st.map === 'trenches' && st.n === 12 && !st.online && st.soldiers && st.view === 'fp' && st.slots === 5, JSON.stringify(st));
  if (tag === 'mobile') { const el = (await p.$$('#guns-bar .slot'))[2]; const bb = await el.boundingBox(); await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); }
  else await p.keyboard.press('Digit3');
  ok(`[${tag}] hotbar selects knife`, await until(p, () => window.__game.local.held === 'knife', 15000));
  await p.evaluate(() => window.__game.throwNade());
  ok(`[${tag}] grenade thrown and explodes`, await until(p, () => window.__game.snap.nd.length > 0, 15000) && await until(p, () => window.__game.snap.nd.length === 0, 60000));
  await p.evaluate(() => { const sim = window.__game.host.sim, me = sim.players.get('me'); me.protectUntil = 0; const bot = [...sim.players.values()].find(x => x.team !== me.team); sim._hit(bot, me, { id: 'rifle' }, [0, 0, 1], 'armR'); });
  ok(`[${tag}] arm hit -> one item only`, await until(p, () => window.__game.local.guns.length === 1, 20000));
  await p.screenshot({ path: `/workspace/r6shooter-media/live-tactical-${tag}.png`, timeout: 90000 });
  await p.evaluate(() => { document.getElementById('btn-leave').click(); }); await until(p, () => window.__game.mode === 'menu');
  // FFA round still works
  await tap('#btn-play');
  ok(`[${tag}] FFA round with bots`, await until(p, () => window.__game.phase === 'round' && window.__game.local.alive && window.__game.snap.pl.filter(x => x.b).length >= 4, 60000));
  await p.evaluate(() => { document.getElementById('btn-leave').click(); }); await until(p, () => window.__game.mode === 'menu');
  // sandbox
  await tap('#btn-sandbox'); await sleep(800);
  await p.evaluate(() => document.getElementById('sb-spawn-move').click());
  const n0 = await p.evaluate(() => window.__game.sandbox.dummies.length);
  await p.evaluate(() => document.getElementById('sb-shred').click());
  const shred = await until(p, () => window.__game.fx.mess.size > 20, 30000);
  await until(p, () => !window.__game.sandbox.busy.shred, 20000);
  await p.evaluate(() => document.getElementById('sb-crush').click());
  const crush = await until(p, () => window.__game.sandbox.dummies.length <= 2, 30000);
  await p.evaluate(() => document.getElementById('sb-clean').click()); await sleep(500);
  const clean = await p.evaluate(() => window.__game.fx.mess.size === 0);
  ok(`[${tag}] sandbox: soldier dummies, shredder, crusher, clean up`, n0 === 4 && shred && crush && clean, JSON.stringify({ n0, shred, crush, clean }));
  ok(`[${tag}] no page/console errors, no localhost requests`, !errs.length && !local.length, errs.slice(0, 3).concat(local.slice(0, 2)).join(' | '));
  await ctx.close();
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
