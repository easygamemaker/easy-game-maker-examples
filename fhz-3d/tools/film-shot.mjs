// Films one good shot of a stage at 1080p, 30 frames per second, with the robot aiming. For the trailer.
// Usage: PLAYWRIGHT_FROM=<folder with playwright>/ node tools/film-shot.mjs <url> <stage> <fruit> <out.mp4> [last|hurt]
// last: one zombie left, to show the final blow. hurt: every zombie has already taken a hit.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM)('playwright');
const [url, stage, fruit, out, mode] = process.argv.slice(2);
const FPS = 30;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.addInitScript(() => {
  let now = 0; let calls = [];
  performance.now = () => now;
  window.requestAnimationFrame = (f) => calls.push(f);
  window.cancelAnimationFrame = () => {};
  window.__tick = (ms) => { now += ms; const run = calls; calls = []; for (const f of run) f(now); };
  localStorage.fhz3d = JSON.stringify({ muted: true, stages: [] });
});
const until = async (test) => { for (let i = 0; i < 400; i++) { if (await page.evaluate(test)) return; await page.evaluate(() => window.__tick(100)); await page.waitForTimeout(50); } throw new Error('the game did not get there'); };
await page.goto(url);
await page.waitForFunction(() => window.__app?.scenes?.current, null, { timeout: 60000 });
await page.evaluate((index) => window.__app.scenes.current.game.go('loading', { index }), Number(stage));
await until(() => window.__app.scenes.current?.world && window.__app.scenes.current.time > 5);

const plan = await page.evaluate(async ([id, mode]) => {
  const [{ step }, { pull }] = await Promise.all([import('/src/sim/world.ts'), import('/src/sim/sling.ts')]);
  const s = window.__app.scenes.current;
  const onlyOne = mode === 'last';
  const zombies = s.world.zombies.map((z, i) => (onlyOne && i ? { ...z, state: 'dying', age: 20 } : mode ? { ...z, hits: 1 } : z));
  s.world = { ...s.world, zombies, fruit: { ...s.world.fruit, id }, queue: [id, id] };
  const left = (w) => w.zombies.reduce((n, z) => n + (z.state === 'dying' || z.state === 'struck' ? 0 : z.hits), 0);
  const DT = 1 / 60;
  /** The shot when the game is some steps ahead or behind: the film never runs exactly like the plan. */
  const play = (steps, release, tap) => {
    let w = s.world;
    for (let i = 0; i < steps; i++) w = step(w, {}, DT);
    w = step(w, { release }, DT);
    let t = 0;
    for (; t < 9 && w.phase === 'play' && w.fruit?.state === 'flight'; t += DT) w = step(w, { tap: t >= tap && t < tap + DT }, DT);
    for (let k = 0; k < 60; k++) w = step(w, {}, DT);
    return { left: left(w), t };
  };
  let best = null;
  for (const force of onlyOne ? [180, 150, 120, 95] : [180]) for (let angle = 0.06; angle < 0.95; angle += 0.03) for (let tap = 0.3; tap < 1.4; tap += 0.1) {
    const release = pull(-Math.cos(angle) * force, Math.sin(angle) * force);
    const first = play(54, release, tap);
    if (first.t < tap + 0.25 || (best && first.left > best.left)) continue;
    const worst = Math.max(first.left, play(50, release, tap - DT).left, play(58, release, tap + DT).left);
    if (!best || worst < best.left || (worst === best.left && Math.abs(first.t - 1.4) < Math.abs(best.t - 1.4))) best = { left: worst, t: first.t, tap, release };
  }
  if (!best || best.left >= left(s.world)) throw new Error('no shot hits anyone');
  return best;
}, [fruit, mode]);
console.log(fruit, JSON.stringify(plan));

const film = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
const frames = Math.round((0.9 + plan.t + (mode === 'last' ? 5 : 1.7)) * FPS);
const log = [];
for (let i = 0; i < frames; i++) {
  const events = await page.evaluate(([n, p]) => {
    const s = window.__app.scenes.current;
    const heard = [];
    for (const half of [0, 1]) {
      const k = n * 2 + half;
      if (k < 54) s.drag = { x: p.release.x * Math.min(1, k / 36), y: p.release.y * Math.min(1, k / 36) };
      if (k === 54) { s.next = { release: p.release }; s.drag = null; }
      if (k === 54 + Math.round(p.tap * 60)) s.next = { tap: true };
      window.__tick(1000 / 60);
      heard.push(...s.world.events.map((e) => e.type));
    }
    return heard;
  }, [i, plan]);
  for (const e of events) log.push([Number((i / FPS).toFixed(2)), e]);
  film.stdin.write(await page.screenshot({ type: 'jpeg', quality: 95 }));
}
film.stdin.end();
await new Promise((done) => film.on('close', done));
writeFileSync(out.replace('.mp4', '.json'), JSON.stringify(log));
console.log(JSON.stringify(log));
await browser.close();
