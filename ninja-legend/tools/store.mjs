// Makes the pictures of the store page. Usage: node tools/store.mjs shots [room-id...] | node tools/store.mjs final
// `shots` plays the winning routes and keeps pictures of the blows in art-src/qa/store. `final` writes store/ from the ones in tools/store.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import sharp from 'sharp';
import { createServer } from 'vite';

const OUT = process.argv.includes('--phone') ? 'art-src/qa/store-phone' : 'art-src/qa/store';
const PLACES = ['rooftops', 'market', 'subway', 'tower', 'summit'];
const WORKERS = 3;
/** `--phone` plays with a finger, to look at the small sheets. */
const PHONE = process.argv.includes('--phone');

/** Keeps the picture just drawn some frames after each blow. Runs in the page. */
async function play(inputs) {
  const { unpackInput } = await import('/src/sim/input.ts');
  const scene = window.__app.scenes.current;
  let at = 0;
  window.__game.controls.read = () => unpackInput(inputs[at++] ?? 0);
  scene.start();
  const canvas = document.querySelector('canvas');
  const paper = new OffscreenCanvas(1920, 1080);
  const shots = [];
  const due = [];
  let frame = 0;
  const react = scene.react.bind(scene);
  scene.react = (e) => {
    react(e);
    if (['kill', 'deflect', 'shot', 'parry', 'wound', 'glass'].includes(e.kind)) due.push([frame + 5, e.kind], [frame + 12, `${e.kind}-late`]);
  };
  const marks = [[0.6, 'white'], [1.4, 'colour']];
  const keep = async (name) => {
    paper.getContext('2d').drawImage(canvas, 0, 0, 1920, 1080);
    const bytes = new Uint8Array(await (await paper.convertToBlob({ type: 'image/png' })).arrayBuffer());
    let text = '';
    for (let k = 0; k < bytes.length; k += 8192) text += String.fromCharCode(...bytes.subarray(k, k + 8192));
    shots.push([name, btoa(text)]);
  };
  const jobs = [];
  await new Promise((done) => {
    const end = performance.now() + 50000;
    window.__after = () => {
      frame++;
      while (due.length && due[0][0] <= frame) jobs.push(keep(`${String(frame).padStart(4, '0')}-${due.shift()[1]}`));
      while (scene.blow && marks.length && scene.blow.time >= marks[0][0]) jobs.push(keep(`${String(frame).padStart(4, '0')}-${marks.shift()[1]}`));
      if (scene.world.status !== 'play' && !scene.blow || performance.now() > end) done();
    };
  });
  await Promise.all(jobs);
  return shots;
}

async function shots(wanted) {
  const { chromium } = createRequire(new URL('../../../easy-game-maker/package.json', import.meta.url))('playwright');
  mkdirSync(OUT, { recursive: true });
  const server = await createServer({ configFile: 'vite.config.ts', server: { port: 0 }, logLevel: 'error' });
  await server.listen();
  const load = (file) => server.ssrLoadModule(file);
  const [{ ROOMS }, { drive }, ...routes] = await Promise.all(['/src/data/stages.ts', '/tests/pilot.ts', ...PLACES.map((p) => `/tests/routes/${p}.ts`)].map(load));
  const all = Object.assign({}, ...routes.flatMap((m) => Object.values(m)));
  const jobs = ROOMS.map((room, i) => ({ room, n: i + 1 })).filter(({ room }) => wanted.length === 0 || wanted.includes(room.id));
  const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    while (jobs.length) {
      const { room, n } = jobs.shift();
      const { inputs } = drive(room, all[room.id].blade(), 4000);
      const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, ...(PHONE ? { isMobile: true, hasTouch: true } : {}) });
      await page.addInitScript(() => {
        const raf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = (fn) => raf((t) => { fn(t); window.__after?.(); });
      });
      await page.goto(`${server.resolvedUrls.local[0]}#sala${n}`);
      await page.waitForFunction(() => window.__app?.scenes.current?.world?.stats.tick > 30, null, { timeout: 20000 });
      await page.waitForTimeout(800);
      for (const [name, data] of await page.evaluate(`(${play})(${JSON.stringify(inputs)})`)) writeFileSync(`${OUT}/${room.id}-${name}.png`, Buffer.from(data, 'base64'));
      await page.close();
    }
  }));
  await browser.close();
  await server.close();
}

async function final() {
  const chosen = JSON.parse(readFileSync('tools/store.json', 'utf8'));
  const missing = chosen.filter((name) => !existsSync(`${OUT}/${name}.png`));
  if (missing.length) throw new Error(`Take the shots again, these are missing: ${missing.join(', ')}`);
  mkdirSync('store', { recursive: true });
  await Promise.all([
    sharp('art-src/raw/store-icon.png').resize(512, 512).png().toFile('store/icon.png'),
    sharp('art-src/raw/store-cover.png').resize(1600, 1200, { fit: 'cover' }).jpeg({ quality: 88 }).toFile('store/cover.jpg'),
    ...chosen.map((name, i) => sharp(`${OUT}/${name}.png`).jpeg({ quality: 90 }).toFile(`store/screenshot-${i + 1}.jpg`)),
  ]);
}

const [what, ...rest] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
await (what === 'final' ? final() : shots(rest));
