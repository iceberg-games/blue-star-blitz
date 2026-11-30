import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log('CERR', m.text()));
await p.goto('http://localhost:5300/?offline&nowarn&desktop&capture&quality=low'); await p.waitForFunction(() => window.__game?.step);
await p.evaluate(() => window.__game.step(5)); await p.screenshot({ path: '/tmp/menu.png' });
await p.evaluate(() => { window.__game.setLook({ ...window.__game.store, shirt: 'shirt_camo', torso: '#a38f68', legs: '#a38f68', pants: 'pants_camo', hat: 'hat_headset', acc: 'acc_backpack', skin: '#8d5524', charm: 'charm_duck' }); window.__game.step(40); });
await p.click('#btn-avatar'); await p.waitForTimeout(300); await p.screenshot({ path: '/tmp/editor.png' });
await b.close();
