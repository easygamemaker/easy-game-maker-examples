// Plays the winning routes of tests/routes in the real game, in a browser. Usage: node tools/routes.mjs [room-id...]   Pictures go to art-src/qa/routes.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(new URL('../../../easy-game-maker/package.json', import.meta.url))('playwright');
const OUT = 'art-src/qa/routes';
mkdirSync(OUT, { recursive: true });
/** Browsers open at the same time, and ticks of the room per picture drawn. */
const WORKERS = 4;
const SPEED = 12;
const server = await createServer({ configFile: 'vite.config.ts', server: { port: 0 }, logLevel: 'error' });
await server.listen();
const load = (file) => server.ssrLoadModule(file);
const [{ ROOMS }, { drive }, ...routes] = await Promise.all(['/src/data/stages.ts', '/tests/pilot.ts', ...['rooftops', 'market', 'subway', 'tower', 'summit'].map((p) => `/tests/routes/${p}.ts`)].map(load));
const all = Object.assign({}, ...routes.flatMap((m) => Object.values(m)));
const wanted = process.argv.slice(2);
const jobs = ROOMS.flatMap((room, i) => (wanted.length === 0 || wanted.includes(room.id) ? ['shadow', 'blade'].map((style) => {
  const { w, inputs } = drive(room, all[room.id][style](), 4000);
  return { n: i + 1, id: room.id, style, inputs, expected: { status: w.status, ...w.stats } };
}) : [])).sort((a, b) => b.inputs.length - a.inputs.length);
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });

/** Ticks the player may lose or win by standing still after the last blow. */
const RESTART = 40;

async function run({ n, id, style, inputs, expected }) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const problems = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text().slice(0, 200)));
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto(`${server.resolvedUrls.local[0]}#sala${n}`);
  await page.waitForFunction(() => window.__app?.scenes.current?.world, null, { timeout: 20000 });
  await page.waitForFunction(() => { const { falls } = window.__game; return ['akemi-finish', 'akemi-rise', 'akemi-dive'].every((n) => falls.has(n)) && window.__app.scenes.current.world.guards.every((g) => falls.has(`${g.kind}-fall`)); }, null, { timeout: 8000 }).catch(() => problems.push('the last blow never loaded'));
  const { spared, cleared, ...got } = await page.evaluate(async ({ inputs, speed }) => {
    const { unpackInput } = await import('/src/sim/input.ts');
    const scene = window.__app.scenes.current;
    // From the very first tick, with the recording in place of the keys.
    let at = 0;
    window.__game.controls.read = () => unpackInput(inputs[at++] ?? 0);
    scene.start();
    const w = scene.world;
    const blow = scene.startBlow.bind(scene);
    let cleared = '';
    scene.startBlow = () => { const done = blow(); if (w.guards.every((g) => g.state === 'dead')) cleared ||= done ? 'last blow' : 'plain'; return done; };
    const tick = scene.onFixedUpdate.bind(scene);
    scene.onFixedUpdate = () => { for (let i = 0; i < speed; i++) tick(); };
    const end = performance.now() + 60000;
    while (w.status === 'play' && performance.now() < end) await new Promise(requestAnimationFrame);
    return { status: w.status, ...w.stats, tick: w.stats.tick - scene.spared, spared: scene.spared, cleared };
  }, { inputs, speed: SPEED });
  await page.waitForFunction(() => window.__app.scenes.current.overlay.visible, null, { timeout: 5000 }).catch(() => problems.push('the result never came'));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${id}-${style}.jpg`, type: 'jpeg', quality: 80 });
  await page.close();
  if (cleared === 'plain') problems.push('the last guard fell without the last blow');
  // The room runs alone under the last blow. Those ticks do not count, but the player starts again from rest.
  const close = spared > 0 && Math.abs(got.tick - expected.tick) <= RESTART;
  const same = JSON.stringify({ ...got, tick: close ? expected.tick : got.tick }) === JSON.stringify(expected);
  return { id, style, ok: same && got.status === 'won' && problems.length === 0, ticks: got.tick, cleared, ...(spared ? { spared, over: got.tick - expected.tick } : {}), ...(same ? {} : { got, expected }), problems };
}
const results = [];
await Promise.all(Array.from({ length: WORKERS }, async () => { while (jobs.length) results.push(await run(jobs.shift())); }));
results.sort((a, b) => a.id.localeCompare(b.id));
for (const r of results) console.log(JSON.stringify(r));
await browser.close();
await server.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
