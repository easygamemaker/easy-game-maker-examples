// PLACAR=9,4 pula direto para o fim com esse placar.
// Uma tira de quadros seguidos do jogo. node tools/tira.mjs <saida.jpg> <segundo inicial> [lateral|atras] [semente] [n] [intervalo s]
import { chromium } from 'playwright';
import sharp from 'sharp';
const [saida, ini, modo = 'lateral', semente = '3', n = '12', cada = '0.15'] = process.argv.slice(2);
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 60_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_high_performance_gpu'] });
try {
  const p = await nav.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', (e) => console.log('ERRO', String(e)));
  await p.addInitScript((m) => localStorage.setItem('street-camera', m), modo);
  await p.goto(`http://127.0.0.1:5262/index.html?robo&semente=${semente}${process.env.EXTRA ?? ""}`);
  await p.waitForFunction(() => window.pronto, null, { timeout: 40_000 });
  const r = await p.evaluate(async ({ ini, n, cada, placar }) => {
    const { game } = window.jogo; window.jogo.comecar(); game.engine.stop(); if (placar) { const P = window.jogo.partida; P.fase = 'jogo'; [P.placar[0], P.placar[1]] = placar; P.relogio = 0.02; }
    const c = document.createElement('canvas'); c.width = 640; c.height = 360; const g = c.getContext('2d'), f = [], ev = [];
    for (let q = 0; f.length < n; q++) { game.engine.step(1 / 60); const t = q / 60; for (const e of window.jogo.partida.eventos) if (e.tipo !== 'bate') ev.push(t.toFixed(1) + e.tipo); if (t >= ini + f.length * cada) { g.drawImage(game.renderer.domElement, 0, 0, 640, 360); g.fillStyle = '#fff'; g.font = '16px sans-serif'; g.fillText(t.toFixed(2) + ' ' + window.jogo.partida.atletas.map((a) => a.gesto?.nome ?? '-').join(' '), 8, 350); f.push(c.toDataURL('image/jpeg', 0.85)); } if (q % 120 === 0) await new Promise((r) => setTimeout(r)); }
    return { f, ev };
  }, { ini: +ini, n: +n, cada: +cada, placar: process.env.PLACAR?.split(',').map(Number) });
  console.log(r.ev.join(' '));
  const col = 3;
  await sharp({ create: { width: 640 * col, height: 360 * Math.ceil(r.f.length / col), channels: 3, background: '#000' } }).composite(r.f.map((f, i) => ({ input: Buffer.from(f.split(',')[1], 'base64'), left: (i % col) * 640, top: Math.floor(i / col) * 360 }))).jpeg({ quality: 85 }).toFile(saida);
} finally { await nav.close(); }
