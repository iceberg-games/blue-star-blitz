// Sandbox map smoke: walkable map (3rd person default, V toggles), dummies, grab/throw, grinder pit, crusher, tentacle
// machine (voice subtitles, tear), surgery table (straps, scalpel incisions, organ pulling), Clean Up, gore off, mobile.
// BASE=http://localhost:5300 node scripts/smoke-sandbox-map.mjs
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:5301';
let fails = 0; const ok = (c, n, x = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${x !== '' ? '  — ' + JSON.stringify(x) : ''}`); if (!c) fails++; };
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function run(mobile) {
  const ctx = await b.newContext(mobile ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 620 } });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/favicon|404/.test(m.text()) && errs.push(m.text()));
  await p.goto(`${BASE}/?offline&nowarn&capture&surgery&quality=low${mobile ? '&mobile' : '&desktop'}`); await p.waitForFunction(() => window.__game?.step);
  const tag = mobile ? 'mobile: ' : '';
  const e = (f, a) => p.evaluate(f, a);
  await e(() => { window.__game.enterSandbox(); window.__game.step(10); });
  const st = await e(() => { const g = window.__game; return { view: g.local.view, map: g.snap?.map || null, dummies: g.sandbox.dummies.length, hud: !document.getElementById('sandbox-hud').classList.contains('hidden') }; });
  ok(st.view === 'tp' && st.dummies >= 3 && st.hud, tag + 'sandbox map: third person default, dummies spawned, HUD shown', st);
  if (mobile) { ok(await e(() => !!document.getElementById('touch-view') && !!document.getElementById('touch-crouch')), 'mobile: VIEW + CROUCH buttons'); await ctx.close(); return errs; }
  // V toggles view
  await e(() => { window.__game.input.viewToggle = true; window.__game.step(2); }); ok(await e(() => window.__game.local.view) === 'fp', 'V toggles first person');
  await e(() => { window.__game.input.viewToggle = true; window.__game.step(2); });
  // grab + throw
  const grab = await e(() => { const g = window.__game, s = g.sandbox, d = s.dummies[0]; d.state = 'idle'; const R = d.av.root.position, L = g.local; L.p = { x: R.x, y: R.y, z: R.z + 2.6 }; L.yaw = 0; L.pitch = -0.25; g.selectSlot(g.local.guns.length + 2); g.step(2); g.input.firePressed = true; g.step(2); const held = d.state; g.input.firePressed = true; g.step(2); return [held, d.state]; });
  ok(grab[0] === 'held' && grab[1] !== 'held', 'grab tool picks up a dummy and throws it', grab);
  // machines
  for (const m of ['shred', 'crush', 'tent']) await e((m) => window.__game.sandbox.feed(m), m);
  let sub = '', torn = false, ground = false;
  for (let i = 0; i < 34; i++) { const r = await e(() => { const g = window.__game; g.step(15); return { sub: document.getElementById('subtitle')?.textContent || '', torn: !!g.sandbox.rig?.torn, grind: !!g.sandbox.grind }; }); if (r.sub) sub = sub || r.sub; torn ||= r.torn; ground ||= r.grind; }
  ok(/Wait, what are you doing with me in here\?/.test(sub), 'tentacle machine: Colin voice subtitle shows', sub);
  ok(torn, 'tentacle machine tears the dummy in half (gore on)');
  ok(ground, 'grinder pit took a dummy');
  // surgery table
  const sg = await e(() => { const g = window.__game, s = g.sandbox; s.cleanUp(); g.step(2); document.getElementById('sb-surg').click(); g.step(30); const S = s.surgery; return { busy: S.busy, straps: S.straps.map(x => +x.userData.k.toFixed(2)) }; });
  ok(sg.busy && sg.straps.every(k => k > 0.9), 'surgery: dummy strapped down, straps animate closed', sg);
  const cut = await e(() => {
    const g = window.__game, S = g.sandbox.surgery, av = S.patient.d.av, T = av.meshes.torso; av.root.updateMatrixWorld(true);
    const c = T.getWorldPosition(T.position.clone()); const eye = c.clone(); eye.y += 1.4;
    const n0 = S.cuts.length;
    g.selectSlot(g.local.guns.length + 3); g.step(1);
    for (let i = 0; i < 26; i++) { const tgt = c.clone(); tgt.z += -0.35 + i * 0.03; const f = tgt.clone().sub(eye).normalize(); S.update(1 / 30, { firing: true, scalpel: true, eye, fwd: f }); }
    return { held: g.local.held, cuts: S.cuts.length - n0, opened: S.patient.opened, organs: S.patient.organs.length };
  });
  ok(cut.held === 'scalpel' && cut.cuts >= 5 && cut.opened && cut.organs === 6, 'surgery: scalpel strokes open incisions, torso opens with 6 organs', cut);
  const pull = await e(() => {
    const g = window.__game, S = g.sandbox.surgery; const kinds = [];
    for (let i = 0; i < 6; i++) { const o = S.patient.organs[0]; const w = o.getWorldPosition(o.position.clone()); const eye = w.clone(); eye.y += 1.5; const got = S.grab(eye, w.clone().sub(eye).normalize()); if (!got) break; kinds.push(got.userData.organ); S.drop(got, eye.clone().set(2, 1, 0)); }
    for (let i = 0; i < 60; i++) S.update(1 / 30, { firing: false, scalpel: false, eye: null, fwd: null });
    return { kinds, loose: S.loose.length, rest: S.loose.filter(o => o.userData.rest).length };
  });
  ok(pull.kinds.length === 6 && new Set(pull.kinds).size === 6 && pull.rest >= 5, 'surgery: grab pulls each organ out, organs drop and land', pull);
  const cl = await e(() => { document.getElementById('sb-clean').click(); const S = window.__game.sandbox.surgery; return { loose: S.loose.length, busy: S.busy, cuts: S.cuts.length }; });
  ok(cl.loose === 0 && !cl.busy && cl.cuts === 0, 'Clean Up clears the table, cuts and loose organs', cl);
  // gore off: no incisions, no tear
  const off = await e(() => {
    const g = window.__game, S = g.sandbox.surgery; g.fx.gore = false; document.getElementById('sb-surg').click(); g.step(10);
    const av = S.patient.d.av, c = av.meshes.torso.getWorldPosition(av.meshes.torso.position.clone()), eye = c.clone(); eye.y += 1.4;
    for (let i = 0; i < 20; i++) { const t = c.clone(); t.z += -0.3 + i * 0.03; S.update(1 / 30, { firing: true, scalpel: true, eye, fwd: t.sub(eye).normalize() }); }
    const r = { cuts: S.cuts.length, opened: S.patient.opened }; document.getElementById('sb-clean').click(); g.fx.gore = true; return r;
  });
  ok(off.cuts === 0 && !off.opened, 'gore off: scalpel makes no incisions', off);
  await ctx.close(); return errs;
}
const errs = [...await run(false), ...await run(true)];
ok(errs.length === 0, 'no page/console errors', errs.slice(0, 5));
await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
