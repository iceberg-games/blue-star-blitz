// Peek the first-person viewmodel for each hotbar slot (capture mode, low quality). Usage: node scripts/peek-vm.mjs tag
import { chromium } from 'playwright';
const tag = process.argv[2] || 'a';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto(`http://localhost:5300/?offline&nowarn&desktop&capture&vote=1&quality=low`);
await p.waitForFunction(() => window.__game?.step);
await p.click('#btn-play');
await p.evaluate(() => { for (let i = 0; i < 400 && !(window.__game.phase === 'round' && window.__game.local.alive); i++) window.__game.step(1); const l = window.__game.local; l.p = { x: 6, y: 1.9, z: 2 }; l.yaw = 0; l.pitch = 0; window.__game.step(3); });
for (const [i, n] of [[0, 'rifle'], [1, 'pistol'], [2, 'knife'], [3, 'nade'], [4, 'grab']]) {
  await p.evaluate((i) => { window.__game.selectSlot(i); window.__game.step(20); }, i);
  await p.screenshot({ path: `/workspace/r6shooter-media/tactical-shots/vm-${tag}-${n}.png` });
}
await p.evaluate(() => { window.__game.selectSlot(2); window.__game.vm.slash(); window.__game.step(5); });
await p.screenshot({ path: `/workspace/r6shooter-media/tactical-shots/vm-${tag}-slash.png` });
await b.close();
