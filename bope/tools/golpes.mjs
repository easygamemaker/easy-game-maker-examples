// Quadros dos dois cortes, do pulo e da troca, lado a lado: node tools/golpes.mjs saida.jpg [z] [turno]
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';
const [saida = 'tools/.cache/fotos/golpes.jpg', roteiro = 'golpes', turno = '1'] = process.argv.slice(2);
setTimeout(() => { console.error('tempo esgotado'); process.exit(1); }, 70_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_high_performance_gpu'] });
try {
  const p = await nav.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', (e) => console.log(String(e.stack ?? e)));
  p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 400)));
  await p.goto('http://127.0.0.1:5260/');
  await p.waitForFunction(() => window.__ENSAIO__, null, { timeout: 30_000 });
  const fotos = await p.evaluate(async ([roteiro, turno]) => {
    const e = window.__ENSAIO__, t = e.game.input, saem = [];
    await e.pronto;
    e.mudarTurno(turno - 1);
    e.parar(-15, 11);
    e.missaoEm(99);
    e.controle.setLook(0.12, 0.02);
    const passo = (n = 1) => { for (let i = 0; i < n; i++) e.game.engine.step(1 / 60); };
    const foto = () => saem.push(e.game.engine.canvas.toDataURL('image/jpeg', 0.9));
    const tocar = (k) => { t.press(k); passo(); t.release(k); };
    passo(20);
    if (roteiro === 'troca') { t.press('KeyQ'); for (let i = 0; i < 16; i++) { passo(2); if (i === 0) t.release('KeyQ'); foto(); } return saem; }
    tocar('KeyQ'); passo(45);
    if (roteiro === 'golpes') { for (let g = 0; g < 2; g++) { foto(); t.press('Mouse0'); for (let i = 0; i < 9; i++) { passo(i < 7 ? 2 : 5); if (i === 0) t.release('Mouse0'); foto(); } passo(20); } }
    if (roteiro === 'abate') { e.por(0.1, -16.6); passo(6); t.press('Mouse0'); for (let i = 0; i < 16; i++) { passo(3); if (i === 0) t.release('Mouse0'); foto(); } }
    if (roteiro === 'correr') { t.press('KeyW'); t.press('ShiftLeft'); passo(20); for (let i = 0; i < 16; i++) { passo(3); foto(); } }
    return saem;
  }, [roteiro, Number(turno)]);
  const [L, A, C] = [480, 270, 4];
  const pecas = await Promise.all(fotos.map((f) => sharp(Buffer.from(f.split(',')[1], 'base64')).resize(L, A).toBuffer()));
  await sharp({ create: { width: L * C, height: A * Math.ceil(pecas.length / C), channels: 3, background: '#222' } }).composite(pecas.map((input, i) => ({ input, left: (i % C) * L, top: Math.floor(i / C) * A }))).jpeg({ quality: 86 }).toFile(saida);
} finally { await nav.close(); }
