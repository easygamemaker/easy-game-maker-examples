// Plays the game with a real mouse in Chrome, on the graphics card, and records it. Usage: node tools/play.mjs <url> <folder>
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)('playwright');
const [url, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
setTimeout(() => process.exit(1), 80000).unref();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: out, size: { width: 1280, height: 720 } } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
await page.goto(url);
await page.waitForFunction(() => window.__app?.scenes?.current, null, { timeout: 15000 });
const state = () => page.evaluate(() => { const w = window.__app.scenes.current.world; return { phase: w.phase, fruit: w.fruit && { s: w.fruit.state, x: w.fruit.x, y: w.fruit.y }, z: w.zombies.map((z) => [Math.round(z.x), z.state]), score: w.score }; });
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const fps = page.evaluate(() => new Promise((done) => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t > 12000) done(n / 12); else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
await page.waitForTimeout(1500); await shot('00-zumbis');
await page.waitForTimeout(2600); await shot('01-pronto');
const FLOOR_AIM = 545;
/** Finds by simulation the pull that hits the first zombie that still walks. */
const aim = () => page.evaluate((goal) => {
  const target = window.__app.scenes.current.world.zombies.find((z) => z.state === 'walk' || z.state === 'run');
  if (!target) return null;
  let best = { miss: 1e9 };
  for (let a = 0.06; a < 1.1; a += 0.02) for (let p = 110; p <= 180; p += 10) {
    let [x, y, vx, vy] = [382 - Math.cos(a) * p, 427 + Math.sin(a) * p, Math.cos(a) * p * 7, -Math.sin(a) * p * 7];
    for (let t = 0; t < 4 && y < 560; t += 1 / 60) { vx /= 1 + 0.1 / 60; vy = (vy + 1102 / 60) / (1 + 0.1 / 60); x += vx / 60; y += vy / 60; const miss = Math.hypot(x - (target.x - 55 * (t + 1.1)), y - goal); if (miss < best.miss) best = { miss, dx: -Math.cos(a) * p, dy: Math.sin(a) * p }; }
  }
  return best;
}, FLOOR_AIM);
let n = 0;
for (let i = 0; i < 4; i++) {
  await page.waitForFunction(() => { const w = window.__app.scenes.current.world; return w.phase !== 'play' || (w.fruit?.state === 'sling' && window.__app.scenes.current.cam < 4); }, null, { timeout: 15000 });
  if ((await state()).phase !== 'play') break;
  const by = i === 1 ? { dx: -120, dy: 95 } : await aim();
  await page.mouse.move(382, 427); await page.mouse.down(); await page.mouse.move(382 + by.dx, 427 + by.dy, { steps: 14 }); await page.waitForTimeout(250);
  if (i === 0) await shot('02-puxando');
  await page.mouse.up();
  if (i === 1) { await page.waitForTimeout(550); await page.mouse.click(640, 200); }
  for (let k = 0; k < 9; k++) { await page.waitForTimeout(210); if (i < 2) await shot(`1${i}-${k}`); }
  console.log(++n, JSON.stringify(await state()));
}
await page.waitForFunction(() => ['blow', 'won', 'lost'].includes(window.__app.scenes.current.world.phase), null, { timeout: 15000 }).catch(() => {});
await page.waitForTimeout(700); await shot('20-golpe');
await page.waitForFunction(() => ['won', 'lost'].includes(window.__app.scenes.current.world.phase), null, { timeout: 15000 }).catch(() => {});
await page.waitForTimeout(700); await shot('21-fim');
console.log(JSON.stringify(await state()), 'fps', (await fps).toFixed(1), 'errors', JSON.stringify(errors.slice(0, 4)));
await context.close(); await browser.close();
