// Prancha com a parada de box quadro a quadro. Uso: node tools/parada.mjs <saida.jpg> [câmera] [de] [até] [fotos] [busca]
// Câmera: `jogo` ou `x,y,z,ax,ay,az[,lente]` nos eixos do carro parado na vaga (x para o lado da garagem). Tempos em segundos a partir da parada; negativos mostram a chegada.
import { chromium } from 'playwright';
import sharp from 'sharp';
import { createServer } from 'vite';
const [saida, cam = 'jogo', de = '-1.5', ate = '6', fotos = '12', busca = 'direto&robo&semente=7'] = process.argv.slice(2), W = 960, H = 540, n = Number(fotos);
const s = await createServer({ server: { port: 0 }, logLevel: 'error' }); await s.listen();
const nav = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await nav.newPage({ viewport: { width: W, height: H } }), erros = [];
p.on('pageerror', (e) => erros.push(String(e.stack))); p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) erros.push(m.text()); });
try {
  await p.goto(`http://localhost:${s.httpServer.address().port}/?${busca}`); await p.waitForFunction(() => { if (!window.pronto) return false; window.jogo.game.engine.stop(); return true; }, null, { timeout: 40000 });
  await p.evaluate((cam) => {
    const j = window.jogo, c = j.corrida, b = c.pista.box; for (let k = 0; k < 90000; k++) { j.passar(1); const d = c.pista.diferenca(c.eu.s, 0); if (c.eu.pedido && !c.eu.servido && d > b.vaga(c.eu.equipe) - 60 && d < b.vaga(c.eu.equipe)) break; }
    if (cam !== 'jogo') { const [x, y, z, ax, ay, az, f = 45] = cam.split(',').map(Number), w = c.pista.mundo(b.vaga(c.eu.equipe), b.afastado + b.lado * 4.2), k = j.game.camera, g = b.lado; k.fov = f; j.camera.servico = j.camera.passar = () => { k.position.set(w.x + x * g, w.y + y, w.z + z); k.lookAt(w.x + ax * g, w.y + ay, w.z + az); k.fov = f; k.updateProjectionMatrix(); }; document.getElementById('jogo').style.display = 'none'; }
  }, cam);
  const tiras = []; let t = null, k = 0, info = [];
  for (let q = 0; q < 1500 && k < n; q++) {
    t = await p.evaluate(() => { const j = window.jogo; j.game.engine.step(1 / 60); const e = j.corrida.eu; if (e.estado === 'box') window.t0 ??= j.corrida.tempo; return window.t0 === undefined ? null : j.corrida.tempo - window.t0; });
    const quer = Number(de) + (k * (Number(ate) - Number(de))) / Math.max(1, n - 1);
    // Antes de parar não se sabe quanto falta: usa a distância e a velocidade.
    const agora = t ?? await p.evaluate(() => { const c = window.jogo.corrida, b = c.pista.box; return -Math.max(0.02, (b.vaga(c.eu.equipe) - c.pista.diferenca(c.eu.s, 0)) / Math.max(3, c.eu.carro.vx * 0.6)); });
    if (agora >= quer) { tiras.push(await p.screenshot({ type: 'jpeg', quality: 88 })); info.push(await p.evaluate(() => { const q = window.jogo.corrida.eu.parada; return q ? `${q.fase} ${q.andamento.toFixed(2)}` : '-'; })); k++; }
  }
  const col = n > 6 ? 3 : 2, lin = Math.ceil(tiras.length / col), w = col === 3 ? 640 : 960, h = Math.round((w * 9) / 16); await sharp({ create: { width: col * w, height: lin * h, channels: 3, background: '#000' } }).composite(await Promise.all(tiras.map(async (b, i) => ({ input: await sharp(b).resize(w, h).toBuffer(), left: (i % col) * w, top: Math.floor(i / col) * h })))).jpeg({ quality: 88 }).toFile(saida);
  console.log(info.join(' | ')); console.log(await p.evaluate(() => { const i = window.jogo.desenhista.info.render; return JSON.stringify({ desenhos: i.calls, tri: i.triangles }); }));
} catch (e) { console.log(String(e)); } finally { console.log([...new Set(erros)].slice(0, 8).join('\n') || 'sem erros'); await nav.close(); await s.close(); }
