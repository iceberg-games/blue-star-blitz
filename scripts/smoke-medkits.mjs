// Med kits, crutches, crawling (desktop + mobile, offline war on The Trenches): pickups rendered, picking a kit up adds a
// hotbar slot, H / the slot heals with a progress bar (no shooting meanwhile), crutch + crawl poses, bots, no errors.
// BASE=http://localhost:5300 node scripts/smoke-medkits.mjs
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:5301';
let fails = 0; const ok = (c, n, x = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${x !== '' ? '  — ' + JSON.stringify(x) : ''}`); if (!c) fails++; };
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const mobile of [false, true]) {
  const tag = mobile ? '[mobile] ' : '[desktop] ';
  const ctx = await b.newContext(mobile ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 620 } });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/favicon|404/.test(m.text()) && errs.push(m.text()));
  await p.goto(`${BASE}/?offline&nowarn&capture&quality=low${mobile ? '&mobile' : '&desktop'}`); await p.waitForFunction(() => window.__game?.step);
  await p.evaluate(() => window.__game.startGame('war'));
  await p.waitForFunction(() => { const g = window.__game; g.step(10); return g.phase === 'round' && g.local.alive; }, null, { timeout: 60000, polling: 100 });
  const e = (f, a) => p.evaluate(f, a);
  const it = await e(() => { const g = window.__game; g.step(5); const kinds = [...g.items.values()].map(m => m.name); return { n: kinds.length, med: kinds.filter(k => k === 'medkit').length, crutch: kinds.filter(k => k === 'crutches').length }; });
  ok(it.med > 0 && it.crutch > 0, tag + 'med kit + crutch pickups on the map', it);
  // freeze bots so the test is deterministic
  await e(() => { const s = window.__game.host.sim; for (const pl of s.players.values()) if (pl.bot) { pl.alive = false; pl.respawnAt = 1e9; } });
  const pick = await e(() => {
    const g = window.__game, s = g.host.sim, me = s.players.get('me'), med = [...s.items.values()].find(i => i.kind === 'med' && i.at <= s.time);
    me.protectUntil = 1e9; g.setPos(med.x, 0, med.z); me.p.x = med.x; me.p.z = med.z; g.step(4);
    return { med: g.local.med, slot: [...document.querySelectorAll('#guns-bar .slot .nm')].some(x => /Med Kit/.test(x.textContent)), hud: /🩹/.test(document.getElementById('hud-limbs').textContent) };
  });
  ok(pick.med === 1 && pick.slot && pick.hud, tag + 'walking over a med kit: Med Kit hotbar slot + HUD count', pick);
  // wound + bleed, then heal
  const heal0 = await e(() => { const g = window.__game, s = g.host.sim, me = s.players.get('me'); me.wounds = { armL: 1, legR: 1 }; me.bleedOutAt = s.time + 60; s._mobility(me); g.step(3); return { bleeding: g.local.bleeding }; });
  if (mobile) await e(() => { const g = window.__game; const i = [...document.querySelectorAll('#guns-bar .slot')].findIndex(x => /Med Kit/.test(x.textContent)); g.selectSlot(i); g.input.firePressed = true; g.step(3); });
  else { await p.keyboard.press('h'); await e(() => window.__game.step(3)); }
  const mid = await e(() => { const g = window.__game, s = g.host.sim, me = s.players.get('me'); g.step(20); const shot0 = me.lastShot; const okShoot = s.shoot('me', [me.p.x, 2.3, me.p.z], [[0, 0, -1]], me.weapon); return { healK: g.local.healK, bar: !document.getElementById('heal-bar').classList.contains('hidden'), okShoot, vm: g.vm.group.visible }; });
  ok(heal0.bleeding && mid.healK > 0 && mid.bar && !mid.okShoot, tag + (mobile ? 'Med Kit slot' : 'H') + ' heals with a progress bar, no shooting meanwhile', { ...heal0, ...mid });
  const done = await e(() => { const g = window.__game; g.step(30 * 6); return { wounds: g.local.wounds, bleeding: g.local.bleeding, med: g.local.med, bar: !document.getElementById('heal-bar').classList.contains('hidden') }; });
  ok(!Object.keys(done.wounds).length && !done.bleeding && done.med === 0 && !done.bar, tag + 'heal done: bleeding stopped, limbs work again, kit used up', done);
  // crawl (both legs severed)
  const crawl = await e(() => { const g = window.__game, s = g.host.sim, me = s.players.get('me'); me.wounds = { legL: 2, legR: 2 }; s._mobility(me); g.local.view = 'tp'; g.input.moveOverride = null; g.step(30); const av = g.avatarOf('me'); return { crawl: g.local.crawl, eye: +g.local.eyeH.toFixed(2), hipsX: +av.bones.hips.rotation.x.toFixed(2), hipsY: +av.bones.hips.position.y.toFixed(2) }; });
  ok(crawl.crawl && crawl.eye < 1 && crawl.hipsX > 1.2 && crawl.hipsY < 0.3, tag + 'both legs gone: crawling (low eye, prone body)', crawl);
  // crutches (one broken leg)
  const cru = await e(() => { const g = window.__game, s = g.host.sim, me = s.players.get('me'); me.wounds = { legL: 1 }; me.crutch = 1; s._mobility(me); g.step(20); const av = g.avatarOf('me'); return { n: g.local.crutchN, crawl: g.local.crawl, visL: !!av.crutches?.L.visible, visR: !!av.crutches?.R.visible, hipsX: +av.bones.hips.rotation.x.toFixed(2) }; });
  ok(cru.n === 1 && !cru.crawl && cru.visL && !cru.visR && Math.abs(cru.hipsX) < 0.2, tag + 'crutch: upright on one crutch (left, bad left leg)', cru);
  const cru2 = await e(() => { const g = window.__game, s = g.host.sim, me = s.players.get('me'); me.wounds = { legL: 1, legR: 1 }; s._mobility(me); g.step(10); const av = g.avatarOf('me'); return { n: g.local.crutchN, both: !!(av.crutches?.L.visible && av.crutches?.R.visible), vm: g.vm.group.visible }; });
  ok(cru2.n === 2 && cru2.both, tag + 'two bad legs: a pair of crutches, hands busy', cru2);
  if (!mobile) {
    // bots: wounded bots fetch kits/crutches and heal (live sim)
    const bots = await e(() => {
      const g = window.__game, s = g.host.sim; for (const pl of s.players.values()) if (pl.bot) pl.respawnAt = s.time; g.step(10);
      let healed = 0, items = 0; const orig = s.emit.bind(s); s.emit = (ev) => { if (ev.t === 'healed' && ev.id !== 'me') healed++; if (ev.t === 'item' && ev.id !== 'me') items++; orig(ev); };
      for (let k = 0; k < 6; k++) { for (const pl of s.players.values()) if (pl.bot && pl.alive && !pl.wounds.legR) { pl.wounds.legR = 1; pl.bleedOutAt = s.time + 60; s._mobility(pl); } g.step(30 * 8); }
      s.emit = orig; return { healed, items };
    });
    ok(bots.items > 0 && bots.healed > 0, tag + 'bots pick up kits/crutches and heal', bots);
  }
  ok(errs.length === 0, tag + 'no page/console errors', errs.slice(0, 4));
  await ctx.close();
}
await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
