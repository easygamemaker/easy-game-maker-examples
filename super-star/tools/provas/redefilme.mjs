/** Filma chutes na rede, com alturas e forças diferentes. node tools/provas/redefilme.mjs <saida.mp4> */
import { spawn } from 'node:child_process'; import { chromium } from 'playwright';
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 100_000).unref(); const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio'] });
try {
  const p = await nav.newPage({ viewport: { width: 960, height: 540 } }); await p.goto('http://127.0.0.1:5270/?robo&semente=5'); await p.waitForFunction(() => window.pronto); await p.addStyleTag({ content: '#jogo{display:none!important}' });
  await p.evaluate(() => { const { game, camera, m } = window.jogo; game.engine.stop(); window.angulo = 0; camera.passar = () => { const c = game.camera, a = window.angulo; c.position.set(44.5 + a * 2.5, 4.2, 9.5 - a * 1.5); c.fov = 40; c.updateProjectionMatrix(); c.lookAt(53.4, 1, 0); }; });
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', process.argv[2]], { stdio: ['pipe', 'inherit', 'inherit'] }); let q = 0;
  for (const [z, y, v, vy] of [[-1.5, 0.8, 27, 3], [2.4, 1.7, 24, 1], [0, 0.3, 30, 4.5], [-2.8, 0.11, 21, 0]]) for (let i = 0; i < 55; i++) { await p.evaluate(({ i, z, y, v, vy, q }) => { const { m, game, bola } = window.jogo; window.angulo = q / 220; m.fase = 'gol'; m.faseT = 1; m.dono = m.naMao = null; m.autor = 9; for (const a of m.atletas) if (a.x > 38) a.x = 34; if (!i) { Object.assign(m.bola, { x: 45, y, z: z * 0.4, vx: v, vy, vz: z * 1.6, giro: 0 }); bola.cortar(); } game.engine.step(1 / 60); game.engine.step(1 / 60); }, { i, z, y, v, vy, q: q++ }); ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 88 })); }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r));
} finally { await nav.close(); }
