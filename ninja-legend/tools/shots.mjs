// Plays the first room in a real browser and takes pictures. Usage: node tools/shots.mjs <out-dir>
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { createServer } from 'vite';

const { chromium } = createRequire(new URL('../../../easy-game-maker/package.json', import.meta.url))('playwright');
const out = process.argv[2] ?? 'art-src/qa/shots';
mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: 'vite.config.ts', server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const problems = [];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text().slice(0, 300)));
page.on('pageerror', (e) => problems.push(e.message));
await page.goto(server.resolvedUrls.local[0] + "#sala1");
await page.waitForFunction(() => window.__app?.scenes.current?.world, null, { timeout: 15000 });
const shot = (name) => page.screenshot({ path: join(out, `${name}.png`) });
const world = (expr) => page.evaluate(`(() => { const w = window.__app.scenes.current.world; const p = w.player.body; return ${expr}; })()`);
const until = (expr, ms = 8000) => page.waitForFunction(`(() => { const w = window.__app.scenes.current.world; const p = w.player.body; return ${expr}; })()`, null, { timeout: ms });
const place = (x, y) => page.evaluate(([px, py]) => { Object.assign(window.__app.scenes.current.world.player.body, { x: px, y: py, vx: 0, vy: 0 }); }, [x, y]);

await page.waitForTimeout(900);
await shot('1-start');
const frames = await page.evaluate(() => new Promise((done) => {
  const t = [];
  const tick = (now) => { t.push(now); if (t.length < 240) requestAnimationFrame(tick); else done(t.slice(1).map((v, i) => v - t[i]).sort((a, b) => a - b)); };
  requestAnimationFrame(tick);
}));
// On the first roof, over the lookout.
await place(19 * 40, 6 * 40);
await page.waitForTimeout(700);
await page.keyboard.down('s');
await page.waitForTimeout(500);
await shot('2-roof');
await page.keyboard.up('s');
// Behind the ground lookout, one cut.
await place(12 * 40, 15 * 40);
await until('w.guards[1].face === 1 && w.guards[1].body.vx > 0 && w.guards[1].state === "patrol"', 12000);
await page.evaluate(() => { const w = window.__app.scenes.current.world; w.player.body.x = w.guards[1].body.x - 78; });
await page.waitForTimeout(500);
const g = await world('(() => { const c = window.__app.scenes.current.children[0]; const b = w.guards[1].body; return { x: b.x * c.scaleX + c.x, y: (b.y - 35) * c.scaleY + c.y }; })()');
await page.mouse.move(g.x, g.y);
await page.mouse.down();
await until('w.stats.kills > 0', 3000).catch(() => problems.push('the slash missed'));
await page.waitForTimeout(60);
await shot('3-slash');
await page.mouse.up();
// Seen on the other side of the column.
await place(27.5 * 40, 15 * 40);
await until('w.alarm > 0 || w.status !== "play"', 9000).catch(() => problems.push('nobody saw the player'));
await page.keyboard.down('f');
await page.waitForTimeout(350);
await shot('4-alarm-focus');
await page.keyboard.up('f');
console.log({ p50: frames[frames.length >> 1], p95: frames[Math.floor(frames.length * 0.95)], p99: frames[Math.floor(frames.length * 0.99)], problems });
await browser.close();
await server.close();
process.exit(problems.length ? 1 : 0);
