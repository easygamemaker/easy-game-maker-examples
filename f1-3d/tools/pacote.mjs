// Confere o pacote da loja (dist/web, feito por npx egm publish --dry-run) dentro de um iframe: carrega, corre, mede os pedidos e testa a falta de um arquivo. Uso: node tools/pacote.mjs <pasta>
import { chromium } from 'playwright';
import { preview } from 'vite';
const s = await preview({ build: { outDir: 'dist/web' }, preview: { port: 0 }, logLevel: 'error' }), base = `http://localhost:${s.httpServer.address().port}`, n = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const p = await n.newPage({ viewport: { width: 1280, height: 720 } }), erros = []; let bytes = 0; p.on('pageerror', (e) => erros.push(String(e))); p.on('response', async (r) => { if (r.status() >= 400) erros.push(`${r.status()} ${r.url()}`); try { bytes += (await r.body()).length; } catch { /* sem corpo */ } });
  await p.goto(base); await p.setContent(`<style>html,body,iframe{margin:0;border:0;width:100%;height:100%}</style><iframe allow="autoplay" src="${base}/"></iframe>`); const f = await (await p.waitForSelector('iframe')).contentFrame(); const t = Date.now(); await f.waitForFunction(() => window.pronto, null, { timeout: 30000 }); console.log('pronto em', Date.now() - t, 'ms');
  await f.click('#entrar'); await f.click('#modo-rapida'); await f.click('#seguir'); await f.click('#correr'); await p.keyboard.down('KeyW'); await f.waitForFunction(() => window.jogo.corrida.eu.carro.vx > 30, null, { timeout: 25000 }); await p.screenshot({ path: `${process.argv[2]}/pacote.png` });
  console.log('correu; sons', await f.evaluate(() => `${window.jogo.som.fundo.size} contínuos, ${window.jogo.som.soltos.size} soltos`), '| baixou', (bytes / 1e6).toFixed(1), 'MB |', erros.join('\n') || 'sem erros');
  // O egm build injeta um ajuste de tamanho que estica o primeiro canvas da página: o mapa precisa seguir pequeno, no canto.
  const mapa = await f.evaluate(() => { const r = document.getElementById('mapa').getBoundingClientRect(); return { largura: r.width, fundo: innerHeight - r.bottom, corpo: document.body.style.display, desenho: jogo.desenhista.domElement.getBoundingClientRect().width / innerWidth }; });
  console.log(mapa.largura < 200 && mapa.fundo < 40 && !mapa.corpo && mapa.desenho > 0.99 ? 'mapa no lugar' : 'FALHOU: mapa fora do lugar', JSON.stringify(mapa));
  const q = await n.newPage(); await q.route('**/tex/grama.webp', (r) => r.abort()); await q.goto(base); await q.waitForSelector('#falha:not([hidden])', { timeout: 15000 }); console.log('sem um arquivo, avisa:', await q.textContent('#falha'));
} catch (e) { console.log('FALHOU', String(e)); } finally { await n.close(); s.httpServer.closeAllConnections?.(); await s.close(); }
