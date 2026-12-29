// Espera um tipo de jogada e fotografa em sequência. node tools/lance.mjs <saida.jpg> <tipo> <lateral|atras> [query] [n] [intervalo ms]
import { chromium } from 'playwright';
import sharp from 'sharp';
const [saida, tipo, modo = 'lateral', q = 'robo', n = '8', cada = '160'] = process.argv.slice(2);
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 70_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_high_performance_gpu'] });
try {
  const p = await nav.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', (e) => console.log('ERRO', String(e))); p.on('response', (r) => r.status() === 404 && console.log('404', r.url()));
  await p.addInitScript((m) => localStorage.setItem('street-camera', m), modo);
  await p.goto(`http://127.0.0.1:5262/index.html?direto&${q}`);
  await p.waitForFunction(() => window.pronto, null, { timeout: 40_000 });
  await p.evaluate(() => window.jogo.comecar());
  const fotos = await p.evaluate(async ({ tipo, n, cada }) => {
    const { game } = window.jogo, tela = game.renderer.domElement, quadro = () => new Promise((r) => requestAnimationFrame(r)), fim = performance.now() + 50_000;
    while (performance.now() < fim) { await quadro(); if (window.jogo.partida.atletas.some((a) => a.gesto?.tipo === tipo && a.gesto.t < 0.1)) break; }
    const c = document.createElement('canvas'); c.width = 640; c.height = 360; const g = c.getContext('2d'), r = [];
    let ant = -1e9;
    while (r.length < n && performance.now() < fim + 6000) { await quadro(); if (performance.now() - ant < cada) continue; ant = performance.now(); g.drawImage(tela, 0, 0, 640, 360); r.push(c.toDataURL('image/jpeg', 0.85)); }
    return r;
  }, { tipo, n: +n, cada: +cada });
  const col = 4;
  await sharp({ create: { width: 640 * col, height: 360 * Math.ceil(fotos.length / col), channels: 3, background: '#000' } }).composite(fotos.map((f, i) => ({ input: Buffer.from(f.split(',')[1], 'base64'), left: (i % col) * 640, top: Math.floor(i / col) * 360 }))).jpeg({ quality: 85 }).toFile(saida);
} finally { await nav.close(); }
