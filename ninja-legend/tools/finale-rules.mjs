// Checks the last blow in real time: 60 pictures per second under it, pause, restart, options, and the time of the grade.
// Usage: node tools/finale-rules.mjs
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(new URL('../../../easy-game-maker/package.json', import.meta.url))('playwright');
const server = await createServer({ configFile: 'vite.config.ts', server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const problems = [];
let failed = false;
const say = (name, ok, more) => { failed ||= !ok; console.log(JSON.stringify({ name, ok, ...more })); };

async function open(room) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text().slice(0, 200)));
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto(`${server.resolvedUrls.local[0]}#sala${room}`);
  await page.waitForFunction(() => window.__app?.scenes.current?.world?.stats.tick > 30, null, { timeout: 20000 });
  await page.waitForFunction(() => { const { falls } = window.__game; return ['akemi-finish', 'akemi-rise', 'akemi-dive'].every((n) => falls.has(n)) && window.__app.scenes.current.world.guards.every((g) => falls.has(`${g.kind}-fall`)); }, null, { timeout: 20000 });
  await page.evaluate(() => {
    const none = { moveX: 0, down: false, jump: false, attack: false, roll: false, focus: false, aiming: false, swap: false, use: false, aim: 0 };
    /** The last guard alive is right in front of the player, who cuts. */
    window.__strike = async () => {
      const sc = window.__app.scenes.current;
      const w = sc.world;
      w.guards.slice(1).forEach((g) => Object.assign(g, { state: 'dead', stowed: true }));
      const g = w.guards[0];
      Object.assign(g.body, { x: w.player.body.x + 60, y: w.player.body.y, vx: 0, vy: 0 });
      Object.assign(g, { face: 1, state: 'patrol', wait: 9999, seen: 0 });
      if (w.boss) { w.boss.lives = 1; g.recover = 99; }
      let n = 0;
      window.__game.controls.read = () => ({ ...none, attack: ++n === 2 });
      for (let i = 0; i < 60 && !sc.blow; i++) await new Promise(requestAnimationFrame);
      return Boolean(sc.blow);
    };
    window.__clean = () => {
      const sc = window.__app.scenes.current;
      return { blow: Boolean(sc.blow), lights: window.__app.lighting.enabled, turn: sc.view.lit.rotation, hidden: sc.view.covered.size, hud: sc.hud.visible, player: sc.view.player.visible };
    };
  });
  return page;
}
const clean = (c, hud = true) => !c.blow && c.lights && c.turn === 0 && c.hidden === 0 && c.player && c.hud === hud;
const wait = (page, ms) => page.evaluate((t) => new Promise((r) => setTimeout(r, t)), ms);

for (const room of [1, 2, 4, 8, 12, 16, 17]) {
  const page = await open(room);
  // A page that has just opened drops pictures by itself.
  await wait(page, 1200);
  const started = await page.evaluate(() => window.__strike());
  const r = await page.evaluate(async () => {
    const sc = window.__app.scenes.current;
    const gaps = [];
    let last = performance.now();
    while (sc.blow && gaps.length < 600) { await new Promise(requestAnimationFrame); const now = performance.now(); gaps.push(now - last); last = now; }
    const total = gaps.reduce((a, b) => a + b, 0);
    return { fps: Math.round((gaps.length / total) * 1000), worst: Math.round(Math.max(...gaps)), at: gaps.indexOf(Math.max(...gaps)), seconds: Math.round(total) / 1000, spared: sc.spared };
  });
  say(`room ${room}`, started && r.fps >= 57 && r.worst < 40, r);
  await page.close();
}

const page = await open(4);
await page.evaluate(() => window.__strike());
await wait(page, 400);
const held = await page.evaluate(async () => {
  const sc = window.__app.scenes.current;
  sc.pause();
  const before = sc.blow.time;
  await new Promise((r) => setTimeout(r, 400));
  return { before, after: sc.blow.time };
});
say('pause holds it', held.before === held.after, held);
await page.evaluate(() => { const sc = window.__app.scenes.current; sc.overlay.visible = false; sc.start(); });
await wait(page, 200);
const again = await page.evaluate(() => window.__clean());
say('starting the room again cleans it', clean(again), again);

const quiet = await open(8);
const dim = await quiet.evaluate(async () => {
  const { save } = window.__game;
  save.set({ ...save.value, options: { ...save.value.options, flash: 0, shake: 0 } });
  const started = await window.__strike();
  await new Promise((r) => setTimeout(r, 300));
  const sc = window.__app.scenes.current;
  return { started, paper: sc.blow.page.color, turn: sc.view.lit.rotation };
});
say('no flashes and no shaking', dim.started && dim.turn === 0, dim);
await quiet.close();
say('no messages in the console', problems.length === 0, { problems });
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
