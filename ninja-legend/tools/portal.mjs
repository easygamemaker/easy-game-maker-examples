// Opens the built game the way the Play portal does: other origin, sandboxed frame and its security policy.
// Safari is checked by hand: --serve and the iOS Simulator.
// Usage: node tools/portal.mjs [--serve]   Needs dist/web (npx egm publish --dry-run). Pictures go to art-src/qa/portal.
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';

const OUT = 'art-src/qa/portal';
const [APP, GAME] = [5190, 5191];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const POLICY = `default-src 'self'; connect-src 'self'; frame-ancestors http://localhost:${APP}; base-uri 'none'; form-action 'none'`;
const game = createServer((req, res) => {
  const file = join('dist/web', normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/\/$/, '/index.html'));
  const found = file.startsWith('dist/web') && existsSync(file) && statSync(file).isFile();
  res.writeHead(found ? 200 : 404, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Content-Security-Policy': POLICY, 'X-Content-Type-Options': 'nosniff', ...(found ? { 'Content-Length': statSync(file).size } : {}) });
  if (found) createReadStream(file).pipe(res); else res.end();
}).listen(GAME);
const app = createServer((_, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html' });
  res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#111"><iframe src="http://localhost:${GAME}/" sandbox="allow-scripts allow-same-origin allow-pointer-lock" allow="autoplay; fullscreen; gamepad" style="border:0;width:100vw;height:100vh;display:block"></iframe>`);
}).listen(APP);

async function check() {
  const { chromium, devices } = createRequire(new URL('../../../easy-game-maker/package.json', import.meta.url))('playwright');
  mkdirSync(OUT, { recursive: true });
  const phone = { ...devices['iPhone 13 landscape'] };
  const runs = [
    ['desktop', chromium, { viewport: { width: 1280, height: 720 } }, { headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }],
    ['phone', chromium, { ...phone, defaultBrowserType: undefined }, { headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }],
  ];
  let failed = false;
  // One at a time: two browsers share the graphics card and spoil the frame rate.
  for (const [name, kind, options, launch] of runs) {
    const problems = [];
    try {
      const browser = await kind.launch(launch);
      const page = await (await browser.newContext(options)).newPage();
      page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text().slice(0, 220)));
      page.on('pageerror', (e) => problems.push(e.message));
      page.on('response', (r) => r.status() >= 400 && !r.url().endsWith('favicon.ico') && problems.push(`${r.status()} ${r.url()}`));
      const from = Date.now();
      await page.goto(`http://localhost:${APP}/`);
      await page.frameLocator('iframe').locator('canvas').waitFor({ timeout: 20000 });
      await page.waitForTimeout(3500);
      const { width, height } = page.viewportSize();
      const shot = (n) => page.screenshot({ path: `${OUT}/${name}-${n}.jpg`, type: 'jpeg', quality: 80 });
      const touch = Boolean(options.hasTouch);
      await shot(1);
      for (let i = 2; i <= 4; i++) {
        if (touch) await page.touchscreen.tap(width * 0.25, height * 0.56); else { await page.mouse.click(width / 2, height / 2); await page.keyboard.press('Enter'); }
        await page.waitForTimeout(1800);
        await shot(i);
      }
      const fps = await page.frames()[1].evaluate(() => new Promise((done) => { let n = 0; const end = performance.now() + 2000; const f = () => { n++; if (performance.now() < end) requestAnimationFrame(f); else done(n / 2); }; requestAnimationFrame(f); }));
      const saves = await page.frames()[1].evaluate(() => { try { localStorage.setItem('x', '1'); localStorage.removeItem('x'); return true; } catch { return false; } });
      console.log(JSON.stringify({ name, ok: problems.length === 0, fps, saves, seconds: (Date.now() - from) / 1000, problems }));
      await browser.close();
    } catch (e) { problems.push(e.message.slice(0, 300)); console.log(JSON.stringify({ name, ok: false, problems })); }
    failed ||= problems.length > 0;
  }
  return failed ? 1 : 0;
}

if (process.argv.includes('--serve')) console.log(`http://localhost:${APP}/`);
else {
  const code = await check();
  game.close();
  app.close();
  process.exit(code);
}
