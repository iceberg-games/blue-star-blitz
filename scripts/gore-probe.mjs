// Dev probe: start a match, freeze one enemy bot in front of me, hit zones, screenshot the gore.
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:5300', OUT = process.argv[2] || '/tmp/gore';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log('CERR', m.text()));
await p.goto(`${BASE}/?offline&nowarn&vote=1&quality=low&desktop&view=tp`); await sleep(1500);
await p.evaluate(() => window.__game.startGame('war'));
for (let i = 0; i < 60; i++) { await sleep(500); if (await p.evaluate(() => window.__game.phase === 'round' && window.__game.local.alive)) break; }
const zones = (process.argv[3] || 'armL,legR,head').split(',');
await p.evaluate(() => { const sim = window.__game.host.sim; for (const pl of sim.players.values()) if (pl.bot) pl.brain.update = () => { pl.v.x = pl.v.z = 0; }; });
for (const [i, z] of zones.entries()) {
  await p.evaluate((z) => {
    const g = window.__game, sim = g.host.sim, me = sim.players.get('me'); me.protectUntil = 1e9;
    const bot = [...sim.players.values()].find(q => q.bot && q.alive && q.team !== me.team);
    const L = g.local; bot.p.x = L.p.x - Math.sin(L.yaw) * 5; bot.p.z = L.p.z - Math.cos(L.yaw) * 5; bot.p.y = L.p.y; bot.yaw = L.yaw + Math.PI; bot.protectUntil = 0;
    window.__bot = bot.id; setTimeout(() => sim._hit(me, bot, { id: z.startsWith('h') ? 'sniper' : 'rifle' }, [Math.sin(L.yaw) * -1, 0, -Math.cos(L.yaw)], z), 400);
  }, z);
  await sleep(1800); await p.screenshot({ path: `${OUT}-${i}-${z}.png` });
}
await b.close(); console.log('done');
