// Tactical update smoke test: trench war mode, soldiers, first person, hotbar, sprint/carry weight, grenades,
// knife slices -> sever/kill, locational damage (arm -> one item, leg -> limp), gore toggle, mobile hotbar/RUN.
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:5301';
const sleep = (ms) => new Promise(r => setTimeout(r, ms)); let fails = 0; const errs = [];
const until = async (p, fn, ms = 8000, arg) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(fn, arg)) return true; await sleep(100); } return false; };
const ok = (n, c, i = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${i ? '  — ' + i : ''}`); if (!c) fails++; };
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function open(mobile) {
  const ctx = await b.newContext({ viewport: { width: 960, height: 540 }, hasTouch: mobile });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(`${BASE}/?offline&nowarn&vote=1&quality=low${mobile ? '&mobile' : '&desktop'}`); await sleep(1500);
  await p.click('#btn-play');
  for (let i = 0; i < 60; i++) { await sleep(500); if (await p.evaluate(() => window.__game.phase === 'round' && window.__game.local.alive)) break; }
  await p.evaluate(() => { window.__ev = []; const sim = window.__game.host.sim, e0 = sim.emit.bind(sim); sim.emit = (e) => { window.__ev.push(e); e0(e); }; });
  return { p, ctx };
}
const { p, ctx: ctx1 } = await open(false);
const G = (f, a) => p.evaluate(f, a);
const st = await G(() => { const g = window.__game, s = g.snap; return { map: s.map, mode: s.mode, n: s.pl.length, teams: [0, 1].map(t => s.pl.filter(x => x.tm === t).length), soldiers: g.avatarIds().every(id => g.avatarOf(id).isSoldier) }; });
ok('war mode on The Trenches with two 6-player teams', st.map === 'trenches' && st.mode === 'war' && st.teams[0] === 6 && st.teams[1] === 6, JSON.stringify(st));
ok('every player/bot is a human soldier model', st.soldiers);
const fp = await G(() => { const g = window.__game, me = g.avatarOf(g.myId); return { view: g.local.view, meHidden: me ? !me.root.visible : null, slots: document.querySelectorAll('#guns-bar .slot').length }; });
ok('first-person by default (own body hidden, hands viewmodel)', fp.view === 'fp' && fp.meHidden === true, JSON.stringify(fp));
ok('hotbar shows 2 guns + knife + grenade + grab', fp.slots === 5);
const held = [];
for (const k of ['Digit3', 'Digit4', 'Digit5', 'Digit2', 'Digit1']) { await p.keyboard.press(k); await until(p, () => window.__game.input.switchTo == null); await sleep(100); held.push(await G(() => window.__game.local.held + ':' + window.__game.local.weapon)); }
ok('1-5 keys select hotbar items', held.join() === 'knife:rifle,nade:rifle,grab:rifle,gun:pistol,gun:rifle', held.join());
await p.keyboard.press('KeyV'); await until(p, () => !window.__game.input.viewToggle); await sleep(200);
ok('V toggles third person', await G(() => window.__game.local.view === 'tp' && window.__game.avatarOf(window.__game.myId).root.visible));
await p.keyboard.press('KeyV'); await until(p, () => !window.__game.input.viewToggle);
// sprint speed depends on carry weight
const speed = async (guns) => {
  await G((gs) => { window.__game.local.guns = gs; }, guns);
  await p.keyboard.down('KeyW'); await p.keyboard.down('ShiftLeft'); await until(p, () => window.__game.local.sprint); await sleep(300);
  const r = await G(() => [window.__game.local.speedNow, window.__game.local.sprint]);
  await p.keyboard.up('ShiftLeft'); await until(p, () => !window.__game.local.sprint); await sleep(300); const w = await G(() => window.__game.local.speedNow); await p.keyboard.up('KeyW'); await sleep(200);
  return { run: r[0], sprint: r[1], walk: w };
};
const light = await speed(['pistol']), heavy = await speed(['minigun', 'sniper']);
await G(() => { window.__game.local.guns = ['rifle', 'pistol']; });
ok('Shift sprints faster than walking', light.sprint && light.run > light.walk * 1.3, JSON.stringify(light));
ok('heavier / more guns run slower', heavy.run < light.run * 0.85, `light ${light.run.toFixed(2)} heavy ${heavy.run.toFixed(2)}`);
// grenade
await p.keyboard.press('KeyG');
const nd = (await until(p, () => window.__game.snap.nd.length === 1)) ? 1 : 0;
const boom = (await until(p, () => window.__ev.filter(e => e.t === 'boom').length === 1, 60000)) ? 1 : 0;
ok('G throws a visible frag grenade that explodes', nd === 1 && boom === 1, `nd ${nd} boom ${boom}`);
ok('grenade count drops (2 -> 1) on the hip', await G(() => window.__game.local.nades === 1 && window.__game.avatarOf(window.__game.myId).grenades.filter(g => g.visible).length === 1));
// locational damage on me
await G(() => { const sim = window.__game.host.sim, me = sim.players.get('me'); me.protectUntil = 0; const bot = [...sim.players.values()].find(p => p.team !== me.team); sim._hit(bot, me, { id: 'rifle' }, [0, 0, 1], 'armL'); });
await until(p, () => window.__game.local.guns.length === 1);
const arm = await G(() => ({ guns: window.__game.local.guns.length, slots: document.querySelectorAll('#guns-bar .slot').length, wd: window.__game.local.wounds, alive: window.__game.local.alive }));
ok('shot arm: survives, can carry only ONE item (other dropped)', arm.alive && arm.guns === 1 && arm.slots === 4 && arm.wd.armL === 1, JSON.stringify(arm));
const w0 = await speed(['rifle']);
await G(() => { const sim = window.__game.host.sim, me = sim.players.get('me'); const bot = [...sim.players.values()].find(p => p.team !== me.team); sim._hit(bot, me, { id: 'rifle' }, [0, 0, 1], 'legR'); });
await until(p, () => !!window.__game.local.wounds.legR); const w1 = await speed(['rifle']);
ok('shot leg: limps (slower)', w1.walk < w0.walk * 0.7 && w1.run < w0.run * 0.7, `before ${w0.walk.toFixed(2)}/${w0.run.toFixed(2)} after ${w1.walk.toFixed(2)}/${w1.run.toFixed(2)}`);
await G(() => { const sim = window.__game.host.sim, me = sim.players.get('me'); const bot = [...sim.players.values()].find(p => p.team !== me.team); sim._hit(bot, me, { id: 'rifle' }, [0, 0, 1], 'body'); });
await sleep(300);
const dead = await G(() => window.__ev.filter(e => e.t === 'kill' && e.v === 'me').map(e => e.z));
ok('torso hit is lethal', dead.length === 1 && dead[0] === 'body', JSON.stringify(dead));
// knife on a bot: 3 slices on an arm severs it, 4 on the torso kills
await until(p, () => window.__game.local.alive && window.__game.host.sim.players.get('me').alive, 90000);
const knife = await G(async () => {
  const g = window.__game, sim = g.host.sim, me = sim.players.get('me'), bot = [...sim.players.values()].find(p => p.team !== me.team && p.alive);
  bot.protectUntil = 0; const sleep = (ms) => new Promise(r => setTimeout(r, ms)); const out = [];
  // stage in no-man's-land (open ground on top of the plateau, y = 1.9)
  const put = () => { me.p = { x: 0, y: 1.9, z: 2 }; g.local.p = { x: 0, y: 1.9, z: 2 }; bot.p.x = 0; bot.p.y = 1.9; bot.p.z = 0.3; bot.yaw = Math.PI; };
  const cut = (dx, y) => { put(); me.lastMelee = -9; const eye = [me.p.x, me.p.y + 2.3, me.p.z], to = [bot.p.x + dx, bot.p.y + y, bot.p.z + 0.75]; return sim.melee('me', eye, to.map((v, k) => v - eye[k])); };
  for (let i = 0; i < 3; i++) { cut(0.45, 1.45); await sleep(60); }
  out.push(window.__ev.filter(e => e.t === 'slice' && e.v === bot.id).map(e => e.part + e.n).join());
  out.push(window.__ev.some(e => e.t === 'sever' && e.v === bot.id));
  for (let i = 0; i < 4; i++) { cut(0, 1.6); await sleep(60); }
  out.push(window.__ev.some(e => e.t === 'kill' && e.v === bot.id && e.w === 'knife'));
  await sleep(300);
  return out;
});
ok('knife slices leave cuts, 3 on an arm sever it', /arm\w1,arm\w2,arm\w3/.test(knife[0]) && knife[1], JSON.stringify(knife));
ok('4 knife slices to the torso kill', knife[2]);
// headshot -> top/head zone; gore effects present
const hs = await G(() => { const sim = window.__game.host.sim, me = sim.players.get('me'); const bot = [...sim.players.values()].find(p => p.team !== me.team && p.alive); bot.protectUntil = 0; sim._hit(me, bot, { id: 'sniper' }, [0, 0, -1], 'top'); return window.__ev.filter(e => e.t === 'kill' && e.v === bot.id).map(e => e.z + e.hs); });
await sleep(500);
ok('head hit kills with head gore zone', hs[0] === 'top1', JSON.stringify(hs));
ok('gore on: blood/limbs left in the world', await G(() => window.__game.fx.mess.size > 5), String(await G(() => window.__game.fx.mess.size)));
// gore off: no blood from a sever
const goreOff = await G(async () => { const g = window.__game, fx = g.fx; fx.gore = false; const n0 = fx.items.length; const sim = g.host.sim, me = sim.players.get('me'); const bot = [...sim.players.values()].find(p => p.team !== me.team && p.alive); bot.protectUntil = 0; sim._hit(me, bot, { id: 'sniper' }, [0, 0, -1], 'armR'); await new Promise(r => setTimeout(r, 300)); const a = g.avatarOf(bot.id); const sev = a ? a.bones.foreR.userData.severed : null; fx.gore = true; return { sev, n0, n1: fx.items.length }; });
ok('gore off: no dismemberment visuals', goreOff.sev !== true, JSON.stringify(goreOff));
await p.screenshot({ path: '/workspace/r6shooter-media/tactical-shots/smoke-desktop.png', timeout: 90000 });
// mobile
await ctx1.close();
const m = await open(true);
const mob = await m.p.evaluate(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms)); const r = {};
  r.touch = !document.getElementById('touch-ui').classList.contains('hidden');
  return r;
});
const slot = await m.p.$$('#guns-bar .slot'); const bb = await slot[2].boundingBox();
await m.p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await until(m.p, () => window.__game.local.held === 'knife');
mob.knife = await m.p.evaluate(() => window.__game.local.held);
const run = await m.p.$('#touch-swap'); const rb = await run.boundingBox(); await m.p.touchscreen.tap(rb.x + rb.width / 2, rb.y + rb.height / 2); await sleep(200);
mob.run = await m.p.evaluate(() => window.__game.input.sprinting);
ok('mobile: touch controls shown, tap hotbar slot selects knife, RUN toggles sprint', mob.touch && mob.knife === 'knife' && mob.run, JSON.stringify(mob));
await m.p.screenshot({ path: '/workspace/r6shooter-media/tactical-shots/smoke-mobile.png', timeout: 90000 });
ok('no page/console errors', errs.length === 0, errs.slice(0, 5).join(' | '));
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
await b.close(); process.exit(fails ? 1 : 0);
