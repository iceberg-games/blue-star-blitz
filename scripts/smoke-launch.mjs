// Launch-update smoke test: warning screen, gore toggle, 1v1 matchmaking (2 clients), 2v2 with bot fill,
// private room by code, username change (persists + seen by the other client), avatar sync, charm on the gun,
// server-checked shop buy, sandbox shredder/crusher/clean up. Needs: vite preview on 5301, server on 8850 (QUEUE_WAIT=4).
import { chromium } from 'playwright';
import fs from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:5301', WS = process.env.WS || 'ws://localhost:8850';
const SHOTS = '/workspace/r6shooter-media/launch-shots'; fs.mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let fails = 0; const errors = [];
const ok = (name, cond, info = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); if (!cond) fails++; };
const g = (p, f, a) => p.evaluate(f, a);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function client(name) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }); const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(`${name}: ${e.message}`));
  return p;
}
const wsq = `ws=${encodeURIComponent(WS)}`;
try {
  // ---- warning + gore toggle ----
  const A = await client('A'), B = await client('B');
  await A.goto(`${BASE}/?quality=low&${wsq}`);
  await A.waitForSelector('#warning:not(.hidden)', { timeout: 15000 });
  const wt = await A.textContent('#warning .warn-text');
  ok('content warning on first load', /gore and blood/.test(wt), wt.trim());
  await A.screenshot({ path: `${SHOTS}/1-warning.png` });
  await A.click('#btn-warn-ok'); await A.waitForSelector('#menu:not(.hidden)');
  await A.reload(); await sleep(1500);
  ok('warning remembered (localStorage)', await A.isHidden('#warning') && await A.isVisible('#menu'));
  await A.click('#btn-settings');
  ok('gore toggle ON by default', await A.isChecked('#set-gore'));
  await A.uncheck('#set-gore'); await A.reload(); await sleep(1200);
  ok('gore toggle persists', (await g(A, () => window.__game.store.get().settings.gore)) === false && (await g(A, () => window.__game.fx.gore)) === false);
  await g(A, () => window.__game.store.setSetting('gore', true)); await A.reload(); await sleep(1200);

  // ---- username change: bad word rejected, good name saved by server + persisted ----
  await A.waitForFunction(() => window.__game.conn?.ready, null, { timeout: 20000 });
  await A.click('#btn-settings'); await A.fill('#set-name', 'shithead'); await A.click('#btn-name-save');
  await sleep(400); const e1 = await A.textContent('#name-err');
  ok('bad username rejected', e1.length > 0, e1);
  await A.fill('#set-name', 'call me 5551234567'); await A.click('#btn-name-save'); await sleep(400);
  const e2 = await A.textContent('#name-err'); ok('personal info rejected', e2.length > 0, e2);
  await A.fill('#set-name', 'StarAce'); await A.click('#btn-name-save');
  await A.waitForFunction(() => window.__game.store.get().settings.name === 'StarAce', null, { timeout: 5000 }).catch(() => {});
  await A.reload(); await sleep(1000);
  ok('username persists after reload', (await g(A, () => window.__game.store.get().settings.name)) === 'StarAce');
  await A.click('[data-back]').catch(() => {});

  // ---- avatar + charm + server buy (first link brings local coins) ----
  await g(A, () => window.__game.setLook({ ...JSON.parse(localStorage.getItem('bsb:v1:look') || '{}'), torso: '#d62828', hat: 'none', charm: 'charm_star' }));
  await B.goto(`${BASE}/?quality=low&nowarn&${wsq}`);
  await B.waitForFunction(() => window.__game.conn?.ready, null, { timeout: 20000 });

  // ---- 1v1 matchmaking with 2 real clients ----
  await A.click('#mm-bar .mm[data-mode="1v1"]'); await sleep(300);
  await B.click('#mm-bar .mm[data-mode="1v1"]');
  await A.waitForFunction(() => window.__game.mode === 'game' && window.__game.snap, null, { timeout: 20000 });
  await B.waitForFunction(() => window.__game.mode === 'game' && window.__game.snap, null, { timeout: 20000 });
  const m1 = await g(A, () => ({ mode: window.__game.snap.mode, n: window.__game.snap.pl.length, bots: window.__game.snap.pl.filter(p => p.b).length, teams: window.__game.snap.pl.map(p => p.tm), ids: window.__game.snap.pl.map(p => p.id) }));
  const bId = await g(B, () => window.__game.myId), aId = await g(A, () => window.__game.myId);
  ok('1v1: two clients matched together', m1.mode === '1v1' && m1.n === 2 && m1.bots === 0 && m1.ids.includes(bId), JSON.stringify(m1));
  ok('1v1: opposite teams', m1.teams[0] !== m1.teams[1]);
  // name + look seen by B
  await B.waitForFunction((id) => window.__game.snap.pl.find(p => p.id === id && p.a), aId, { timeout: 20000 }).catch(() => {});
  const seen = await g(B, (id) => { const p = window.__game.snap.pl.find(q => q.id === id); return { n: p?.n, torso: p?.lk?.torso, charm: p?.lk?.charm }; }, aId);
  ok('username shows to the other client', seen.n === 'StarAce', JSON.stringify(seen));
  ok('avatar look synced to the other client', seen.torso === '#d62828', seen.torso);
  await sleep(1500);
  const av = await g(B, (id) => { const a = window.__game.avatarOf(id); if (!a) return null; let charm = false; a.gun?.traverse(o => { if (o.userData?.charm || o.name === 'charm') charm = true; }); const c = a.mats?.torso?.color?.getHexString?.() ?? null; return { charm, hasGun: !!a.gun, charmObj: !!a.charm, torso: c }; }, aId);
  ok('charm visible on A\'s gun (on B\'s screen)', !!av && (av.charm || av.charmObj), JSON.stringify(av));
  // live look change while in game
  await g(A, () => window.__game.setLook({ ...JSON.parse(localStorage.getItem('bsb:v1:look')), torso: '#2fb46c' }));
  await sleep(1500);
  const seen2 = await g(B, (id) => window.__game.snap.pl.find(q => q.id === id)?.lk?.torso, aId);
  ok('live avatar change syncs mid-match', seen2 === '#2fb46c', seen2);
  await B.screenshot({ path: `${SHOTS}/2-1v1-B-view.png` });
  await A.click('#btn-pause'); await A.click('#btn-leave'); await B.click('#btn-pause'); await B.click('#btn-leave');
  await sleep(500);

  // ---- 2v2 with bot fill ----
  await A.click('#mm-bar .mm[data-mode="2v2"]');
  await A.waitForSelector('#searching:not(.hidden)', { timeout: 5000 });
  await A.screenshot({ path: `${SHOTS}/3-searching.png` });
  await A.waitForFunction(() => window.__game.mode === 'game' && window.__game.snap?.pl.length === 4, null, { timeout: 25000 });
  const m2 = await g(A, () => ({ mode: window.__game.snap.mode, n: window.__game.snap.pl.length, bots: window.__game.snap.pl.filter(p => p.b).length, ts: window.__game.snap.ts, teams: window.__game.snap.pl.map(p => p.tm).sort().join('') }));
  ok('2v2: queue falls back to bots (3 bots + me)', m2.mode === '2v2' && m2.n === 4 && m2.bots === 3 && m2.teams === '0011', JSON.stringify(m2));
  await A.waitForFunction(() => window.__game.phase === 'round', null, { timeout: 30000 }).catch(() => {});
  await sleep(1200);
  ok('2v2: team score HUD shown', await A.isVisible('#hud-team'));
  await A.screenshot({ path: `${SHOTS}/4-2v2-hud.png` });
  await A.click('#btn-pause'); await A.click('#btn-leave'); await sleep(400);

  // ---- private room by code ----
  await A.click('#btn-private'); await A.selectOption('#pv-mode', 'ffa'); await A.selectOption('#pv-map', 'neon_blocks');
  await A.click('#btn-pv-create');
  await A.waitForFunction(() => window.__game.mode === 'game' && window.__game.host?.code, null, { timeout: 15000 });
  const code = await g(A, () => window.__game.host.code);
  ok('private server created with a code', /^[A-Z0-9]{4,6}$/.test(code), code);
  await B.click('#btn-private'); await B.fill('#pv-code', 'ZZZZZ'); await B.click('#btn-pv-join'); await sleep(800);
  ok('wrong code shows an error', (await B.textContent('#pv-err')).length > 0, await B.textContent('#pv-err'));
  await B.fill('#pv-code', code); await B.click('#btn-pv-join');
  await B.waitForFunction(() => window.__game.mode === 'game' && window.__game.snap, null, { timeout: 15000 });
  await B.waitForFunction(() => window.__game.phase === 'round', null, { timeout: 30000 }).catch(() => {});
  const r = await g(B, () => ({ code: window.__game.host.code, ids: window.__game.snap.pl.map(p => p.id), map: window.__game.snap.map }));
  ok('friend joined by code (same room)', r.code === code && r.ids.includes(aId), JSON.stringify(r));
  ok('host\'s map choice used', r.map === 'neon_blocks', r.map);
  await A.screenshot({ path: `${SHOTS}/5-private.png` });
  await A.click('#btn-pause'); await A.click('#btn-leave'); await B.click('#btn-pause'); await B.click('#btn-leave'); await sleep(400);

  // ---- server-checked shop buy (fresh player C: first link brings local coins into a signed wallet) ----
  const C = await client('C'); await C.goto(`${BASE}/?quality=low&nowarn&offline`); await sleep(800);
  await g(C, () => window.__game.store.set('coins', 300)); await sleep(200); await C.goto(`${BASE}/?quality=low&nowarn&${wsq}`);
  await C.waitForFunction(() => window.__game.conn?.ready, null, { timeout: 20000 });
  {
  const A = C;
  const before = await g(A, () => window.__game.store.get().coins);
  if (before >= 100) {
    await A.click('#btn-shop'); await A.click('#shop-tabs [data-tab="charm"]');
    await A.click('.gun-card[data-gun="charm_coin"] button.buy');
    await A.waitForFunction(() => window.__game.store.owns('charm_coin'), null, { timeout: 6000 }).catch(() => {});
    const after = await g(A, () => ({ c: window.__game.store.get().coins, own: window.__game.store.owns('charm_coin'), signed: !!window.__game.store.get().signed }));
    ok('shop buy checked by server (signed wallet)', after.own && after.c === before - 100 && after.signed, `${before} -> ${after.c}`);
    await A.screenshot({ path: `${SHOTS}/6-shop-charms.png` });
    await A.click('#shop [data-back]');
  } else ok('shop buy checked by server (signed wallet)', false, `only ${before} coins`);
  }
  await A.click('#btn-avatar'); await sleep(300); await A.screenshot({ path: `${SHOTS}/7-avatar-editor.png` });
  await A.click('#editor [data-back]');

  // ---- sandbox ----
  await A.click('#btn-sandbox'); await sleep(800);
  await A.click('#sb-shred'); await A.waitForFunction(() => window.__game.fx.mess.size > 40, null, { timeout: 8000 }).catch(() => {}); await sleep(800);
  const s1 = await g(A, () => window.__game.fx.mess.size);
  ok('shredder chops a dummy into chunks + blood', s1 > 40, `${s1} mess objects`);
  await A.screenshot({ path: `${SHOTS}/8-shredder.png` });
  await A.click('#sb-crush'); await sleep(3500);
  await A.screenshot({ path: `${SHOTS}/9-crusher.png` });
  const s2 = await g(A, () => window.__game.fx.mess.size);
  ok('crusher flattens a dummy (body + pool)', s2 > s1, `${s2}`);
  await A.click('#sb-clean'); await sleep(300);
  const s3 = await g(A, () => window.__game.fx.mess.size);
  ok('clean up removes everything', s3 === 0, `${s3}`);
  await g(A, () => { window.__game.fx.gore = false; });
  await A.click('#sb-shred'); await sleep(1600);
  ok('gore off: shredder just poofs', (await g(A, () => window.__game.fx.mess.size)) === 0);
  await g(A, () => { window.__game.fx.gore = true; });
} catch (e) { ok('test run', false, e.message); }
ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
await b.close(); process.exit(fails ? 1 : 0);
