/** Fotos do jogo na placa integrada. node tools/provas/ver.mjs "<consulta>" <prefixo> <segundo,segundo...> [LxA] */
import { chromium } from 'playwright';
const [, , consulta = 'robo', nome = 'ver', quando = '3', tam = '1280x720'] = process.argv, [width, height] = tam.split('x').map(Number);
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 80_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio'] });
try {
  const p = await nav.newPage({ viewport: { width, height } }); p.on('pageerror', (e) => console.log('ERRO', String(e.stack).slice(0, 500))); p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && console.log(m.text().slice(0, 600)));
  const t0 = Date.now(); await p.goto(`http://127.0.0.1:5270/?${consulta}`); await p.waitForFunction(() => window.pronto, null, { timeout: 40_000 }); console.log('carregou em', (Date.now() - t0) / 1000);
  for (const t of quando.split(',')) { const s = await p.evaluate(async (t) => { const { game } = window.jogo; game.engine.stop(); while (window.jogo.m.tempo < t) game.engine.step(1 / 60); return window.__EGM_GAME__.probe().partida; }, +t); await p.screenshot({ path: `tools/.cache/${nome}-${t}.jpg`, type: 'jpeg', quality: 88 }); console.log(t, JSON.stringify(s)); }
} finally { await nav.close(); }
