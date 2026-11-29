// Smoke-test the live GitHub Pages build: menu, a round with bots, no console errors, no localhost requests; desktop + mobile.
import { chromium, devices } from 'playwright';
const URL = process.env.URL || 'https://iceberg-games.github.io/blue-star-blitz/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let fail = 0;
for (const [label, opts] of [['desktop', { viewport: { width: 1280, height: 720 } }], ['mobile', devices['iPhone 13 landscape']]]) {
  const ctx = await b.newContext(opts), p = await ctx.newPage(), errs = [], local = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('request', r => { if (/localhost|127\.0\.0\.1|:8850/.test(r.url())) local.push(r.url()); });
  await p.goto(URL + (label === 'mobile' ? '?mobile' : ''), { waitUntil: 'load' });
  await p.waitForFunction(() => window.__game?.mode === 'menu', null, { timeout: 20000 });
  const title = await p.title(), menu = await p.isVisible('#btn-play') && await p.isVisible('#btn-shop') && await p.isVisible('#btn-settings');
  label === 'mobile' ? await p.tap('#btn-play') : await p.click('#btn-play');
  await p.waitForFunction(() => window.__game.phase === 'vote', null, { timeout: 10000 });
  await p.waitForFunction(() => window.__game.phase === 'round', null, { timeout: 25000 });
  await p.waitForTimeout(2500);
  const st = await p.evaluate(() => ({ online: window.__game.online, bots: window.__game.snap.pl.filter(x => x.b).length, alive: window.__game.local.alive, map: window.__game.snap.map }));
  const touch = label === 'mobile' ? await p.isVisible('#touch-stick') && await p.isVisible('#touch-shoot') : true;
  await p.screenshot({ path: `/workspace/r6shooter-media/live-${label}.png` });
  const pass = menu && title === 'Blue Star Blitz' && !st.online && st.bots >= 4 && st.alive && touch && !errs.length && !local.length;
  if (!pass) fail++;
  console.log(`${pass ? 'PASS' : 'FAIL'} ${label}: title="${title}" menu=${menu} round map=${st.map} bots=${st.bots} alive=${st.alive} offline=${!st.online} touch=${touch} errors=${errs.length} localhostReqs=${local.length}`, errs.slice(0, 3));
  await ctx.close();
}
await b.close(); process.exit(fail ? 1 : 0);
