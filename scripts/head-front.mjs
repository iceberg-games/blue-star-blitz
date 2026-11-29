import { chromium } from 'playwright';
import fs from 'node:fs';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); p.on('pageerror', e => console.error(e.message));
await p.goto('http://localhost:5300/tools-head-front.html');
const png = await (await p.waitForFunction(() => window.__png, null, { timeout: 20000 })).jsonValue();
fs.writeFileSync('/workspace/r6shooter-media/r6-head-front.png', Buffer.from(png, 'base64')); await b.close(); console.log('ok');
