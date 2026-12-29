// Vídeo do robô jogando, quadro a quadro. node tools/filmar.mjs <saida.mp4> [lateral|atras] [semente] [início s] [duração s]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const [saida, modo = 'lateral', semente = '3', ini = '2', dura = '14'] = process.argv.slice(2);
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 110_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_high_performance_gpu'] });
try {
  const p = await nav.newPage({ viewport: { width: 960, height: 540 } });
  await p.addInitScript((m) => localStorage.setItem('street-camera', m), modo);
  await p.goto(`http://127.0.0.1:5262/index.html?robo&semente=${semente}`); await p.waitForFunction(() => window.pronto, null, { timeout: 40_000 });
  await p.evaluate((ini) => { window.jogo.comecar(); window.jogo.game.engine.stop(); for (let q = 0; q < ini * 60; q++) window.jogo.game.engine.step(1 / 60); }, +ini);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21', '-movflags', '+faststart', saida], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < +dura * 30; i += 15) {
    const l = await p.evaluate(() => { const g = window.jogo.game, r = []; for (let i = 0; i < 15; i++) { g.engine.step(1 / 60); g.engine.step(1 / 60); r.push(g.renderer.domElement.toDataURL('image/jpeg', 0.9)); } return r; });
    for (const f of l) ff.stdin.write(Buffer.from(f.split(',')[1], 'base64'));
  }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r));
} finally { await nav.close(); }
