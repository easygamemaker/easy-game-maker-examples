// Mede os quadros reais da chegada à saída do box. Uso: [INTEL=1] node tools/fluidez-box.mjs [busca] [código antes de medir]
import { chromium } from 'playwright';
import { createServer } from 'vite';
const [busca = 'direto&robo&semente=7', antes = ''] = process.argv.slice(2), s = await createServer({ server: { port: 0 }, logLevel: 'error' }); await s.listen();
const n = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', ...(process.env.INTEL ? ['--force_low_power_gpu'] : ['--force_high_performance_gpu'])] }), p = await n.newPage({ viewport: { width: 1280, height: 720 } });
// Tempo de processador de cada quadro, separado do tempo da placa.
await p.addInitScript(() => { const r = window.requestAnimationFrame.bind(window); window.cpu = 0; window.requestAnimationFrame = (f) => r((t) => { const a = performance.now(); f(t); window.cpu += performance.now() - a; }); });
try {
  await p.goto(`http://localhost:${s.httpServer.address().port}/?${busca}`); await p.waitForFunction(() => window.pronto, null, { timeout: 60000 }); await p.waitForTimeout(10000); // Deixa a largada acontecer: é nela que a placa prepara a fumaça e as faíscas.
  if (antes) await p.evaluate(antes);
  console.log(await p.evaluate(async () => {
    const j = window.jogo, c = j.corrida, b = c.pista.box; for (let k = 0; k < 90000; k++) { j.passar(1); const d = c.pista.diferenca(c.eu.s, 0); if (c.eu.pedido && !c.eu.servido && d > b.vaga(c.eu.equipe) - 110 && d < b.vaga(c.eu.equipe)) break; }
    const t = [], tri = [], cpu = []; window.cpu = 0; let a = performance.now(); const ini = a, etapa = []; await new Promise((ok) => { const f = () => { const h = performance.now(); t.push(h - a); cpu.push(window.cpu); window.cpu = 0; etapa.push(c.eu.estado); tri.push(j.desenhista.info.render.triangles); a = h; h - ini < 13000 ? requestAnimationFrame(f) : ok(); }; requestAnimationFrame(f); });
    const fatia = (e) => { const x = t.filter((_, i) => i > 3 && etapa[i] === e).sort((p, q) => q - p); return x.length ? `${(1000 / (x.reduce((p, q) => p + q, 0) / x.length)).toFixed(1)} qps, pior ${x[0].toFixed(1)} ms, acima de 25 ms: ${x.filter((v) => v > 25).length} de ${x.length}` : '-'; };
    const lentos = t.map((v, i) => [v, i]).filter(([v, i]) => v > 30 && i > 3).map(([v, i]) => `${i}:${v.toFixed(0)}/cpu ${Math.max(cpu[i], cpu[i + 1] ?? 0).toFixed(0)}(${etapa[i]}${c.eu.parada ? '' : ''})`).join(' '); const media = (e) => { const x = cpu.filter((_, i) => etapa[i] === e); return (x.reduce((p, q) => p + q, 0) / x.length).toFixed(1); }; const g = `| processador por quadro: ${media('box')} ms parado, ${media('pista')} andando | lentos ${lentos}`; return `parado: ${fatia('box')}\nandando: ${fatia('pista')}\nmáximo de triângulos ${Math.max(...tri)} ${g}`; }));
  console.log(await p.evaluate(() => { const g = window.jogo.desenhista.getContext(), d = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(d.UNMASKED_RENDERER_WEBGL); }));
} catch (e) { console.log(String(e)); } finally { await n.close(); await s.close(); }
