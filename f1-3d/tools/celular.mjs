// Joga com os dedos num telefone de mentira: vira arrastando, freia, usa o impulso e volta à pista. Uso: node tools/celular.mjs <pasta> [em-pe]
import { chromium } from 'playwright';
import { createServer } from 'vite';
const [pasta, pe] = process.argv.slice(2), tam = pe ? { width: 390, height: 844 } : { width: 844, height: 390 }, erros = [];
const s = await createServer({ server: { port: 0 }, logLevel: 'error' }); await s.listen();
const n = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), c = await n.newContext({ viewport: tam, deviceScaleFactor: 3, hasTouch: true, isMobile: true }), p = await c.newPage(), d = await c.newCDPSession(p);
p.on('pageerror', (e) => erros.push(String(e.stack)));
const dedo = (type, pts) => d.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([id, x, y]) => ({ id, x, y })) }), ver = () => p.evaluate(() => ({ v: jogo.corrida.eu.carro.vx, volante: jogo.corrida.eu.carro.volante, freio: jogo.corrida.eu.mente?.frear, bat: jogo.corrida.eu.carro.bateria, tela: jogo.desenhista.domElement.width }));
const foto = (q) => p.screenshot({ path: `${pasta}/cel-${q}.png` }), meio = async (id) => { const b = await p.locator(id).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
try {
  await p.goto(`http://localhost:${s.httpServer.address().port}/?semente=5&cena=sol&sozinho`); await p.waitForFunction(() => window.pronto, null, { timeout: 40000 });
  for (const b of ['#entrar', '#modo-rapida', '#seguir', '#correr']) { await p.waitForTimeout(400); await p.tap(b); } await p.waitForTimeout(1500); await foto('largada');
  await p.waitForFunction(() => jogo.corrida.eu.carro.vx > 40, null, { timeout: 20000 }); console.log('acelera sozinho', JSON.stringify(await ver())); await foto('correndo');
  const x = tam.width * 0.2, y = tam.height * 0.6; await dedo('touchStart', [[1, x, y]]); await dedo('touchMove', [[1, x - 40, y]]); await p.waitForTimeout(350); console.log('arrasta para a esquerda', JSON.stringify(await ver()));
  const [fx, fy] = await meio('#toques .grande'); await dedo('touchStart', [[1, x - 40, y], [2, fx, fy]]); const a = await ver(); await p.waitForTimeout(700); const b = await ver(); console.log('freia com o outro dedo:', a.v.toFixed(0), '->', b.v.toFixed(0)); await dedo('touchEnd', []);
  await p.evaluate(() => { const c = jogo.corrida, q = c.eu; c.por(q, q.s, -c.pista.box.lado * 10, 0); q.carro.vx = 0; }); await p.evaluate(() => { jogo.congela = setInterval(() => { jogo.corrida.eu.carro.vx = 0; }, 5); }); await p.waitForTimeout(3500); console.log('preso:', await p.evaluate(() => { const c = jogo.corrida, q = c.eu; return JSON.stringify({ fase: c.fase, estado: q.estado, v: q.carro.vx, guiado: c.guiado(q), via: c.naVia(q), total: q.total, lado: q.lado, escondido: document.getElementById('pista').hidden }); })); await p.waitForSelector('#pista:not([hidden])', { timeout: 2000 }); await foto('preso'); await p.evaluate(() => clearInterval(jogo.congela)); await p.tap('#pista'); console.log('voltou à pista, lado', await p.evaluate(() => jogo.corrida.eu.lado.toFixed(1)));
  await p.waitForTimeout(4500); await p.tap('#pedir'); await p.waitForTimeout(900); await foto('box'); await p.tap('#pausar'); await p.waitForTimeout(300); await foto('pausa');
} catch (e) { console.log(String(e)); await foto('erro'); } finally { console.log(erros.slice(0, 5).join('\n') || 'sem erros'); await n.close(); await s.close(); }
