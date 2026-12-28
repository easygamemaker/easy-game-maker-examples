// Compara o ritmo do jogo sozinho e dentro de uma página como a do Play: node tools/comparar.mjs <local|moldura|portal|forte> [amd|intel|auto]   TURNO=1..3
import { once } from 'node:events';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
const [onde = 'portal', placa = 'auto'] = process.argv.slice(2);
const FORCA = { amd: ['--force_high_performance_gpu'], intel: ['--force_low_power_gpu'], auto: [] }[placa];
setTimeout(() => { console.error('tempo esgotado'); process.exit(1); }, 55_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: !process.env.JANELA, args: ['--use-angle=metal', '--enable-gpu', '--autoplay-policy=no-user-gesture-required', ...FORCA] });
try {
  const p = await nav.newPage({ viewport: { width: 1440, height: Number(process.env.ALTURA ?? 800) }, deviceScaleFactor: 2 });
  const inicio = Date.now();
  const jogo = process.env.URL_JOGO ?? 'http://localhost:5262/';
  if (onde === 'local') await p.goto(jogo);
  else {
    // Como a página do Play: um contexto gráfico pequeno, seguro o tempo todo, e o jogo num quadro de outro endereço.
    const pedido = { moldura: null, portal: '{}', forte: "{ powerPreference: 'high-performance' }" }[onde];
    // Servidor de verdade: numa página simulada, o Chrome segura o acesso ao computador local.
    const pagina = `<body style="margin:0"><script>${pedido ? `window.seguro = document.createElement('canvas').getContext('webgl2', ${pedido})` : ''}</script><iframe src="${jogo}" sandbox="allow-scripts allow-same-origin allow-pointer-lock" allow="autoplay; fullscreen" style="border:0;width:100vw;height:100vh;display:block"></iframe>`;
    const servidor = createServer((_, r) => r.writeHead(200, { 'content-type': 'text/html' }).end(pagina)).listen(0, '127.0.0.1');
    await once(servidor, 'listening');
    servidor.unref();
    await p.goto(`http://127.0.0.1:${servidor.address().port}/`);
  }
  let quadro;
  while (!quadro) {
    for (const f of p.frames()) if (await f.evaluate(() => !!window.__ENSAIO__).catch(() => false)) quadro = f;
    if (Date.now() - inicio > 25_000) { await p.screenshot({ path: 'tools/.cache/fotos/comparar.png' }); console.log('sem jogo', p.url(), p.frames().map((f) => f.url())); process.exit(1); }
    await p.waitForTimeout(100);
  }
  await quadro.evaluate(() => window.__ENSAIO__.pronto);
  const pronto = Date.now() - inicio;
  const r = await quadro.evaluate(async (turno) => {
    const e = window.__ENSAIO__;
    e.mudarTurno(turno); e.comecar(); e.missaoEm(99); e.corpo.position.set(0.9, 3.2, -14.6);
    for (const [x, z] of [[-2.2, -20], [2.4, -25], [0.4, -26.4]]) e.por(x, z);
    let mortes = 0; // Cada queda recomeça a cena, para medir só o jogo em andamento.
    const montar = () => { mortes++; e.comecar(); e.missaoEm(99); e.corpo.position.set(0.9, 3.2, -14.6); for (const [x, z] of [[-2.2, -20], [2.4, -25], [0.4, -26.4]]) e.por(x, z); };
    const t = [], densidade = [];
    await new Promise((ok) => { const a0 = performance.now(); let a = a0; const q = (b) => { if (!e.estado().jogando) montar(); t.push(b - a); a = b; densidade.push(e.game.renderer.getPixelRatio()); b - a0 < 12_000 ? requestAnimationFrame(q) : ok(); }; requestAnimationFrame(q); });
    const u = t.slice(-Math.min(240, t.length >> 1)).sort((a, b) => a - b), gl = e.game.renderer.getContext(), d = gl.getExtension('WEBGL_debug_renderer_info');
    return { placa: gl.getParameter(d.UNMASKED_RENDERER_WEBGL).slice(0, 70), tela: [innerWidth, innerHeight], pontos: [gl.drawingBufferWidth, gl.drawingBufferHeight], fps: Math.round((1000 * u.length) / u.reduce((x, y) => x + y)), p95: +u[Math.floor(u.length * 0.95)].toFixed(1), densidade: [densidade[0], densidade.at(-1)], jogando: e.estado().jogando, mortes };
  }, Number(process.env.TURNO ?? 1) - 1);
  await p.screenshot({ path: `tools/.cache/fotos/comparar-${onde}.png` });
  console.log(onde, placa, JSON.stringify({ pronto, ...r }));
} finally { await nav.close(); }
