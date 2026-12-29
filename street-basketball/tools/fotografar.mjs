// node tools/fotografar.mjs <pasta/prefixo> "<query>" <segundos,...> [lateral|atras] [largura x altura]
import { chromium } from 'playwright';
const [prefixo, q = 'robo', tempos = '2,5,8', modo = 'lateral', tam = '1280x720'] = process.argv.slice(2);
const [width, height] = tam.split('x').map(Number);
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 75_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: !process.env.JANELA, args: ['--use-angle=metal', '--enable-gpu', process.env.INTEGRADA ? '--force_low_power_gpu' : '--force_high_performance_gpu', '--autoplay-policy=no-user-gesture-required'] });
try {
  const p = await nav.newPage({ viewport: { width, height }, hasTouch: height > width });
  p.on('pageerror', (e) => console.log('ERRO', String(e))); p.on('response', (r) => r.status() >= 400 && console.log(r.status(), r.url())); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 400), m.location().url));
  await p.addInitScript((m) => localStorage.setItem('street-camera', m), modo);
  await p.goto(`http://127.0.0.1:5262/index.html?direto&${q}`);
  await p.waitForFunction(() => window.pronto || !document.querySelector('#falha').hidden, null, { timeout: 40_000 });
  if (process.env.ABERTURA) { await p.waitForTimeout(1500); await p.screenshot({ path: `${prefixo}-abertura.jpg`, type: 'jpeg', quality: 85 }); }
  await p.evaluate(() => window.jogo.comecar());
  await p.evaluate(() => { window.qd = []; let a = performance.now(); const f = (t) => { window.qd.push(t - a); a = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  let antes = 0;
  for (const s of tempos.split(',').map(Number)) { await p.waitForTimeout(Math.max(0, (s - antes) * 1000)); antes = s; await p.screenshot({ path: `${prefixo}-${s}.jpg`, type: 'jpeg', quality: 85 }); }
  console.log(JSON.stringify(await p.evaluate(() => { const d = window.qd.slice(5).sort((a, b) => a - b); return { ...window.__EGM_GAME__.probe().partida, mediana: d[d.length >> 1], p95: d[Math.floor(d.length * 0.95)], quadros: d.length, chamadas: window.jogo.game.renderer.info.render.calls, triangulos: window.jogo.game.renderer.info.render.triangles }; })));
} finally { await nav.close(); }
