// Plays the duel in a real browser at its own speed, films each movement of the master and goes on to the end of the game. Usage: node tools/duel.mjs   Pictures go to art-src/qa/duel.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(new URL('../../../easy-game-maker/package.json', import.meta.url))('playwright');
const OUT = 'art-src/qa/duel';
mkdirSync(OUT, { recursive: true });
const server = await createServer({ configFile: 'vite.config.ts', server: { port: 0 }, logLevel: 'error' });
await server.listen();
const [{ ROOMS }, { drive }, { SUMMIT }] = await Promise.all(['/src/data/stages.ts', '/tests/pilot.ts', '/tests/routes/summit.ts'].map((f) => server.ssrLoadModule(f)));
const room = ROOMS.at(-1);
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const problems = [];
const checks = {};

async function play(style) {
  const { w, inputs } = drive(room, SUMMIT[room.id][style](), 4000);
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(`${style}: ${m.text().slice(0, 300)}`));
  page.on('pageerror', (e) => problems.push(`${style}: ${e.message}`));
  await page.goto(`${server.resolvedUrls.local[0]}#sala${ROOMS.length}`);
  await page.waitForFunction(() => window.__app?.scenes.current?.world, null, { timeout: 20000 });
  await page.addScriptTag({ path: 'tools/capture.js' });
  const sheets = await page.evaluate(async (inputs) => {
    const { unpackInput } = await import('/src/sim/input.ts');
    const scene = window.__app.scenes.current;
    const sheets = {};
    let at = 0;
    window.__game.controls.read = () => unpackInput(inputs[at++] ?? 0);
    scene.start();
    const on = scene.react.bind(scene);
    const film = (name, every, count) => {
      if (sheets[name]) return;
      sheets[name] = window.__capture({ every, count, cols: 4, width: 480 }).then((c) => c.toDataURL('image/jpeg', 0.86));
    };
    scene.react = (e) => {
      on(e);
      const { boss, status } = scene.world;
      if (e.kind === 'draw') film(`${boss.move}-${boss.lives}`, 6, 16);
      if (e.kind === 'wound') film(`wound-${boss.lives}`, 5, 16);
      if (e.kind === 'parry') film('parry', 5, 12);
      if (e.kind === 'kill') film('fall', 7, 20);
      if (status === 'dead') film('death', 6, 8);
    };
    sheets.start = window.__capture({ every: 60, count: 4, cols: 2, width: 960 }).then((c) => c.toDataURL('image/jpeg', 0.86));
    const end = performance.now() + 70000;
    while (!scene.overlay.visible && performance.now() < end) await new Promise(requestAnimationFrame);
    return Object.fromEntries(await Promise.all(Object.entries(sheets).map(async ([k, v]) => [k, await v])));
  }, inputs);
  for (const [name, data] of Object.entries(sheets)) writeFileSync(`${OUT}/${style}-${name}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${style}-result.jpg`, type: 'jpeg', quality: 88 });
  checks[`${style}Won`] = await page.evaluate(() => window.__app.scenes.current.world.status === 'won');
  console.log(style, w.stats.tick, 'ticks', Object.keys(sheets).join(' '));
  return page;
}

/** From the result to the three pictures, the sum and the title. */
async function ending(page) {
  const see = async (what, test, timeout = 6000) => { checks[what] = await page.waitForFunction(test, null, { timeout }).then(() => true, () => false); };
  await page.keyboard.press('Enter');
  await see('endingOpens', () => window.__app.scenes.current.constructor.name === 'EndingScene' && window.__app.scenes.current.pictures.length === 3);
  await see('endingMusic', () => window.__game.sounds.track === 'music_ending', 12000);
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}/end-${i + 1}.jpg`, type: 'jpeg', quality: 88 });
    await page.keyboard.press('Enter');
    if (i < 3) await page.waitForFunction((n) => window.__app.scenes.current.page === n, i + 1, { timeout: 4000 }).catch(() => problems.push(`page ${i + 1} never came`));
  }
  await see('backToTitle', () => window.__app.scenes.current.menu !== undefined && window.__app.scenes.current.logo !== undefined);
}
await Promise.all([play('shadow').then((p) => p.close()), play('blade').then(ending)]);
await browser.close();
await server.close();
console.log(JSON.stringify({ checks, problems }));
process.exit(problems.length || Object.values(checks).some((v) => !v) ? 1 : 0);
