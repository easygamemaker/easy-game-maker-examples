/** Filma o primeiro gol de uma partida entre robôs, quadro a quadro. node tools/provas/video.mjs <semente> <saida.mp4> */
import { spawn } from 'node:child_process'; import { chromium } from 'playwright';
const [, , semente = '5', saida = 'tools/.cache/gol.mp4'] = process.argv; setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 110_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio'] });
try {
  const p = await nav.newPage({ viewport: { width: 960, height: 540 } }), abre = async () => { await p.goto(`http://127.0.0.1:5270/?robo&semente=${semente}`); await p.waitForFunction(() => window.pronto); await p.evaluate(() => { const { game } = window.jogo; game.engine.stop(); const r = game.engine.renderer, render = r.render.bind(r); window.ver = false; r.render = (...a) => window.ver && render(...a); }); };
  await abre(); const gol = await p.evaluate(() => { const j = window.jogo; for (let i = 0; i < 21000; i++) { j.game.engine.step(1 / 60); if (j.m.fase === 'gol') return j.m.tempo; if (j.m.fase === 'fim' || j.m.fase === 'intervalo') return null; } return null; }); console.log('gol aos', gol); if (!gol) process.exit(2);
  await abre(); await p.evaluate((t) => { while (window.jogo.m.tempo < t) window.jogo.game.engine.step(1 / 60); window.ver = true; }, gol - 7);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', saida], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < 330; i++) { await p.evaluate(() => { window.jogo.game.engine.step(1 / 60); window.jogo.game.engine.step(1 / 60); }); ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 88 })); } ff.stdin.end(); await new Promise((r) => ff.on('close', r));
} finally { await nav.close(); }
