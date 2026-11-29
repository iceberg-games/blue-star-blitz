import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://localhost:5301/?offline&nowarn&vote=1&round=90');
await p.click('#btn-play'); await p.waitForFunction(() => window.__game.phase === 'round', null, { timeout: 20000 });
await new Promise(r => setTimeout(r, 1500));
await p.evaluate(() => { window.__game.input.locked = true; const h = window.__game.host, o = h.sim.shoot.bind(h.sim); h.sim.shoot = (id, ...a) => { if (id === 'me') { const r = o(id, ...a); const ev = h.sim.events || h.sim.out || []; console.log('ME', JSON.stringify(a[1]), JSON.stringify(ev.slice(-3)).slice(0, 400)); return r; } return o(id, ...a); }; });
p.on('console', m => m.text().startsWith('ME') && console.log(m.text()));
for (let i = 0; i < 4; i++) {
  const r = await p.evaluate(() => { const G = window.__game; const id = G.aimAtNearest(); const a = G.avatarOf(id).root.position; const s = G.host.sim.players.get(id).p; return { id, av: [a.x, a.y, a.z].map(v => v.toFixed(1)), sim: [s.x, s.y, s.z].map(v => v.toFixed(1)), me: [G.local.p.x, G.local.p.z], yaw: G.local.yaw.toFixed(2), pitch: G.local.pitch.toFixed(2) }; });
  await new Promise(r => setTimeout(r, 50));
  const r2 = await p.evaluate(() => { const G = window.__game; return { yaw: G.local.yaw.toFixed(2), pitch: G.local.pitch.toFixed(2) }; });
  await p.mouse.click(400, 300); await new Promise(r => setTimeout(r, 400));
  console.log(JSON.stringify(r), JSON.stringify(r2), await p.evaluate(() => window.__game.snap.pl.find(p => p.id === 'me').k));
}
await b.close();
