// Measures how long the pictures of some rooms take. Usage: node tools/pace.mjs [room...]
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(new URL('../../../easy-game-maker/package.json', import.meta.url))('playwright');
const SECONDS = 4;
const server = await createServer({ configFile: 'vite.config.ts', server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const rooms = process.argv.length > 2 ? process.argv.slice(2) : ['1', '5', '8', '11', '14', '15', '16', '17'];
let slow = false;
// One at a time, or they would slow each other down.
for (const n of rooms) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(`${server.resolvedUrls.local[0]}#sala${n}`);
  await page.waitForFunction(() => window.__app?.scenes.current?.world?.stats.tick > 60, null, { timeout: 20000 });
  const r = await page.evaluate(async (seconds) => {
    const gaps = [];
    let last = performance.now();
    const end = last + seconds * 1000;
    while (last < end) { await new Promise(requestAnimationFrame); const now = performance.now(); gaps.push(now - last); last = now; }
    gaps.sort((a, b) => a - b);
    return { fps: Math.round(gaps.length / seconds), p95: Math.round(gaps[Math.floor(gaps.length * 0.95)] * 10) / 10, lights: window.__app.lighting.lights?.length };
  }, SECONDS);
  slow ||= r.fps < 57;
  console.log(JSON.stringify({ room: Number(n), ...r }));
  await page.close();
}
await browser.close();
await server.close();
process.exit(slow ? 1 : 0);
