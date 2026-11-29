// Tactical update demo: steps the real game frame-by-frame (?capture, fixed 30 fps) through a scripted showcase,
// screenshots each frame and stitches an mp4. Usage: node scripts/record-tactical-demo.mjs [out.mp4]
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:5300';
const out = process.argv[2] || '/workspace/r6shooter-media/tactical-demo.mp4';
const dir = '/tmp/tac-frames'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
const SCALE = Number(process.env.SCALE || 1);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
p.on('pageerror', e => console.error('pageerror', e.message));
await p.goto(`${BASE}/?offline&nowarn&desktop&capture&vote=1&quality=${process.env.Q || 'high'}`);
await p.waitForFunction(() => window.__game?.step);
let f = 0;
const shot = async () => { await p.screenshot({ path: `${dir}/f${String(f++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 88 }); };
/** run n frames; perFrame (in page) runs before each step with (i, n) */
async function run(n, perFrame = null, arg = null) {
  n = Math.round(n * SCALE);
  for (let i = 0; i < n; i++) { await p.evaluate(([src, i, n, arg]) => { if (src) (0, eval)('(' + src + ')')(i, n, arg); window.__game.step(1); }, [perFrame && perFrame.toString(), i, n, arg]); await shot(); }
}
const caption = (t) => p.evaluate((t) => { let c = document.getElementById('demo-cap'); if (!c) { c = document.createElement('div'); c.id = 'demo-cap'; c.style.cssText = 'position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:99;background:rgba(0,0,0,.6);color:#fff;font:800 20px system-ui;padding:8px 16px;border-radius:10px;pointer-events:none'; document.body.append(c); } c.textContent = t; c.style.display = t ? '' : 'none'; }, t);
// ---- menu ----
await caption('Blue Star Blitz · Tactical update');
await run(45);
await p.click('#btn-war');
await p.evaluate(async () => { for (let i = 0; i < 400 && !(window.__game.phase === 'round' && window.__game.local.alive); i++) window.__game.step(1); });
await p.evaluate(() => { const sim = window.__game.host.sim; window.__game.input.enabled = true;
  for (const fn of ['_hit', '_sever', '_kill']) { const o = sim[fn].bind(sim); sim[fn] = (k, v, ...a) => (v?.id === 'me' && !window.__allowMe ? undefined : o(k, v, ...a)); } });
const setup = () => { const g = window.__game, sim = g.host.sim, me = sim.players.get('me'); window.__D = { g, sim, me, enemy: () => [...sim.players.values()].filter(p => p.team !== me.team && p.alive).sort((a, b) => Math.hypot(a.p.x - me.p.x, a.p.z - me.p.z) - Math.hypot(b.p.x - me.p.x, b.p.z - me.p.z))[0] }; };
await p.evaluate(`(${setup})()`);
// ---- first person walk + sprint through the trench ----
await caption('First person · walking through the trenches');
await run(75, (i) => { const g = window.__game; g.input.keys.add('KeyW'); g.local.yaw += Math.sin(i / 20) * 0.006; });
await caption('Sprint (Shift / RUN): speed depends on what you carry');
await run(60, () => { const g = window.__game; g.input.keys.add('KeyW'); g.input.keys.add('ShiftLeft'); });
await p.evaluate(() => { const g = window.__game; g.input.keys.clear(); });
// ---- shooting from the trench: muzzle flash, recoil, barrel smoke ----
await caption('M4 carbine: muzzle flash, recoil, barrel smoke');
await run(70, (i) => { const D = window.__D, e = D.enemy(), me = D.me; if (i === 0) { window.__T = e.id; } const t = D.sim.players.get(window.__T) || e; t.p.x = me.p.x + 3; t.p.z = me.p.z - 14; t.p.y = 0; t.protectUntil = 1e9; D.g.aimAtNearest(); D.g.input.firing = i < 40; D.g.input.firePressed = i < 40; });
await p.evaluate(() => { window.__game.input.firing = false; });
await run(30);
// ---- knife: slices then sever ----
await caption('Knife: every slice leaves a cut; enough slices sever the limb');
await p.evaluate(() => window.__game.selectSlot(2));
await run(80, (i) => {
  const D = window.__D, me = D.me, t = D.sim.players.get(window.__T); if (!t) return;
  t.p.x = me.p.x; t.p.z = me.p.z - 1.7; t.p.y = me.p.y; t.yaw = 0; t.protectUntil = 0; t.brain && (t.brain.frozen = true);
  D.g.local.yaw = 0; D.g.local.pitch = -0.35;
  if (i % 18 === 5 && i < 60) { me.lastMelee = -9; const eye = [me.p.x, me.p.y + 2.3, me.p.z], to = [t.p.x - 0.42, t.p.y + 1.45, t.p.z + 0.7]; D.sim.melee('me', eye, to.map((v, k) => v - eye[k])); D.g.vm.slash(); }
});
// ---- third person: soldier gait, grenades on the hip, throw ----
await p.evaluate(() => { window.__game.local.view = 'tp'; window.__game.selectSlot(3); });
await caption('Third person: natural walk / run · frag grenades on the hip');
await run(60, (i) => { const g = window.__game; g.input.keys.add('KeyW'); if (i > 30) g.input.keys.add('ShiftLeft'); g.local.yaw += 0.01; });
await p.evaluate(() => window.__game.input.keys.clear());
await caption('Throw a frag (G)');
await run(110, (i) => { const D = window.__D, me = D.me; if (i === 2) { const e = D.enemy(); window.__N = e.id; D.g.local.yaw = Math.atan2(-(e.p.x - me.p.x), -(e.p.z - me.p.z)); D.g.local.pitch = 0.35; } const n = D.sim.players.get(window.__N); if (n && i < 80) { const fwd = [-Math.sin(D.g.local.yaw), -Math.cos(D.g.local.yaw)]; n.p.x = me.p.x + fwd[0] * 10; n.p.z = me.p.z + fwd[1] * 10; n.p.y = me.p.y; n.protectUntil = 0; } if (i === 6) D.g.throwNade(); });
// ---- locational damage on me ----
await p.evaluate(() => { window.__game.local.view = 'fp'; window.__game.selectSlot(0); });
await caption('Shot in the arm: arm is useless, you can only carry ONE item');
await run(75, (i) => { const D = window.__D; if (i === 10) { const e = D.enemy(); window.__allowMe = true; D.sim._hit(e, D.me, { id: 'rifle' }, [0.3, 0, 1], 'armL'); window.__allowMe = false; } D.g.local.yaw += 0.004; });
// ---- headshot / dismemberment showcase in third person ----
await p.evaluate(() => { window.__game.local.view = 'tp'; });
await caption('Hit location decides it: head and torso kill, limbs fly off');
await run(110, (i) => {
  const D = window.__D, me = D.me;
  if (i === 0) { window.__V = [...D.sim.players.values()].filter(p => p.team !== me.team && p.alive).slice(0, 3).map(p => p.id); }
  window.__V.forEach((id, k) => { const v = D.sim.players.get(id); if (!v || !v.alive) return; v.p.x = me.p.x - 2.5 + k * 2.5; v.p.z = me.p.z - 6; v.p.y = me.p.y; v.yaw = 0; v.protectUntil = 0; });
  D.g.local.yaw = 0; D.g.local.pitch = -0.1;
  const hit = (k, z, w) => { const v = D.sim.players.get(window.__V[k]); if (v?.alive) D.sim._hit(me, v, { id: w }, [0, 0, -1], z); };
  if (i === 10) hit(0, 'top', 'sniper');
  if (i === 30) hit(1, 'armR', 'shotgun');
  if (i === 45) hit(1, 'thighL', 'sniper');
  if (i === 55) hit(1, 'body', 'rifle');
  if (i === 70) hit(2, 'head', 'sniper');
});
await run(40);
// ---- sandbox ----
await caption('Sandbox: soldier dummies, shredder, crusher, grab & throw');
await p.evaluate(() => { window.__game.host.close(); });
await p.evaluate(() => { document.getElementById('btn-leave').click(); });
await run(5);
await p.evaluate(() => window.__game.enterSandbox());
await run(30);
await p.evaluate(() => { document.getElementById('sb-spawn-move').click(); });
await run(40);
await p.evaluate(() => document.getElementById('sb-shred').click());
await run(90);
await p.evaluate(() => document.getElementById('sb-crush').click());
await run(90);
await caption('');
await run(15);
await b.close();
execSync(`ffmpeg -v error -y -framerate 30 -i ${dir}/f%05d.jpg -c:v libx264 -pix_fmt yuv420p -crf 21 ${out}`);
console.log('wrote', out, f, 'frames');
