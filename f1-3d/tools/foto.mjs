// Abre o jogo num navegador, faz fotos em momentos pedidos e mostra erros. Uso: node tools/foto.mjs <pasta> '<busca>' <passos,passos,...> [largura x altura]
import { chromium } from 'playwright';
import { createServer } from 'vite';
// `box` corre até a parada; `js:codigo` roda código na página. Várias buscas separadas por | usam o mesmo navegador.
const [pasta, buscas, momentos = '0', tamanho = '1280x720'] = process.argv.slice(2), [width, height] = tamanho.split('x').map(Number);
const s = await createServer({ server: { port: 0 }, logLevel: 'error' }); await s.listen();
const n = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await n.newPage({ viewport: { width, height } }), erros = [];
p.on('pageerror', (e) => erros.push(String(e.stack))); p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) erros.push(m.text()); });
try {
  let i = 0; for (const busca of buscas.split('|')) {
  await p.goto(`http://localhost:${s.httpServer.address().port}/?${busca}`); await p.waitForFunction(() => window.pronto, null, { timeout: 40000 });
  for (const m of momentos.split(/,(?=\d+(?:,|$)|js:|box)/)) { if (m === 'box') await p.evaluate(() => { const c = window.jogo.corrida; for (let k = 0; k < 60000 && c.eu.estado !== 'box'; k++) window.jogo.passar(1); });
    else if (m.startsWith('js:')) await p.evaluate(m.slice(3));
    else if (Number(m)) await p.evaluate((k) => window.jogo.passar(k), Number(m)); await p.waitForTimeout(450); await p.screenshot({ path: `${pasta}/f${i++}.png` }); }
  console.log(await p.evaluate(() => { const j = window.jogo, i = j.desenhista.info.render; return JSON.stringify({ desenhos: i.calls, tri: i.triangles, v: j.corrida.eu.carro.vx, s: j.corrida.eu.s, tempo: j.corrida.tempo }); }));
  }
} catch (e) { console.log(String(e)); } finally { console.log([...new Set(erros)].slice(0, 8).join('\n') || 'sem erros'); await n.close(); await s.close(); }
