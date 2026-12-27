// Goes through every menu with keyboard, pad and touch in a real browser. Usage: node tools/menus.mjs   Pictures go to art-src/qa/menus.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(new URL('../../../easy-game-maker/package.json', import.meta.url))('playwright');
const OUT = 'art-src/qa/menus';
mkdirSync(OUT, { recursive: true });
const server = await createServer({ configFile: 'vite.config.ts', server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const PADS = { xbox: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', playstation: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)' };
const BUTTON = { y: 3, ok: 0, back: 1, attack: 2, aim: 6, help: 8, pause: 9, up: 12, down: 13 };
const KEY = { y: 'w', ok: 'Enter', back: 'Escape', help: 'h', pause: 'p', up: 'ArrowUp', down: 'ArrowDown' };
const fakePad = (id) => {
  const pad = { id, index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  window.__pad = pad;
  navigator.getGamepads = () => [pad, null, null, null];
};

async function run(name) {
  const touch = name === 'touch';
  const context = await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const problems = [];
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text().slice(0, 200)));
  page.on('pageerror', (e) => problems.push(e.message));
  if (PADS[name]) await page.addInitScript(fakePad, PADS[name]);
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.__app?.scenes.current?.menu, null, { timeout: 15000 });
  await page.waitForTimeout(900);
  const shot = (what) => page.screenshot({ path: `${OUT}/${name}-${what}.jpg`, type: 'jpeg', quality: 88 });
  const frames = (n) => page.evaluate((k) => new Promise((done) => { const f = () => (k-- > 0 ? requestAnimationFrame(f) : done()); f(); }), n);
  const press = async (what) => {
    if (PADS[name]) {
      await page.evaluate((i) => { window.__pad.buttons[i] = { pressed: true, value: 1 }; }, BUTTON[what]);
      await frames(4);
      await page.evaluate((i) => { window.__pad.buttons[i] = { pressed: false, value: 0 }; }, BUTTON[what]);
    } else await page.keyboard.press(KEY[what]);
    await frames(6);
  };
  const tap = async (x, y) => { await page.touchscreen.tap(844 / 2 + (x - 640) * (390 / 720), y * (390 / 720)); await frames(6); };
  /** Chooses an item of the list by its place. On touch it is tapped. */
  const pick = async (index, top) => {
    if (touch) return tap(180, top + index * 50);
    for (let i = 0; i < index; i++) await press('down');
    return press('ok');
  };
  const back = async (top) => (touch ? tap(180, top) : press('back'));
  const checks = {};
  const see = async (what, test) => { checks[what] = await page.waitForFunction(test, null, { timeout: 3000 }).then(() => true, () => false); };
  await shot('title');
  await pick(2, 414);
  await see('card', () => window.__app.scenes.current.card.visible);
  await shot('controls');
  if (!touch) {
    await page.evaluate(() => { window.__card = window.__app.scenes.current.card.texture; });
    // Gives a new button to the jump, sees it on the card and in the save, and refuses the one that pauses.
    await press('ok');
    await see('bindingPage', () => window.__app.scenes.current.heading.text === 'Mudar comandos');
    if (name === 'keyboard') { await press('down'); await press('down'); }
    await press('ok');
    await see('listens', () => window.__game.controls.listening);
    await shot('listening');
    if (name === 'keyboard') { await page.keyboard.press('p'); await frames(4); await see('refusesPause', () => window.__game.controls.listening && window.__app.scenes.current.detail.text.startsWith('Esse')); }
    await press('y');
    await see('bound', () => { const b = JSON.parse(localStorage.getItem('last-ninja-save')).bindings; return b.keys.jump === 'KeyW' || b.pad.jump === 3; });
    await press('ok');
    await press(name === 'keyboard' ? 'back' : 'pause');
    await see('cancels', () => !window.__game.controls.listening && window.__app.scenes.current.heading.text === 'Mudar comandos');
    await shot('bindings');
    await press('back');
    await see('cardChanges', () => window.__app.scenes.current.card.visible && window.__app.scenes.current.card.texture !== window.__card);
    await frames(4);
    await shot('controls-new');
  }
  await back(414);
  await see('cardCloses', () => !window.__app.scenes.current.card.visible);
  if (!touch) { await press('up'); await press('up'); }
  await pick(0, 414);
  await see('opens', () => window.__app.scenes.current.world?.stats.tick > 20);
  await see('noCommands', () => !window.__app.scenes.current.hud.commands.visible);
  await shot('play');
  if (!touch) {
    await press('help');
    await see('commandsOnDemand', () => window.__app.scenes.current.hud.commands.visible);
    await press('help');
  }
  if (!touch) {
    await press('y');
    await see('newJump', () => !window.__app.scenes.current.world.player.body.ground);
    await see('lands', () => window.__app.scenes.current.world.player.body.ground);
  }
  if (touch) await tap(1232, 42); else await press('pause');
  await see('pauses', () => window.__app.scenes.current.paused);
  await shot('pause');
  const ticks = await page.evaluate(() => window.__app.scenes.current.world?.stats.tick);
  await frames(20);
  checks.stands = ticks === await page.evaluate(() => window.__app.scenes.current.world?.stats.tick);
  await pick(0, 300);
  await see('resumes', () => !window.__app.scenes.current.paused);
  await frames(12);
  checks.cleanResume = await page.evaluate(() => { const p = window.__app.scenes.current.world.player; return p.slashWait === 0 && p.body.ground; });
  if (name === 'keyboard') {
    // Without the mouse, a cut by key goes where the ninja looks.
    await page.evaluate(() => { const v = window.__app.scenes.current.view; const on = v.onEvent.bind(v); v.onEvent = (e) => { if (e.kind === 'slash') window.__slash = window.__app.scenes.current.world.aim; on(e); }; });
    await page.keyboard.press('j');
    await see('cutsAhead', () => window.__slash === 0);
    await page.waitForTimeout(500);
    // Leaving the window pauses, and what was in the hand is not thrown.
    await page.mouse.move(900, 200);
    await page.mouse.down({ button: 'right' });
    await frames(10);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await see('pausesAway', () => window.__app.scenes.current.paused);
    await page.mouse.up({ button: 'right' });
    await press('ok');
    await see('resumesBack', () => !window.__app.scenes.current.paused);
    await frames(12);
    checks.keepsDart = await page.evaluate(() => window.__app.scenes.current.world.darts === 3);
    // Aims at the lamp, then changes to the bomb.
    await page.mouse.move(900, 200);
    await page.mouse.down({ button: 'right' });
    await frames(14);
    await shot('dart');
    await page.keyboard.press('q');
    await frames(14);
    await see('quickSwap', () => window.__app.scenes.current.world.item === 'bomb');
    await shot('bomb');
    // The event lives one tick, so it is caught where it is sent.
    await page.evaluate(() => { const v = window.__app.scenes.current.view; const on = v.onEvent.bind(v); v.onEvent = (e) => { if (e.kind === 'bomb') window.__bomb = true; on(e); }; });
    await page.mouse.up({ button: 'right' });
    await page.waitForFunction(() => window.__bomb, null, { timeout: 3000 }).catch(() => problems.push('the bomb never fell'));
    await frames(3);
    await shot('burst');
    // Win at once, to see the result.
    await page.evaluate(() => { const w = window.__app.scenes.current.world; w.stats.tick = 700; w.stats.kills = 2; w.stats.scroll = true; Object.assign(w.player.body, { x: w.exit.x, y: w.exit.y }); });
    await see('result', () => window.__app.scenes.current.overlay.visible);
    await page.waitForTimeout(400);
    await shot('result');
    if (!checks.result) problems.push(await page.evaluate(() => { const c = window.__app.scenes.current; const w = c.world; return JSON.stringify({ status: w?.status, alarm: w?.alarm, paused: c.paused, guards: w?.guards.map((g) => g.state), tick: w?.stats.tick }); }));
    checks.saved = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('last-ninja-save') ?? '{"best":{}}').best).length === 1);
    await press('up');
    await press('ok');
    await see('leaves', () => window.__app.scenes.current.menu);
    await page.waitForTimeout(900);
    await press('down');
    await press('ok');
    await shot('stages');
    await press('ok');
    await see('stageRooms', () => window.__app.scenes.current.heading.text.startsWith('Fase 1'));
    await shot('rooms');
  }
  await context.close();
  return { name, checks, problems };
}

const results = await Promise.all(['keyboard', 'xbox', 'playstation', 'touch'].map(run));
await browser.close();
await server.close();
for (const r of results) process.stdout.write(`${JSON.stringify(r)}\n`);
process.exitCode = results.every((r) => Object.values(r.checks).every(Boolean) && !r.problems.length) ? 0 : 1;
