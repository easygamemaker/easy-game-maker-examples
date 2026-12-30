// Opens the finished game like Play does (another origin, isolated frame, its security rules) and plays it with touches only.
// Usage: PLAYWRIGHT_FROM=<folder with playwright>/ node tools/check-portal.mjs <folder for pictures> [phone|desktop] [slow factor] [folder of the game]
// NO_GPU=1 draws everything in the processor, the worst case.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';

const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM)('playwright');
const [out, kind = 'phone', slow = '1', root = 'dist'] = process.argv.slice(2);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4' };
const RULE = "default-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'";
setTimeout(() => { console.error('took too long'); process.exit(1); }, 110_000).unref();

const game = createServer((q, r) => {
  const f = join(root, normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/\/$/, '/index.html'));
  if (!existsSync(f) || !statSync(f).isFile()) { r.writeHead(404).end(); return; }
  const body = readFileSync(f);
  const range = /bytes=(\d+)-(\d*)/.exec(q.headers.range ?? '');
  const [from, to] = range ? [Number(range[1]), range[2] ? Number(range[2]) : body.length - 1] : [0, body.length - 1];
  r.writeHead(range ? 206 : 200, { 'Content-Type': TYPES[extname(f)] ?? 'application/octet-stream', 'Content-Security-Policy': RULE, 'Accept-Ranges': 'bytes', 'Content-Length': to - from + 1, ...(range ? { 'Content-Range': `bytes ${from}-${to}/${body.length}` } : {}) });
  r.end(body.subarray(from, to + 1));
}).listen(0);
const port = game.address().port;
const portal = createServer((_, r) => r.writeHead(200, { 'Content-Type': 'text/html' }).end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><body style="margin:0;overflow:hidden"><iframe src="http://localhost:${port}/" allow="autoplay; fullscreen; gamepad" sandbox="allow-scripts allow-same-origin allow-pointer-lock" style="border:0;width:100vw;height:100vh;display:block"></iframe>`)).listen(0);

const phone = kind === 'phone';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [...(process.env.NO_GPU ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=metal', '--enable-gpu']), '--mute-audio'] });
const context = await browser.newContext(phone ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 810 }, deviceScaleFactor: 4 / 3, hasTouch: true });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && !m.text().includes("focus-without-user-activation") && errors.push(m.text().slice(0, 200)));
page.on('pageerror', (e) => errors.push(e.message));
page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
const cdp = await context.newCDPSession(page);
if (Number(slow) > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(slow) });
const frame = () => page.frames()[1];
const size = page.viewportSize();
const k = Math.min(size.width / 1280, size.height / 720);
const at = (x, y) => ({ x: (size.width - 1280 * k) / 2 + x * k, y: (size.height - 720 * k) / 2 + y * k });
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [at(x, y)] });
const tap = async (x, y) => { await touch('touchStart', x, y); await page.waitForTimeout(60); await touch('touchEnd'); };
const drag = async (from, to, look) => {
  await touch('touchStart', ...from);
  for (let i = 1; i <= 10; i++) { await touch('touchMove', from[0] + ((to[0] - from[0]) * i) / 10, from[1] + ((to[1] - from[1]) * i) / 10); await page.waitForTimeout(25); }
  if (look) await look();
  await touch('touchEnd');
};
const shot = (n) => page.screenshot({ path: join(out, `${kind}-${n}.jpg`), type: 'jpeg', quality: 85 });
const video = () => frame().evaluate(() => { const v = document.querySelector('.film video'); return v && { seconds: v.currentTime, silent: v.muted, offers: !document.querySelector('.film .sound').hidden }; });
const watch = () => frame().evaluate(() => { const t = []; let last = performance.now(); window.__on = true; const f = (now) => { t.push(now - last); last = now; if (window.__on) requestAnimationFrame(f); }; requestAnimationFrame(f); window.__t = t; });
const pace = () => frame().evaluate(() => { window.__on = false; const t = window.__t.slice(2).sort((a, b) => a - b); const p = (q) => Math.round(t[Math.floor(q * (t.length - 1))] * 10) / 10; return { frames: t.length, fps: Math.round(1000 / (t.reduce((a, b) => a + b) / t.length)), half: p(0.5), p95: p(0.95), worst: p(1), over50: t.filter((x) => x > 50).length }; });
const start = async () => { const t = Date.now(); await page.goto(`http://localhost:${portal.address().port}/`); await page.frameLocator('iframe').locator('canvas').waitFor(); await page.waitForLoadState('load'); await page.waitForTimeout(2500 * Math.sqrt(Number(slow))); return Date.now() - t; };

console.log('ready after', await start());
const first = Date.now();
while (!(await frame().evaluate(() => Boolean(document.querySelector('.film')))) && Date.now() - first < 15_000) { await tap(610, 590); await page.waitForTimeout(400); }
console.log('film after', Date.now() - first, JSON.stringify(errors));
await page.waitForTimeout(3000);
console.log('opening', JSON.stringify(await video()));
await shot('1-film');
await page.frameLocator('iframe').locator('.film .skip').tap({ timeout: 8000 });
await page.waitForTimeout(9500);
await drag([382, 427], [215, 500], () => shot('2-aim'));
await page.waitForTimeout(1300);
await shot('3-flight');
console.log('saved', await frame().evaluate(() => localStorage.fhz3d));

await frame().evaluate(() => { localStorage.fhz3d = JSON.stringify({ muted: false, seen: true, stages: Array.from({ length: 19 }, () => ({ stars: 3, score: 100 })) }); });
await start();
await tap(610, 590);
await page.waitForTimeout(2500);
await shot('4-map');
await tap(1174, 466);
await page.waitForTimeout(9000);
await watch();
for (let i = 0; i < 3; i++) { await drag([382, 427], [215, 480]); await page.waitForTimeout(700); await tap(700, 300); await page.waitForTimeout(2600); }
console.log('stage 18', JSON.stringify(await pace()));
await shot('5-stage');

await start();
await tap(610, 590);
await page.waitForTimeout(2500);
await tap(1180, 638);
await page.waitForTimeout(2500);
console.log('antidote', JSON.stringify(await video()));
await page.frameLocator('iframe').locator('.film .skip').tap({ timeout: 8000 });
await page.waitForTimeout(5000);
await watch();
await touch('touchStart', 640, 350);
for (let i = 0; i < 80; i++) { await touch('touchMove', 640 + Math.sin(i / 9) * 160, 350 + Math.cos(i / 7) * 120); await page.waitForTimeout(100); if (i === 40) await shot('6-fall'); }
await touch('touchEnd');
console.log('fall', JSON.stringify(await pace()));
console.log('errors', JSON.stringify([...new Set(errors)]));
await browser.close();
process.exit(errors.length ? 1 : 0);
