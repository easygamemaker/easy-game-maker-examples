// Films a scripted match with a virtual clock: every frame is drawn, however busy the computer is.
// Usage: node tools/film-game.mjs <url> <out.mp4> [seconds]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)('playwright');
const [url, out, seconds = '40'] = process.argv.slice(2);
const FPS = 60;
const EVERY = 2; // the film has 30 frames per second, the game runs at 60
setTimeout(() => { console.error('too slow, stopping'); process.exit(1); }, 540000).unref();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => {
  let now = 0; let calls = [];
  performance.now = () => now;
  window.requestAnimationFrame = (f) => calls.push(f);
  window.cancelAnimationFrame = () => {};
  window.__tick = (ms) => { now += ms; const run = calls; calls = []; for (const f of run) f(now); };
});
await page.goto(url);
await page.waitForFunction(() => window.__app?.scenes?.current, null, { timeout: 60000 });
/** The player: aims by simulation at the first zombie still on its feet, pulls slowly, releases. */
await page.evaluate(() => {
  const canvas = document.querySelector('canvas');
  const fire = (type, x, y) => { const r = canvas.getBoundingClientRect(); (type === 'pointerdown' ? canvas : canvas).dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: r.left + x * r.width / 1280, clientY: r.top + y * r.height / 720 })); };
  const aim = (target) => {
    let best = { miss: 1e9 };
    for (let a = 0.06; a < 1.1; a += 0.02) for (let p = 110; p <= 180; p += 10) {
      let [x, y, vx, vy] = [382 - Math.cos(a) * p, 427 + Math.sin(a) * p, Math.cos(a) * p * 7, -Math.sin(a) * p * 7];
      for (let t = 0; t < 4 && y < 560; t += 1 / 60) { vx /= 1 + 0.1 / 60; vy = (vy + 1102 / 60) / (1 + 0.1 / 60); x += vx / 60; y += vy / 60; const miss = Math.hypot(x - (target.x - 55 * (t + 1.1)), y - 545); if (miss < best.miss) best = { miss, dx: -Math.cos(a) * p, dy: Math.sin(a) * p }; }
    }
    return best;
  };
  let plan = null; let shots = 0; let flight = 0; let title = 0;
  window.__player = () => {
    const w = window.__app.scenes.current.world;
    if (!w) { if (++title === 200) { fire('pointerdown', 610, 590); fire('pointerup', 610, 590); } return; }
    if (w.phase !== 'play') return;
    if (w.fruit?.state === 'flight') { flight++; if (shots === 2 && flight === 33) { fire('pointerdown', 640, 200); fire('pointerup', 640, 200); } return; }
    flight = 0;
    const target = w.zombies.find((z) => z.state === 'walk' || z.state === 'run');
    if (!plan && target && w.fruit?.state === 'sling' && w.fruit.age > 0.7 && window.__app.scenes.current.cam < 4) { plan = { t: 0, ...(shots === 1 ? { dx: -122, dy: 96 } : aim(target)) }; fire('pointerdown', 382, 427); }
    if (!plan) return;
    plan.t++;
    const k = Math.min(1, plan.t / 34); const s = k * k * (3 - 2 * k);
    fire('pointermove', 382 + plan.dx * s, 427 + plan.dy * s);
    if (plan.t > 48) { fire('pointerup', 382 + plan.dx, 427 + plan.dy); plan = null; shots++; }
  };
});
const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS / EVERY), '-i', '-', '-vf', 'scale=1280:720:flags=lanczos', '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
const events = [];
const total = Number(seconds) * FPS / EVERY;
const BATCH = 10;
for (let i = 0; i < total; i += BATCH) {
  const { pictures, log, done } = await page.evaluate(async ([n, every, ms]) => {
    const pictures = []; const log = [];
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < every; k++) { window.__player(); window.__tick(ms); await null; const scene = window.__app.scenes.current; window.__clock = (window.__clock ?? 0) + ms / 1000; for (const e of scene.world?.events ?? []) log.push([Number(window.__clock.toFixed(2)), e.type]); }
      pictures.push(document.querySelector('canvas').toDataURL('image/jpeg', 0.93).slice(23));
    }
    return { pictures, log, done: ((w) => ['won', 'lost'].includes(w?.phase) && w.phaseAge > 4)(window.__app.scenes.current.world) };
  }, [BATCH, EVERY, 1000 / FPS]);
  for (const p of pictures) if (!ff.stdin.write(Buffer.from(p, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
  events.push(...log);
  if (done) break;
}
ff.stdin.end();
await new Promise((r) => ff.on('close', r));
console.log(JSON.stringify([...new Map(events.map((e) => [e.join(), e])).values()]), 'errors', JSON.stringify(errors.slice(0, 3)));
await browser.close();
