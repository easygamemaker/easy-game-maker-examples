// Diz que funções ocupam o processador nos quadros lentos. Uso: [INTEL=1] node tools/perfil.mjs [box|largada] [busca] [segundos]
import { chromium } from 'playwright';
import { createServer } from 'vite';
const [onde = 'box', busca = 'direto&robo&semente=7&cena=sol', seg = '13'] = process.argv.slice(2), s = await createServer({ server: { port: 0 }, logLevel: 'error' }); await s.listen();
const n = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', ...(process.env.INTEL ? ['--force_low_power_gpu'] : [])] }), p = await n.newPage({ viewport: { width: 1280, height: 720 } });
await p.addInitScript(() => { window.lentos = []; const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => r((t) => { const a = performance.now(); f(t); const d = performance.now() - a; if (d > 18) window.lentos.push([a, d]); }); });
try {
  const c = await p.context().newCDPSession(p); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 500 });
  await p.goto(`http://localhost:${s.httpServer.address().port}/?${busca}`); await p.waitForFunction(() => window.pronto, null, { timeout: 60000 });
  if (onde === 'box') { await p.waitForTimeout(8000); await p.evaluate(() => { const j = window.jogo, c = j.corrida, b = c.pista.box; for (let k = 0; k < 90000; k++) { j.passar(1); const d = c.pista.diferenca(c.eu.s, 0); if (c.eu.pedido && !c.eu.servido && d > b.vaga(c.eu.equipe) - 110 && d < b.vaga(c.eu.equipe)) break; } window.lentos.length = 0; }); await p.waitForTimeout(100); }
  await c.send('Profiler.start'); const t0 = await p.evaluate(() => { console.timeStamp('x'); return performance.now(); }); await p.waitForTimeout(Number(seg) * 1000); const { profile } = await c.send('Profiler.stop'), lentos = await p.evaluate(() => window.lentos);
  // O relógio do perfil e o da página começam em pontos diferentes: alinha pelo início da gravação.
  const nos = new Map(profile.nodes.map((x) => [x.id, x])), pai = new Map(); for (const x of profile.nodes) for (const f of x.children ?? []) pai.set(f, x.id);
  const nome = (x) => `${x.callFrame.functionName || '?'}@${x.callFrame.url.split('/').pop().split('?')[0]}:${x.callFrame.lineNumber + 1}`; let t = profile.startTime; const am = profile.samples.map((id, i) => { t += profile.timeDeltas[i]; return [(t - profile.startTime) / 1000 + t0, id]; });
  console.log('quadros com mais de 18 ms de processador:', lentos.length);
  for (const [a, d] of lentos.filter(([a]) => a > t0).sort((x, y) => y[1] - x[1]).slice(0, 5)) {
    const soma = new Map(), propria = new Map(); for (const [h, id] of am) if (h >= a - 2 && h <= a + d + 2) { const visto = new Set(); propria.set(nome(nos.get(id)), (propria.get(nome(nos.get(id))) ?? 0) + 0.5); for (let k = id; k; k = pai.get(k)) { const q = nome(nos.get(k)); if (!visto.has(q)) { visto.add(q); soma.set(q, (soma.get(q) ?? 0) + 0.5); } } }
    const alto = (m, k) => [...m].sort((x, y) => y[1] - x[1]).slice(0, k).map(([q, v]) => `${q} ${v}`).join(' | '); console.log(`\n+${Math.round(a - t0)} ms, ${d.toFixed(0)} ms\n total: ${alto(soma, 14)}\n propria: ${alto(propria, 7)}`);
  }
} catch (e) { console.log(String(e)); } finally { await n.close(); await s.close(); }
