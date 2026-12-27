// Films the last blow of a stage with an exact clock of 60 pictures per second. Usage: node tools/finale.mjs [--video] [case...]
// A case is <who>-<side|up|down|far>-<right|left>. Pictures and videos go to art-src/qa/finale.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(new URL('../../../easy-game-maker/package.json', import.meta.url))('playwright');
const OUT = 'art-src/qa/finale';
const GUARDS = ['lookout', 'brute', 'shooter', 'shield'];
const ALL = [
  ...GUARDS.flatMap((g) => [`${g}-side-right`, `${g}-side-left`]),
  'lookout-up-right', 'brute-down-right', 'shooter-down-left', 'shield-up-left', 'shooter-far-right', 'brute-far-left', 'boss-side-right', 'boss-side-left',
];
/** The last room of a stage where each one is filmed. */
const ROOM = { lookout: 4, brute: 8, shooter: 12, shield: 16, boss: 17 };
const args = process.argv.slice(2);
const video = args.includes('--video');
const asked = args.filter((a) => !a.startsWith('--'));
const cases = asked.length ? asked : ALL;
const WORKERS = 4;
mkdirSync(OUT, { recursive: true });
const server = await createServer({ configFile: 'vite.config.ts', server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });

/** A clock the test moves by hand, so no picture is lost however slow the capture is. */
function clock() {
  const now = performance.now.bind(performance);
  const raf = window.requestAnimationFrame.bind(window);
  let [at, queue, manual] = [0, [], false];
  performance.now = () => (manual ? at : now());
  window.requestAnimationFrame = (fn) => (manual ? queue.push(fn) : raf((t) => (manual ? queue.push(fn) : fn(t))));
  window.__hold = () => { at = now(); manual = true; };
  window.__tick = () => { at += 1000 / 60; const run = queue; queue = []; run.forEach((fn) => fn(at)); };
}

async function scene([who, cut, way], every) {
  const { NO_INPUT } = await import('/src/sim/input.ts');
  const { blocksAt } = await import('/src/sim/tiles.ts');
  const { clipOf } = await import('/src/view/blowPlan.ts');
  const sc = window.__app.scenes.current;
  const { controls, falls } = window.__game;
  const w = sc.world;
  const right = way === 'right';
  const ready = async (name) => { for (let i = 0; i < 400 && !falls.has(clipOf(name)); i++) await new Promise((r) => setTimeout(r, 25)); return falls.has(clipOf(name)); };
  const index = w.guards.findIndex((g) => g.kind === who);
  if (index < 0) return { error: `no ${who} here` };
  if (!(await ready(who)) || !(await ready('side')) || !(await ready('up')) || !(await ready('down'))) return { error: 'the movements did not load' };
  const [g, p] = [w.guards[index], w.player.body];
  w.guards.forEach((o, i) => { if (i !== index) Object.assign(o, { state: 'dead', stowed: true }); });
  // A long clear stretch of floor, so the blow has room to both sides.
  const T = 40;
  const clear = (c, r) => [0, 1, 2, 3].every((k) => !blocksAt(w.tiles, (c + 0.5) * T, (r - k) * T - 20));
  let spot = null;
  for (let r = w.tiles.rows - 1; r > 5 && !spot; r--) for (let c = 9; c < w.tiles.cols - 9 && !spot; c++) {
    if (Array.from({ length: 15 }, (_, k) => c - 7 + k).every((k) => clear(k, r) && blocksAt(w.tiles, (k + 0.5) * T, r * T + 4))) spot = { x: (c + 0.5) * T, y: r * T };
  }
  if (!spot) return { error: 'no clear floor' };
  Object.assign(g.body, { ...spot, vx: 0, vy: 0, ground: true });
  Object.assign(g, { face: right ? 1 : -1, wait: 9999, state: 'patrol' });
  w.hazards.forEach((h) => { h.active = false; });
  w.hazardsOff = true;
  if (w.boss) { w.boss.lives = 1; Object.assign(g, { state: 'alert', recover: 9999, face: right ? -1 : 1 }); }
  const s = right ? 1 : -1;
  const start = { side: [-170, 0], up: [-30, 0], down: [-34, -92], far: [-330, 0] }[cut];
  const aim = { side: right ? 0 : 128, up: right ? 216 : 168, down: right ? 48 : 80, far: 0 }[cut];
  Object.assign(p, { x: spot.x + s * start[0], y: spot.y + start[1], vx: 0, vy: 0 });
  w.player.face = s;
  let hold = 0;
  controls.read = () => {
    Object.assign(g, { windup: 0, seen: 0 });
    if (g.kind !== 'boss' && g.state !== 'dead') Object.assign(g, { face: s, wait: 9999, state: 'patrol' });
    if (sc.blow || w.guards[index].state === 'dead') return NO_INPUT;
    hold++;
    if (hold < 25) { if (cut === 'down') Object.assign(p, { y: spot.y + start[1], vy: 0 }); return NO_INPUT; }
    if (cut === 'far') { if (hold === 25) w.bullets.push({ x: p.x + s * 40, y: p.y - 44, vx: s * 1300, vy: 0, mine: true }); return NO_INPUT; }
    const near = Math.abs(g.body.x - p.x) < 72;
    if (cut === 'side' && !near) return { ...NO_INPUT, moveX: s };
    return { ...NO_INPUT, attack: hold % 2 === 0, aim };
  };
  const canvas = document.querySelector('canvas');
  const small = new OffscreenCanvas(1280, 720);
  const ctx = small.getContext('2d');
  window.__hold();
  const shots = [];
  const track = [];
  let [seen, after, n, shown] = [false, 0, 0, 0];
  while (after < 45 && (seen ? n < shown + 240 : n < 500)) {
    window.__tick();
    // Loading and sound answer outside of the clock.
    if (n % 10 === 0) await new Promise((r) => setTimeout(r));
    const { blow } = sc;
    if (blow) { if (!seen) { seen = true; shown = n; } const { lit } = sc.view; track.push({ t: blow.time, white: blow.white, zoom: lit.scaleX, x: blow.victim.x * lit.scaleX + lit.x, y: blow.victim.y * lit.scaleY + lit.y }); }
    if (seen && !blow) after++;
    if (every === 1 || (seen && n % every === 0)) {
      ctx.drawImage(canvas, 0, 0, 1280, 720);
      const bytes = new Uint8Array(await (await small.convertToBlob({ type: 'image/jpeg', quality: 0.93 })).arrayBuffer());
      let text = '';
      for (let k = 0; k < bytes.length; k += 8192) text += String.fromCharCode(...bytes.subarray(k, k + 8192));
      shots.push(btoa(text));
    }
    n++;
  }
  if (!seen) return { error: JSON.stringify({ status: w.status, guard: g.state, alive: w.guards.filter((o) => o.state !== 'dead').length, kill: sc.view.lastKill, gap: Math.round(g.body.x - p.x), dy: Math.round(g.body.y - p.y), hold, paused: sc.paused, away: controls.away, n, pose: w.player.pose, ends: sc.endsStage, overlay: sc.overlay.visible, spot, lives: w.boss?.lives }) };
  return { seen, cut: sc.view.lastKill?.cut, side: sc.view.lastKill?.side, status: w.status, spared: sc.spared, open: !sc.blow, lights: window.__app.lighting.enabled, shots, track, first: track[0], start: shown, turned: sc.view.lit.rotation };
}

async function film(name) {
  const parts = name.split('-');
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const problems = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text().slice(0, 200)));
  page.on('pageerror', (e) => problems.push(e.message));
  await page.addInitScript(clock);
  await page.goto(`${server.resolvedUrls.local[0]}#sala${ROOM[parts[0]]}`);
  await page.waitForFunction(() => window.__game && window.__app?.scenes.current?.world?.stats.tick > 5, null, { timeout: 20000 });
  const r = await page.evaluate(`(${scene})(${JSON.stringify(parts)}, ${video ? 1 : 9})`);
  await page.close();
  if (r.error) return { name, ok: false, error: r.error };
  const dir = `${OUT}/tmp-${name}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir);
  r.shots.forEach((data, i) => writeFileSync(`${dir}/${String(i).padStart(4, '0')}.jpg`, Buffer.from(data, 'base64')));
  if (video) execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '60', '-i', `${dir}/%04d.jpg`, '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', `${OUT}/${name}.mp4`]);
  else execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${dir}/%04d.jpg`, '-vf', 'scale=380:-1,tile=6x4', '-frames:v', '1', `${OUT}/${name}.jpg`]);
  rmSync(dir, { recursive: true });
  const zooms = r.track.map((s) => s.zoom);
  const turns = zooms.slice(2).filter((z, i) => (zooms[i + 1] - zooms[i]) * (z - zooms[i + 1]) < -1e-9).length;
  // The victim must stay on the screen, and only the cut between paper and room may jump.
  // The point followed is the floor under a body in the air, so it may go a little under the screen.
  const off = r.track.filter((s) => (s.white || parts[1] !== 'far') && (s.x < 40 || s.x > 1240 || s.y < 40 || s.y > 770)).length;
  const jump = Math.max(0, ...r.track.slice(1).map((s, i) => Math.hypot(s.x - r.track[i].x, s.y - r.track[i].y)));
  const want = parts[1] === 'far' ? null : parts[1];
  const ok = r.seen && r.cut === want && r.side === (parts[2] === 'right' ? 1 : -1) && off === 0 && jump < 45 && r.open && r.lights && r.turned === 0 && problems.length === 0;
  return { name, ok, seen: r.seen, cut: r.cut, side: r.side, frames: r.track.length, zoom: Math.round(Math.max(0, ...zooms) * 100) / 100, turns, off, jump: Math.round(jump), start: r.start, spared: r.spared, status: r.status, problems, ...(ok ? {} : { first: r.first, open: r.open, lights: r.lights, turned: r.turned }) };
}

const queue = [...cases];
const results = [];
await Promise.all(Array.from({ length: WORKERS }, async () => { while (queue.length) { const name = queue.shift(); results.push(await film(name).catch((e) => ({ name, ok: false, error: e.message.slice(0, 300) }))); } }));
for (const r of results) console.log(JSON.stringify(r));
await browser.close();
await server.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
