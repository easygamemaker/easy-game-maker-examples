// Filma uma sequência ensaiada em passos fixos: node tools/filmar.mjs <saida.mp4> [fase]
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { chromium } from 'playwright';
const [saida = 'tools/.cache/fotos/cena.mp4', fase = '5'] = process.argv.slice(2);
const [L, A] = (process.env.TAMANHO ?? '960x540').split('x').map(Number);
const quadros = join(dirname(saida), 'quadros');
rmSync(quadros, { recursive: true, force: true });
mkdirSync(quadros, { recursive: true });
setTimeout(() => { console.error('tempo esgotado'); process.exit(1); }, 110_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_high_performance_gpu'] });
const erros = [];
try {
  const p = await nav.newPage({ viewport: { width: L, height: A } });
  p.on('pageerror', (e) => erros.push(String(e.stack ?? e)));
  p.on('console', (m) => m.type() === 'error' && erros.push(m.text().slice(0, 900)));
  await p.goto(process.env.URL_JOGO ?? 'http://127.0.0.1:5260/');
  await p.waitForFunction(() => window.__ENSAIO__, null, { timeout: 30_000 });
  await p.evaluate(() => window.__ENSAIO__.pronto);
  await p.evaluate((f) => {
    const e = window.__ENSAIO__;
    e.parar(-14.2, 11);
    e.missaoEm(99);
    e.mudarFase(Number(f));
    e.corpo.position.x = 0.5;
    e.por(0.2, -21.5); e.por(-1.9, -26.2); e.por(3.4, -26.2);
    // Roteiro: [quadro, rumo (x, z), altura do olhar] e teclas que abaixam e soltam.
    window.rumos = [[0, 0.4, -24.5, 0.01], [55, 0.2, -21.5, -0.05], [88, 0.2, -21.5, -0.05], [104, -1.3, -25.4, -0.122], [128, -1.3, -25.4, -0.122], [160, -0.6, -25, -0.02], [190, 3.4, -26.2, -0.01], [270, 3.4, -26.2, -0.01]];
    window.teclas = [[20, 'KeyW', 1], [52, 'KeyW', 0], [56, 'Mouse0', 1], [64, 'Mouse2', 1], [84, 'Mouse0', 0], [106, 'Mouse0', 1], [124, 'Mouse0', 0], [138, 'Mouse2', 0], [196, 'Mouse0', 1], [214, 'Mouse0', 0]];
    for (let i = 0; i < 30; i++) e.game.engine.step(1 / 60);
  }, fase);
  for (let i = 0; i < 120; i++) {
    const url = await p.evaluate((n) => {
      const e = window.__ENSAIO__;
      for (let q = n * 2; q < n * 2 + 2; q++) {
        for (const [em, t, sim] of window.teclas) if (em === q) sim ? e.game.input.press(t) : e.game.input.release(t);
        const k = window.rumos.findIndex((r) => r[0] > q);
        const [a, b] = [window.rumos[k - 1], window.rumos[k]];
        const t = (q - a[0]) / (b[0] - a[0]), s = t * t * (3 - 2 * t);
        const m = (j) => a[j] + (b[j] - a[j]) * s;
        const o = e.corpo.position;
        e.controle.setLook(Math.atan2(-(m(1) - o.x), -(m(2) - o.z)), m(3));
        e.game.engine.step(1 / 60);
      }
      return e.game.engine.canvas.toDataURL('image/jpeg', 0.9);
    }, i);
    writeFileSync(join(quadros, `${String(i).padStart(3, '0')}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
  }
  const s = await p.evaluate(() => { const e = window.__ENSAIO__.estado(); return [e.abatidos, e.pente, e.vida, e.botijoes.filter((b) => !b.inteiro).length]; });
  console.log('abatidos, pente, vida, estourados:', s.join(' '));
} finally { await nav.close(); }
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '30', '-i', join(quadros, '%03d.jpg'), '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', saida]);
console.log(erros.length ? [...new Set(erros)].slice(0, 4).join('\n') : 'sem erros');
