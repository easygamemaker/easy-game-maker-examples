// Opens every room in a real browser, takes pictures along it and goes through its exit to the next one. Usage: node tools/rooms.mjs [room...]   Pictures go to art-src/qa/rooms.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(new URL('../../../easy-game-maker/package.json', import.meta.url))('playwright');
const OUT = 'art-src/qa/rooms';
mkdirSync(OUT, { recursive: true });
/** Places to stand in each room: column and row of the feet. */
const SPOTS = {
  1: [[2, 15], [20, 6], [40, 15]], 2: [[2, 15], [20, 6], [44, 15]], 3: [[31, 15], [4, 15], [11, 4]], 4: [[3, 15], [17, 6], [48, 15]],
  5: [[10, 9], [22, 15], [42, 9]], 6: [[8, 15], [28, 12], [46, 9]], 7: [[3, 15], [18, 8], [30, 15]], 8: [[9, 9], [26, 15], [50, 15]],
  9: [[8, 11], [26, 13], [42, 5]], 10: [[6, 11], [22, 11], [44, 8]], 11: [[4, 21], [16, 16], [18, 6]], 12: [[10, 13], [32, 11], [48, 11]],
  13: [[4, 11], [26, 7], [46, 8]], 14: [[3, 11], [24, 7], [42, 8]], 15: [[6, 26], [6, 20], [14, 14]], 16: [[4, 11], [28, 5], [47, 5]],
  17: [[4, 11], [22, 5], [40, 11]],
};
const wanted = process.argv.slice(2).map(Number);
const numbers = Object.keys(SPOTS).map(Number).filter((n) => wanted.length === 0 || wanted.includes(n));
/** Browsers open at the same time. */
const WORKERS = 4;
const server = await createServer({ configFile: 'vite.config.ts', server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });

async function run(n) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const problems = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text().slice(0, 200)));
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto(`${server.resolvedUrls.local[0]}#sala${n}`);
  await page.waitForFunction(() => window.__app?.scenes.current?.world, null, { timeout: 15000 });
  for (const [i, [col, row]] of SPOTS[n].entries()) {
    // Blind guards: only the look of the room matters here.
    await page.evaluate(([c, r]) => {
      const w = window.__app.scenes.current.world;
      Object.assign(w.player.body, { x: (c + 0.5) * 40, y: r * 40, vx: 0, vy: 0 });
      if (!w.blind) { w.blind = true; const go = () => { if (w.status === 'play') { for (const g of w.guards) g.seen = 0; w.player.hidden = true; requestAnimationFrame(go); } }; go(); }
    }, [col, row]);
    await page.waitForTimeout(1300);
    await page.screenshot({ path: `${OUT}/${n}-${i + 1}.jpg`, type: 'jpeg', quality: 88 });
  }
  const door = await page.evaluate(() => {
    const w = window.__app.scenes.current.world;
    w.player.hidden = false;
    // The duel has no door: it ends with the master.
    if (w.boss) { w.boss.lives = 0; w.guards[0].state = 'dead'; return { status: w.status }; }
    const { x, y, w: wide = 0, h = 0 } = w.exit;
    Object.assign(w.player.body, { x: x + wide / 2, y: y + h, vx: 0, vy: 0 });
    return { exit: w.exit, status: w.status };
  });
  const won = await page.waitForFunction(() => window.__app.scenes.current.world.status === 'won', null, { timeout: 3000 }).then(() => true, () => false);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/${n}-result.jpg`, type: 'jpeg', quality: 88 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  const next = await page.evaluate(() => window.__app.scenes.current.world?.room?.id ?? window.__app.scenes.current.constructor.name);
  await page.close();
  return { n, won, next, ...(won ? {} : { door }), problems };
}
const results = [];
const queue = [...numbers];
await Promise.all(Array.from({ length: WORKERS }, async () => { while (queue.length) results.push(await run(queue.shift())); }));
results.sort((a, b) => a.n - b.n);
for (const r of results) console.log(JSON.stringify(r));
await browser.close();
await server.close();
process.exit(results.every((r) => r.won && r.problems.length === 0) ? 0 : 1);
