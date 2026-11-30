// Quick visual peek: war mode on the trenches, first + third person. Usage: node scripts/peek-tactical.mjs tag [query]
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:5300', tag = process.argv[2] || 'a', q = process.argv[3] || '';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(`${BASE}/?offline&nowarn&desktop&vote=1${q}`); await sleep(1500);
await p.click('#btn-play');
for (let i = 0; i < 40; i++) { await sleep(500); if (await p.evaluate(() => window.__game.phase === 'round' && window.__game.local.alive)) break; }
await sleep(1500);
const dir = '/workspace/r6shooter-media/tactical-shots';
p.on('console', m => { if (m.text().startsWith('[trenches]')) console.log(m.text()); });
await p.screenshot({ path: `${dir}/${tag}-fp.png`, timeout: 90000 });
await p.evaluate(() => { window.__game.local.view = 'tp'; }); await sleep(600);
await p.screenshot({ path: `${dir}/${tag}-tp.png`, timeout: 90000 });
await p.evaluate(() => { const l = window.__game.local; l.view = 'fp'; l.yaw += Math.PI; }); await sleep(600);
await p.screenshot({ path: `${dir}/${tag}-fp2.png`, timeout: 90000 });
console.log(JSON.stringify(await p.evaluate(() => ({ map: window.__game.snap.map, n: window.__game.snap.pl.length, fps: document.getElementById('fps').textContent, guns: window.__game.local.guns }))));
console.log('errors', errs.slice(0, 8));
await b.close();
