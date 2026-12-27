// Plays with each device in a real browser and checks that the screen shows its commands. Usage: node tools/devices.mjs
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(new URL('../../../easy-game-maker/package.json', import.meta.url))('playwright');
const OUT = 'art-src/qa/devices';
mkdirSync(OUT, { recursive: true });
const server = await createServer({ configFile: 'vite.config.ts', server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });

const PADS = { xbox: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', playstation: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)' };
const fakePad = (id) => {
  const pad = { id, index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  window.__pad = pad;
  navigator.getGamepads = () => [pad, null, null, null];
};
const state = (page) => page.evaluate(() => {
  const s = window.__app.scenes.current;
  return { x: s.world.player.body.x, y: s.world.player.body.y, wait: s.world.player.slashWait, device: window.__game.controls.device };
});
const seen = (page, test) => page.waitForFunction(test, null, { timeout: 4000 }).then(() => true, () => false);

async function play(name) {
  const touch = name === 'touch';
  const context = await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const problems = [];
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text().slice(0, 200)));
  page.on('pageerror', (e) => problems.push(e.message));
  if (PADS[name]) await page.addInitScript(fakePad, PADS[name]);
  await page.goto(server.resolvedUrls.local[0] + "#sala1");
  await page.waitForFunction(() => window.__app?.scenes.current?.world, null, { timeout: 15000 });
  // A cut lasts 20 ticks, less than a slow answer of the browser, so it is noted when it happens.
  await page.evaluate(() => { const v = window.__app.scenes.current.view; const on = v.onEvent.bind(v); v.onEvent = (e) => { if (e.kind === 'slash') window.__cut = true; if (e.kind === 'jump') window.__jump = true; on(e); }; });
  const first = await state(page);
  const cdp = touch ? await context.newCDPSession(page) : null;
  // Stage units to page pixels.
  const at = (x, y, id) => ({ x: 844 / 2 + (x - 640) * (390 / 720), y: y * (390 / 720), id });
  const fingers = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  if (name === 'keyboard') await page.keyboard.down('d');
  else if (touch) { await fingers('touchStart', at(160, 560, 1)); await fingers('touchMove', at(230, 560, 1)); }
  else await page.evaluate(() => { window.__pad.axes[0] = 1; });
  await page.waitForFunction((x) => window.__app.scenes.current.world.player.body.x > x + 80, first.x, { timeout: 6000 }).catch(() => {});
  const moved = await state(page);
  if (name === 'keyboard') { await page.mouse.move(900, 400); await page.mouse.down(); }
  else if (touch) await fingers('touchStart', at(230, 560, 1), at(1176, 584, 2));
  else await page.evaluate(() => { window.__pad.buttons[2] = { pressed: true, value: 1 }; });
  const cut = await seen(page, () => window.__cut === true);
  if (touch) await fingers('touchEnd');
  const jumped = await (async () => {
    await page.waitForTimeout(300);
    if (name === 'keyboard') { await page.mouse.up(); await page.keyboard.down('Space'); }
    else if (touch) await fingers('touchStart', at(1046, 648, 3));
    else await page.evaluate(() => { window.__pad.buttons[2].pressed = false; window.__pad.buttons[0].pressed = true; });
    return seen(page, () => window.__jump === true);
  })();
  // Last, because it is slow and the ninja keeps running towards a guard meanwhile.
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await context.close();
  return { name, device: moved.device, ran: Math.round(moved.x - first.x), cut, jumped, problems };
}

const results = await Promise.all(['keyboard', 'xbox', 'playstation', 'touch'].map(play));
await browser.close();
await server.close();
for (const r of results) process.stdout.write(`${JSON.stringify(r)}\n`);
process.exitCode = results.every((r) => r.device === r.name && r.ran > 60 && r.cut && r.jumped && !r.problems.length) ? 0 : 1;
