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
await p.click('#btn-play');
await p.evaluate(async () => { for (let i = 0; i < 400 && !(window.__game.phase === 'round' && window.__game.local.alive); i++) window.__game.step(1); });
await p.evaluate(() => { const sim = window.__game.host.sim; window.__game.input.enabled = true;
  for (const fn of ['_hit', '_sever', '_kill']) { const o = sim[fn].bind(sim); sim[fn] = (k, v, ...a) => (v?.id === 'me' && !window.__allowMe ? undefined : o(k, v, ...a)); } });
const setup = () => { const g = window.__game, sim = g.host.sim, me = sim.players.get('me'); window.__D = { g, sim, me, enemy: () => [...sim.players.values()].filter(p => p.team !== me.team && p.alive).sort((a, b) => Math.hypot(a.p.x - me.p.x, a.p.z - me.p.z) - Math.hypot(b.p.x - me.p.x, b.p.z - me.p.z))[0] }; };
await p.evaluate(`(${setup})()`);
const tp = (x, y, z, yaw = 0) => p.evaluate(([x, y, z, yaw]) => { const D = window.__D, l = D.g.local; l.p = { x, y, z }; l.v = { x: 0, y: 0, z: 0 }; D.me.p = { x, y, z }; l.yaw = yaw; l.pitch = 0; window.__wpk = 0; }, [x, y, z, yaw]);
await p.evaluate(() => {
  window.__follow = (wp, run) => { const g = window.__game, l = g.local; let k = window.__wpk || 0; while (k < wp.length - 1 && Math.hypot(wp[k][0] - l.p.x, wp[k][1] - l.p.z) < 1.2) k++; window.__wpk = k; const [x, z] = wp[k]; const want = Math.atan2(-(x - l.p.x), -(z - l.p.z)); let d = want - l.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; l.yaw += d * 0.12; g.input.keys.add('KeyW'); if (run) g.input.keys.add('ShiftLeft'); else g.input.keys.delete('ShiftLeft'); };
  // place an enemy (held in place each frame), facing yaw
  window.__place = (id, x, y, z, yaw = Math.PI) => { const v = window.__D.sim.players.get(id); if (!v || !v.alive) return null; v.p.x = x; v.p.y = y; v.p.z = z; v.yaw = yaw; v.v = { x: 0, y: 0, z: 0 }; return v; };
  window.__enemies = (n) => [...window.__D.sim.players.values()].filter(p => p.team !== window.__D.me.team && p.alive).slice(0, n).map(p => p.id);
  window.__aimAt = (x, y, z) => { const l = window.__game.local, ex = l.p.x, ey = l.p.y + 2.3, ez = l.p.z; l.yaw = Math.atan2(-(x - ex), -(z - ez)); l.pitch = Math.atan2(y - ey, Math.hypot(x - ex, z - ez)); };
});
const H = 1.9, WP = [[-39, 24], [-36, 26.6], [-31, 26.6], [-28, 24], [-23, 24], [-20, 26.6], [-15, 26.6], [-12, 24], [-7, 24], [-4, 26.6]];
// ---- first person walk + sprint along the zigzag front-line trench ----
await tp(-43, 0, 24, -Math.PI / 2);
await caption('First person · walking the front-line trench');
await run(80, (i, n, wp) => window.__follow(wp, false), WP);
await caption('Sprint (Shift / RUN): speed and gait depend on what you carry');
await run(60, (i, n, wp) => window.__follow(wp, true), WP);
await p.evaluate(() => window.__game.input.keys.clear());
// ---- shooting over the parapet: muzzle flash, recoil, barrel smoke ----
await tp(-41.5, 0, 24, 0);
await caption('M4 over the parapet: flash, recoil, barrel smoke; hits land where you aim');
await run(85, (i) => { if (i === 0) window.__T = window.__enemies(1); const [id] = window.__T; window.__place(id, -40.5, 1.9, 11); const v = window.__D.sim.players.get(id); if (v && v.alive) window.__aimAt(-40.5, 1.9 + 1.5 + (i > 25 ? -0.9 : 0), 11); const g = window.__game; g.input.firing = i < 50; g.input.firePressed = i < 50; });
await p.evaluate(() => { window.__game.input.firing = false; });
await run(25);
// ---- knife in no-man's-land: slices leave cuts, the arm comes off, then the kill ----
await tp(0, H, 2, 0);
await p.evaluate(() => window.__game.selectSlot(2));
await caption('Knife: every slice leaves a cut; 3 on an arm sever it');
await run(95, (i) => {
  const D = window.__D, me = D.me; if (i === 0) window.__K = window.__enemies(1);
  const t = window.__place(window.__K[0], 0, 1.9, 0.3); window.__game.local.yaw = 0; window.__game.local.pitch = -0.2; if (!t) return; t.protectUntil = 0;
  if (i % 12 === 4 && i < 90) { me.lastMelee = -9; const k = Math.floor(i / 12), arm = k < 3; const eye = [me.p.x, me.p.y + 2.3, me.p.z], to = arm ? [t.p.x + 0.45, t.p.y + 1.45, t.p.z + 0.75] : [t.p.x, t.p.y + 1.6, t.p.z + 0.75]; D.sim.melee('me', eye, to.map((v, k) => v - eye[k])); D.g.vm.slash(); }
});
// ---- third person: soldier gait, grenades on the hip, throw ----
await tp(0, H, 6, 0);
await p.evaluate(() => { window.__game.local.view = 'tp'; window.__game.selectSlot(3); });
await caption('Third person: natural walk, then run · frags on the left hip');
await run(75, (i) => { const g = window.__game; g.input.keys.add('KeyW'); if (i > 35) g.input.keys.add('ShiftLeft'); g.local.yaw = Math.sin(i / 25) * 0.5; });
await p.evaluate(() => window.__game.input.keys.clear());
await caption('Throw a frag: bounces, then blows limbs off');
await run(115, (i) => { const g = window.__game, l = g.local; if (i === 0) window.__N = window.__enemies(2); window.__N.forEach((id, k) => i < 90 && window.__place(id, l.p.x - 1 + k * 2, 1.9, l.p.z - 12, 0)); l.yaw = 0; l.pitch = 0.32; if (i === 8) g.throwNade(); });
// ---- locational damage on me ----
await p.evaluate(() => { window.__game.local.view = 'fp'; window.__game.selectSlot(0); });
await tp(-41.5, 0, 24, -Math.PI / 2);
await caption('Shot in the arm: it is useless and you can only carry ONE item');
await run(80, (i) => { const D = window.__D; if (i === 12) { const e = window.__enemies(1)[0]; window.__allowMe = true; D.sim._hit(D.sim.players.get(e), D.me, { id: 'rifle' }, [0.3, 0, 1], 'armL'); window.__allowMe = false; } D.g.local.yaw += Math.sin(i / 15) * 0.004; });
// ---- headshot / dismemberment showcase in third person ----
await tp(0, H, 8, 0);
await p.evaluate(() => { window.__game.local.view = 'tp'; });
await caption('Hit location decides: head and torso kill, limbs fly off and keep bleeding');
await run(130, (i) => {
  const D = window.__D, me = D.me, l = D.g.local;
  if (i === 0) window.__V = window.__enemies(3);
  window.__V.forEach((id, k) => { const v = window.__place(id, l.p.x - 2.6 + k * 2.6, 1.9, l.p.z - 6, Math.PI); if (v) v.protectUntil = 0; });
  l.yaw = 0; l.pitch = -0.12;
  const hit = (k, z, w) => { const v = D.sim.players.get(window.__V[k]); if (v?.alive) D.sim._hit(me, v, { id: w }, [0, 0, -1], z); };
  if (i === 12) hit(0, 'top', 'sniper');
  if (i === 32) hit(1, 'armR', 'shotgun');
  if (i === 48) hit(1, 'thighL', 'sniper');
  if (i === 62) hit(1, 'body', 'rifle');
  if (i === 80) hit(2, 'head', 'sniper');
});
await run(30);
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
