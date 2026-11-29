import { chromium } from 'playwright';
import fs from 'node:fs';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); p.on('pageerror', e => console.error(e.message)); p.on('console', m => m.type() === 'error' && console.error(m.text()));
await p.goto('http://localhost:5300/tools-soldier.html' + (process.argv[3] || '') + '');
const png = await (await p.waitForFunction(() => window.__png, null, { timeout: 20000 })).jsonValue();
fs.writeFileSync(process.argv[2] || '/workspace/r6shooter-media/wound-looks.png', Buffer.from(png, 'base64')); await b.close(); console.log('ok');
