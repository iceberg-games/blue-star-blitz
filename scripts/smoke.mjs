// Headless smoke test: menu -> vote -> round with bots -> kill awards coins -> shop purchase,
// mobile viewport controls, and a 2-client multiplayer kill against the local server.
//   BASE=http://localhost:5301 WS=ws://localhost:8850 node scripts/smoke.mjs
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:5301';
const WS = process.env.WS || 'ws://localhost:8850';
const SHOTS = '/workspace/r6shooter-media/smoke'; fs.mkdirSync(SHOTS, { recursive: true });
const results = []; const ok = (name, pass, info = '') => { results.push({ name, pass, info }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...opts });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return page;
}
const g = (page, expr, arg) => page.evaluate(expr, arg);
async function waitPhase(page, phase, ms = 20000) { await page.waitForFunction((p) => window.__game?.phase === p, phase, { timeout: ms }); }
async function killSomeone(page, ms = 45000) {
  const start = Date.now(), c0 = await g(page, () => window.__game.store.get().coins);
  while (Date.now() - start < ms) {
    const st = await g(page, () => ({ alive: window.__game.local.alive, phase: window.__game.phase }));
    if (st.alive && st.phase === 'round') {
      const id = await g(page, () => window.__game.aimAtNearest());
      if (id) { await sleep(60); await g(page, () => window.__game.aimAtNearest()); await page.mouse.click(640, 360); }
    }
    await sleep(450);
    const kills = await g(page, () => window.__game.snap.pl.find(p => p.id === window.__game.myId)?.k || 0);
    if (kills > 0) { await sleep(200); const c = await g(page, () => window.__game.store.get().coins); return { coins: c, gained: c - c0 }; }
  }
  return null;
}

// ---------- 1. offline flow ----------
{
  const page = await newPage();
  await page.goto(`${BASE}/?quality=low&offline&nowarn&vote=3&round=90&results=3`);
  await page.waitForFunction(() => window.__game?.mode === 'menu');
  ok('menu shows Play / Shop / Settings', await page.isVisible('#btn-play') && await page.isVisible('#btn-shop') && await page.isVisible('#btn-settings'));
  await page.screenshot({ path: `${SHOTS}/1-menu.png` });
  await page.click('#btn-play');
  await waitPhase(page, 'vote', 8000);
  await page.waitForSelector('.vote-card');
  const cards = await page.$$eval('.vote-card', els => els.map(e => e.dataset.map));
  ok('vote screen with 2 maps', cards.length === 2, cards.join(', '));
  await page.click(`.vote-card[data-map="${cards[1]}"]`);
  await sleep(300);
  await page.screenshot({ path: `${SHOTS}/2-vote.png` });
  const mine = await g(page, () => window.__game.snap.votes[window.__game.myId]);
  ok('my vote counted', mine === cards[1], mine);
  await waitPhase(page, 'round', 10000);
  await sleep(1500);
  const info = await g(page, () => ({ map: window.__game.snap.map, n: window.__game.snap.pl.length, bots: window.__game.snap.pl.filter(p => p.b).length, alive: window.__game.local.alive }));
  ok('round started with bots', info.bots >= 4 && info.alive, JSON.stringify(info));
  await page.screenshot({ path: `${SHOTS}/3-round.png` });
  // bots move
  const p0 = await g(page, () => window.__game.snap.pl.filter(p => p.b).map(p => [p.x, p.z]));
  await sleep(2000);
  const p1 = await g(page, () => window.__game.snap.pl.filter(p => p.b).map(p => [p.x, p.z]));
  const moved = p0.filter((a, i) => p1[i] && Math.hypot(a[0] - p1[i][0], a[1] - p1[i][1]) > 1).length;
  ok('bots navigate the map', moved >= 2, `${moved} bots moved >1m in 2s`);
  // kill (simulated pointer lock; the click goes through the real input/shoot path)
  await g(page, () => { window.__game.input.locked = true; });
  const k = await killSomeone(page);
  ok('kill awards coins', !!k && k.gained >= 10, k ? `+${k.gained} coins (total ${k.coins})` : 'no kill in time');
  await sleep(250);
  await page.screenshot({ path: `${SHOTS}/4-kill.png` });
  await sleep(700);
  await page.screenshot({ path: `${SHOTS}/4b-ragdoll.png` });
  // leave -> shop purchase
  await g(page, () => { window.__game.input.locked = false; });
  await page.click('#btn-pause'); await page.click('#btn-leave');
  await page.waitForFunction(() => window.__game.mode === 'menu');
  const coins = await g(page, () => window.__game.store.get().coins);
  if (coins < 150) await g(page, (n) => window.__game.store.addCoins(n), 150 - coins); // top-up so the test can afford the cheapest gun
  await page.click('#btn-shop');
  await page.waitForSelector('.gun-card[data-gun="smg"] button.buy:not([disabled])');
  await page.screenshot({ path: `${SHOTS}/5-shop.png` });
  const before = await g(page, () => window.__game.store.get().coins);
  await page.click('.gun-card[data-gun="smg"] button.buy');
  const after = await g(page, () => window.__game.store.get());
  ok('shop purchase (SMG) spends coins + equips', after.owned.includes('smg') && after.coins === before - 150 && after.equipped === 'smg', `coins ${before} -> ${after.coins}`);
  await page.reload(); await page.waitForFunction(() => window.__game?.mode === 'menu');
  const persisted = await g(page, () => window.__game.store.get());
  ok('coins + weapons persist (localStorage)', persisted.owned.includes('smg') && persisted.coins === after.coins);
  await page.screenshot({ path: `${SHOTS}/5b-shop-after.png` });
  await page.context().close();
}

// ---------- 2. mobile viewport ----------
{
  const page = await newPage({ ...devices['iPhone 13 landscape'] });
  await page.goto(`${BASE}/?quality=low&offline&nowarn&vote=1&round=60&mobile`);
  await page.waitForFunction(() => window.__game?.mode === 'menu');
  await page.screenshot({ path: `${SHOTS}/6-mobile-menu.png` });
  await page.tap('#btn-play');
  await waitPhase(page, 'round', 12000); await sleep(800);
  const vis = await page.evaluate(() => ['touch-stick', 'touch-shoot', 'touch-jump', 'touch-look'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return r.width > 0 && r.height > 0; }));
  ok('mobile: joystick, shoot, jump, look area visible', vis.every(Boolean), vis.join(','));
  // drive the joystick with pointer events and check that we moved
  const a = await g(page, () => ({ ...window.__game.local.p }));
  const box = await page.$eval('#touch-stick', el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.evaluate(({ x, y }) => { const el = document.getElementById('touch-stick'); const o = { pointerId: 7, bubbles: true, clientX: x, clientY: y, pointerType: 'touch' };
    el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointermove', { ...o, clientY: y - 60 })); }, box);
  await sleep(900);
  await page.evaluate(() => document.getElementById('touch-stick').dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, bubbles: true })));
  const b = await g(page, () => ({ ...window.__game.local.p }));
  ok('mobile: joystick moves the player', Math.hypot(a.x - b.x, a.z - b.z) > 1, `${Math.hypot(a.x - b.x, a.z - b.z).toFixed(2)}m`);
  const shots0 = await g(page, () => window.__game.local.lastShot);
  await page.evaluate(() => { const el = document.getElementById('touch-shoot'); el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9, bubbles: true, pointerType: 'touch' })); setTimeout(() => el.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9, bubbles: true })), 150); });
  await sleep(400);
  ok('mobile: SHOOT button fires', (await g(page, () => window.__game.local.lastShot)) !== shots0);
  await page.screenshot({ path: `${SHOTS}/7-mobile-round.png` });
  await page.context().close();
}

// ---------- 3. multiplayer: 2 clients, server-side hit check ----------
{
  const A = await newPage(), B = await newPage();
  await A.goto(`${BASE}/?quality=low&nowarn&ws=${encodeURIComponent(WS)}`); await B.goto(`${BASE}/?quality=low&nowarn&ws=${encodeURIComponent(WS)}`);
  await A.waitForFunction(() => window.__game?.mode === 'menu'); await B.waitForFunction(() => window.__game?.mode === 'menu');
  await A.evaluate(() => { const s = window.__game.store; s.setSetting('name', 'ClientA'); });
  await B.evaluate(() => { const s = window.__game.store; s.setSetting('name', 'ClientB'); });
  await A.click('#btn-play'); await B.click('#btn-play');
  await A.waitForFunction(() => window.__game.online && window.__game.myId, null, { timeout: 8000 });
  await B.waitForFunction(() => window.__game.online && window.__game.myId, null, { timeout: 8000 });
  const ids = [await g(A, () => window.__game.myId), await g(B, () => window.__game.myId)];
  const sameRoom = await A.waitForFunction((bid) => window.__game.snap?.pl.some(p => p.id === bid), ids[1], { timeout: 8000 }).then(() => true).catch(() => false);
  ok('2 clients online in the same room', sameRoom, ids.join(' + '));
  await waitPhase(A, 'round', 30000); await waitPhase(B, 'round', 30000); await sleep(1600);
  // walk B over to A in small legal steps (server anti-teleport still applies), trying spots around A until A has a clear shot
  const c0 = await g(A, () => window.__game.store.get().coins);
  await A.evaluate(() => { window.__game.input.locked = true; });
  let killed = false;
  const offsets = [[5, 0], [-5, 0], [0, 5], [0, -5], [4, 4], [-4, -4]];
  for (let o = 0; o < offsets.length * 2 && !killed; o++) {
    const [ox, oz] = offsets[o % offsets.length];
    for (let i = 0; i < 40; i++) {
      const pa = await g(A, () => window.__game.local.p), pb = await g(B, () => window.__game.local.p);
      const dx = pa.x + ox - pb.x, dz = pa.z + oz - pb.z, d = Math.hypot(dx, dz);
      if (d < 0.5) break;
      const s = Math.min(d, 4) / d; await B.evaluate(([x, z]) => window.__game.setPos(x, 0, z), [pb.x + dx * s, pb.z + dz * s]);
      await sleep(110);
    }
    await sleep(400);
    for (let i = 0; i < 3 && !killed; i++) {
      const target = await A.evaluate(() => window.__game.aimAtNearest());
      if (!target) break;
      await A.mouse.click(640, 360);
      await sleep(500);
      killed = (await g(A, () => window.__game.snap.pl.find(p => p.id === window.__game.myId)?.k || 0)) > 0;   // A's server-confirmed kill
    }
  }
  await sleep(800); const c1 = await g(A, () => window.__game.store.get().coins);
  ok('multiplayer kill: server confirms, B dies, A gets coins', killed && c1 > c0, `A kill confirmed=${killed}, A coins ${c0} -> ${c1} (signed wallet)`);
  await A.screenshot({ path: `${SHOTS}/8-mp-A.png` }); await B.screenshot({ path: `${SHOTS}/8-mp-B.png` });
  await A.context().close(); await B.context().close();
}
await browser.close();
const fatal = errors.filter(e => !/WebGL|GPU|AudioContext|favicon|404/i.test(e));
ok('no page errors', fatal.length === 0, fatal.slice(0, 3).join(' | '));
fs.writeFileSync(`${SHOTS}/results.json`, JSON.stringify(results, null, 2));
const failed = results.filter(r => !r.pass).length;
console.log(failed ? `\n${failed} FAILED` : '\nALL PASSED');
process.exit(failed ? 1 : 0);
