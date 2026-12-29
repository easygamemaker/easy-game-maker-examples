// Joga em tempo real numa quadra e confere se a placa de vídeo aguenta. node tools/resistir.mjs <quadra> <dupla> [segundos] [largura x altura]; INTEGRADA=1 usa a placa fraca.
import { chromium } from 'playwright';
const [quadra, dupla, dura = '40', tam = '1920x1080'] = process.argv.slice(2), [width, height] = tam.split('x').map(Number);
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 85_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: !process.env.JANELA, args: ['--use-angle=metal', '--enable-gpu', process.env.INTEGRADA ? '--force_low_power_gpu' : '--force_high_performance_gpu', '--mute-audio'] });
try {
  const p = await nav.newPage({ viewport: { width, height } }); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 200)));
  await p.goto(`http://127.0.0.1:${process.env.PORTA ?? 5262}/index.html?robo&quadra=${quadra}&dupla=${dupla}&semente=7${process.env.EXTRA ?? ''}`); await p.waitForFunction(() => window.pronto, null, { timeout: 30_000 });
  await p.evaluate(() => { window.perdeu = 0; window.jogo.game.renderer.domElement.addEventListener('webglcontextlost', () => { window.perdeu++; }); window.jogo.comecar(); window.qd = []; let a = performance.now(); const f = (t) => { window.qd.push(t - a); a = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await p.waitForTimeout(+dura * 1000);
  console.log(quadra, tam, JSON.stringify(await p.evaluate(() => { const d = window.qd.slice(10).sort((a, b) => a - b); return { perdeu: window.perdeu, quadros: d.length, mediana: +d[d.length >> 1].toFixed(1), p99: +d[Math.floor(d.length * 0.99)].toFixed(1), pior: +d.at(-1).toFixed(0), escala: window.jogo.game.renderer.getPixelRatio(), placa: window.__EGM_GAME__.probe().partida.placa.slice(0, 40) }; })));
} finally { await nav.close(); }
