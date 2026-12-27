// Records each blow of the game frame by frame in a real browser. Usage: node tools/blows.mjs [name,name]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(new URL('../../../easy-game-maker/package.json', import.meta.url))('playwright');
const OUT = 'art-src/qa/blows';
mkdirSync(OUT, { recursive: true });
const server = await createServer({ configFile: 'vite.config.ts', server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const problems = [];

/** Each scene puts the pieces in place, presses something and says how to film it. */
const SCENES = {
  slash: { set: (w) => { Object.assign(w.player.body, { x: 480, y: 600 }); w.guards.forEach((g) => { g.state = 'dead'; g.stowed = true; }); }, aim: [600, 565], press: 'attack', film: { crop: { w: 1120, h: 630 }, every: 1, count: 20, cols: 5, width: 380 } },
  kill: { set: (w) => { Object.assign(w.player.body, { x: 640, y: 600 }); Object.assign(w.guards[1].body, { x: 715, y: 600 }); w.guards[1].face = 1; }, aim: [715, 565], press: 'attack', film: { crop: { w: 1120, h: 630 }, every: 2, count: 20, cols: 4, width: 480 } },
  after: { set: (w) => { Object.assign(w.player.body, { x: 640, y: 600 }); Object.assign(w.guards[1].body, { x: 715, y: 600 }); w.guards[1].face = 1; }, aim: [715, 565], press: 'attack', film: { crop: { w: 1120, h: 630 }, every: 8, count: 12, cols: 4, width: 480 } },
  air: { set: (w) => { Object.assign(w.player.body, { x: 610, y: 500, vy: -200, ground: false }); Object.assign(w.guards[1].body, { x: 640, y: 600 }); w.guards[1].face = 1; }, aim: [650, 560], press: 'attack', film: { crop: { w: 1120, h: 630 }, every: 3, count: 16, cols: 4, width: 480 } },
  run: { set: (w) => { Object.assign(w.player.body, { x: 160, y: 600 }); w.guards.forEach((g) => { g.state = 'dead'; g.stowed = true; }); }, keys: ['d'], wait: 250, film: { follow: true, crop: { w: 1120, h: 630 }, every: 3, count: 16, cols: 4, width: 480 } },
  roll: { set: (w) => { Object.assign(w.player.body, { x: 300, y: 600 }); w.guards.forEach((g) => { g.state = 'dead'; g.stowed = true; }); }, keys: ['d', 'Shift'], film: { follow: true, crop: { w: 1120, h: 630 }, every: 2, count: 16, cols: 4, width: 480 } },
  death: { set: (w) => { Object.assign(w.player.body, { x: 640, y: 600 }); const g = w.guards[1]; Object.assign(g.body, { x: 690, y: 600 }); Object.assign(g, { face: -1, state: 'alert', windup: 14, seen: 1 }); w.alarm = 600; }, film: { every: 6, count: 24, cols: 6, width: 320 } },
  deflect: { set: (w) => { Object.assign(w.player.body, { x: 560, y: 600 }); w.bullets.push({ x: 720, y: 562, vx: -900, vy: 0, mine: false }); Object.assign(w.guards[1].body, { x: 860, y: 600 }); w.guards[1].face = -1; }, aim: [800, 562], press: 'attack', film: { crop: { w: 1120, h: 630 }, every: 2, count: 20, cols: 4, width: 480 } },
};

async function film(name) {
  const { set, aim, press, keys = [], wait = 0, film: options } = SCENES[name];
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(`${name}: ${m.text().slice(0, 300)}`));
  page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
  await page.goto(server.resolvedUrls.local[0] + "#sala1");
  await page.waitForFunction(() => window.__app?.scenes.current?.world, null, { timeout: 15000 });
  await page.addScriptTag({ path: 'tools/capture.js' });
  await page.evaluate(`(${set})(window.__app.scenes.current.world)`);
  if (name !== 'deflect' && name !== 'death' && name !== 'air') await page.waitForTimeout(700);
  if (aim) {
    if (name === 'kill' || name === 'after') await page.evaluate(`(${set})(window.__app.scenes.current.world)`);
    const at = await page.evaluate(([x, y]) => window.__aim(x, y), aim);
    await page.mouse.move(at.x, at.y);
  }
  const sheet = page.evaluate(async (o) => (await window.__capture(o)).toDataURL('image/jpeg', 0.88), options);
  if (press) await page.mouse.down();
  for (const key of keys) await page.keyboard.down(key);
  if (wait) await page.waitForTimeout(wait);
  const data = await sheet;
  writeFileSync(`${OUT}/${name}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
  await page.close();
}

const names = process.argv[2]?.split(',') ?? Object.keys(SCENES);
// Two at a time: more would share the GPU and skew the timing.
for (let i = 0; i < names.length; i += 2) await Promise.all(names.slice(i, i + 2).map(film));
console.log(names.length, 'sheets', problems);
await browser.close();
await server.close();
process.exit(problems.length ? 1 : 0);
