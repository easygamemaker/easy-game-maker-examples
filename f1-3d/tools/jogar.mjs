// Joga pela tela como uma pessoa: clica em Correr, acelera no teclado, pede box, pausa e volta. Mede os quadros dentro de um iframe, como no Play.
import { chromium } from 'playwright';
import { createServer } from 'vite';
const [pasta, circuito = 'serra'] = process.argv.slice(2), s = await createServer({ server: { port: 0 }, logLevel: 'error' }); await s.listen();
const base = `http://localhost:${s.httpServer.address().port}`, n = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', ...(process.env.INTEL ? ['--force_low_power_gpu'] : [])] }), p = await n.newPage({ viewport: { width: 1280, height: 720 } }), erros = [];
p.on('pageerror', (e) => erros.push(String(e.stack))); const diz = (...x) => console.log(...x);
try {
  await p.goto(base + '/tools/quadro.html?' + circuito); const f = await (await p.waitForSelector('iframe')).contentFrame(); await f.waitForFunction(() => window.pronto, null, { timeout: 40000 });
  await p.waitForTimeout(600); await p.screenshot({ path: `${pasta}/m0.png` });
  await f.click('#entrar'); await f.click('#modo-rapida'); await f.click('#seguir'); await f.click('#correr'); await p.keyboard.down('KeyW'); await f.waitForFunction(() => window.jogo.corrida.eu.carro.vx > 40, null, { timeout: 25000 }); diz('acelerou pelo teclado');
  await p.screenshot({ path: `${pasta}/m1.png` }); const antes = await f.evaluate(() => window.jogo.corrida.eu.carro.rumo);
  await p.keyboard.down('KeyA'); await p.waitForTimeout(250); await p.keyboard.up('KeyA'); diz('virou à esquerda:', (await f.evaluate(() => window.jogo.corrida.eu.carro.rumo)) > antes);
  await p.keyboard.press('KeyB'); await p.waitForTimeout(150); diz('painel do box aberto:', await f.isVisible('#box')); await p.keyboard.press('Digit1'); await p.keyboard.press('KeyX'); diz('pedido:', JSON.stringify(await f.evaluate(() => window.jogo.corrida.eu.pedido))); await p.screenshot({ path: `${pasta}/m2.png` });
  await p.keyboard.up('KeyW'); await p.keyboard.press('Escape'); const t = await f.evaluate(() => window.jogo.corrida.tempo); await p.waitForTimeout(300); diz('pausou:', (await f.evaluate(() => window.jogo.corrida.tempo)) === t); await f.click('#continuar'); await p.waitForTimeout(200); diz('voltou:', (await f.evaluate(() => window.jogo.corrida.tempo)) > t);
  await f.goto(`${base}/?direto&robo&semente=7&circuito=${circuito}`); await f.waitForFunction(() => window.pronto); await p.waitForTimeout(9000);
  diz(JSON.stringify(await f.evaluate(() => new Promise((ok) => { const q = []; let a = performance.now(); const v = (t) => { q.push(t - a); a = t; if (q.length < 480) requestAnimationFrame(v); else { q.shift(); const o = [...q].sort((x, y) => x - y), i = window.jogo.desenhista.info.render; ok({ media_fps: Math.round(1000 / (q.reduce((x, y) => x + y) / q.length)), p99_ms: +o[Math.floor(q.length * 0.99)].toFixed(1), pior_ms: +o.at(-1).toFixed(1), desenhos: i.calls, tri: i.triangles, placa: window.__EGM_GAME__ ? undefined : 0, tam: [window.jogo.desenhista.domElement.width, window.jogo.desenhista.domElement.height] }); } }; requestAnimationFrame(v); }))));
  diz(await f.evaluate(() => { const g = window.jogo.desenhista.getContext(), d = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(d.UNMASKED_RENDERER_WEBGL); }));
} catch (e) { diz(String(e)); } finally { diz(erros.slice(0, 5).join('\n') || 'sem erros'); await n.close(); await s.close(); }
