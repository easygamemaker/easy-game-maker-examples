// Acha o quadro mais pesado da passagem pelo box e lista as malhas dele. Uso: node tools/peso-box.mjs [busca]
import { chromium } from 'playwright';
import { createServer } from 'vite';
const [busca = 'direto&robo&semente=7&cena=sol'] = process.argv.slice(2), s = await createServer({ server: { port: 0 }, logLevel: 'error' }); await s.listen();
const n = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await n.newPage({ viewport: { width: 1280, height: 720 } });
try {
  await p.goto(`http://localhost:${s.httpServer.address().port}/?${busca}`); await p.waitForFunction(() => window.pronto, null, { timeout: 40000 }); await p.waitForTimeout(1500);
  console.log(await p.evaluate(async () => {
    const j = window.jogo, c = j.corrida, b = c.pista.box; for (let k = 0; k < 90000; k++) { j.passar(1); const d = c.pista.diferenca(c.eu.s, 0); if (c.eu.pedido && !c.eu.servido && d > b.vaga(c.eu.equipe) - 110 && d < b.vaga(c.eu.equipe)) break; }
    let pico = null; const serie = [], ini = performance.now();
    const pesar = () => { const r = []; j.game.scene.traverseVisible((o) => { if (!o.isMesh) return; const g = o.geometry, t = Math.min(g.drawRange.count, g.index ? g.index.count : g.attributes.position.count) / 3, q = o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1; r.push([Math.round(t * q), o.castShadow ? 'sombra' : '-', q, o.name || o.material.customProgramCacheKey?.().slice(0, 18)]); }); return r.sort((x, y) => y[0] - x[0]).slice(0, 14); };
    await new Promise((ok) => { const f = () => { const t = j.desenhista.info.render.triangles, h = performance.now() - ini; if (h > 200) { serie.push([Math.round(h / 100) / 10, t, c.eu.estado]); if (!pico || t > pico.t * 1.01) pico = { t, h, estado: c.eu.estado, malhas: pesar() }; } h < 13000 ? requestAnimationFrame(f) : ok(); }; requestAnimationFrame(f); });
    return serie.filter((_, i) => i % 40 === 0).map((x) => x.join(' ')).join(' | ') + '\n' + pico.t + ' ' + Math.round(pico.h) + ' ' + pico.estado + '\n' + pico.malhas.map((x) => x.join(' ')).join('\n');
  }));
} catch (e) { console.log(String(e)); } finally { await n.close(); await s.close(); }
