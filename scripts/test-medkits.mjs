// Unit test (node, no browser): med kits, crutches, crawling in the shared Sim, plus bots using them.
// node scripts/test-medkits.mjs
import { Sim, MED, healTime } from '../shared/sim.js';
let fails = 0; const ok = (c, n, x = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${x !== '' ? '  — ' + JSON.stringify(x) : ''}`); if (!c) fails++; };
const run = (sim, secs) => { for (let i = 0; i < secs * 30; i++) sim.tick(1 / 30); };
for (const mode of ['war', 'bunker']) {
  const sim = new Sim({ mode }); sim.addPlayer('me', { name: 'Me' }); run(sim, 3);
  ok(sim.phase === 'round' && sim.items.size === MED.nMed + MED.nCrutch, `${mode}: med kits + crutches placed on the map`, sim.items.size);
  const snap = sim.snapshot(); ok(Array.isArray(snap.it) && snap.it.length === [...sim.items.values()].filter(i => i.at <= sim.time).length, `${mode}: items in the snapshot`, snap.it?.length);
}
const sim = new Sim({ mode: 'war', botFill: 0 }); const me = sim.addPlayer('me', { name: 'Me' }); run(sim, 3);
for (const p of sim.players.values()) if (p.bot) { sim.players.delete(p.id); }
const items = [...sim.items.values()], med = items.find(i => i.kind === 'med'), cr = items.find(i => i.kind === 'crutch');
const tp = (it) => { me.p.x = it.x; me.p.z = it.z; me.p.y = 0; };
// pick up a med kit
tp(med); sim.tick(1 / 30); ok(me.med === 1 && med.at > sim.time, 'walking over a med kit picks it up (respawns later)', { med: me.med });
ok(!sim.snapshot().it.some(i => i[0] === med.id), 'picked-up kit disappears from the snapshot');
// heal: nothing to heal -> refused
ok(!sim.heal('me'), 'med kit refuses when unhurt');
// wound an arm + bleed (sever a leg): heal time scales with severity
me.wounds = { armL: 1 }; const tSmall = healTime(me); me.wounds = { armL: 1, legR: 2 }; me.bleedOutAt = sim.time + 30; sim._mobility(me); const tBig = healTime(me);
ok(tBig > tSmall, 'heal time grows with wound severity', { tSmall, tBig });
ok(me.crawl && me.speedMul < 0.3, 'severed leg without crutches: crawling', { crawl: me.crawl, speed: me.speedMul });
ok(sim.heal('me'), 'start healing');
ok(!sim.shoot('me', [me.p.x, 2.3, me.p.z], [[0, 0, -1]], me.weapon), 'no shooting while healing');
ok(sim.snapshot().pl.find(p => p.id === 'me').hl >= 0, 'heal progress in the snapshot');
run(sim, tBig + 0.2);
ok(!me.bleedOutAt && !me.wounds.armL && me.wounds.legR === 2 && me.med === 0, 'heal done: bleeding stopped, arm restored, severed leg stays gone', { wounds: me.wounds, bleed: me.bleedOutAt, med: me.med });
// crutches: one severed leg -> upright on one crutch (one hand free, can shoot)
tp(cr); sim.tick(1 / 30); ok(me.crutch === 1 && !me.crawl && me.crutchN === 1, 'crutches picked up: upright on one crutch', { crutch: me.crutch, crawl: me.crawl, n: me.crutchN, speed: me.speedMul });
me.lastShot = -9; ok(sim.shoot('me', [me.p.x, 2.3, me.p.z], [[0, 0, -1]], me.weapon), 'one crutch: one hand free, can still shoot');
// two bad legs -> two crutches, no shooting
me.wounds.legL = 1; sim._mobility(me); me.lastShot = -9; sim.time += 1;
ok(me.crutchN === 2 && !sim.shoot('me', [me.p.x, 2.3, me.p.z], [[0, 0, -1]], me.weapon), 'two bad legs: both hands on the crutches, no shooting', { n: me.crutchN });
// both legs severed -> crawl even with crutches
me.wounds.legL = 2; sim._mobility(me); ok(me.crawl && me.crutchN === 0, 'both legs severed: crawl', { crawl: me.crawl });
// crutch pickup ignored when legs are fine
const sim2 = new Sim({ mode: 'war', botFill: 0 }); const me2 = sim2.addPlayer('me', { name: 'Me' }); run(sim2, 3);
const cr2 = [...sim2.items.values()].find(i => i.kind === 'crutch'); me2.p.x = cr2.x; me2.p.z = cr2.z; sim2.tick(1 / 30); ok(!me2.crutch, 'crutches stay on the ground for a healthy soldier');
// bots: wounded bots go get kits / crutches and use them
const sim3 = new Sim({ mode: 'war' }); sim3.addPlayer('me', { name: 'Me' }); run(sim3, 3);
let healedBots = 0, crutchBots = 0, picked = 0;
sim3.drain();
for (let round = 0; round < 6; round++) {
  for (const b of sim3.players.values()) if (b.bot && b.alive && !b.wounds.legL) { b.wounds.legL = 1; b.wounds.armR = 1; b.bleedOutAt = sim3.time + 60; sim3._mobility(b); }
  run(sim3, 10);
  for (const e of sim3.drain()) { if (e.t === 'healed' && e.id !== 'me') healedBots++; if (e.t === 'item' && e.id !== 'me') { picked++; if (e.kind === 'crutch') crutchBots++; } }
}
ok(picked > 0 && healedBots > 0, 'bots pick up med kits and heal themselves', { picked, healedBots });
ok(crutchBots > 0, 'bots with a bad leg pick up crutches', { crutchBots });
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
