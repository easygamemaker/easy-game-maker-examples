// Acha os quadros lentos e diz o que o jogo fazia neles. Uso: [INTEL=1] [MENU=1] node tools/engasgos.mjs [circuito] [segundos] [resto da busca]
import { chromium } from 'playwright';
import { createServer } from 'vite';
const [circuito = 'serra', seg = '18', mais = ''] = process.argv.slice(2), s = await createServer({ server: { port: 0 }, logLevel: 'error' }); await s.listen();
const n = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', ...(process.env.INTEL ? ['--force_low_power_gpu'] : [])] }), p = await n.newPage({ viewport: { width: 1280, height: 720 } });
try {
  await p.goto(`http://localhost:${s.httpServer.address().port}/?${process.env.MENU ? 'tela=inicio' : 'direto'}&robo&semente=7&circuito=${circuito}&${mais}`); await p.waitForFunction(() => window.pronto); if (process.env.MENU) { await p.evaluate(() => jogo.som.abrir()); await p.waitForTimeout(3500); await p.click('#correr'); } // MENU=1 mede pelo caminho do jogador.
  console.log(JSON.stringify(await p.evaluate((ms) => new Promise((ok) => {
    const j = window.jogo, i = j.desenhista.info, r = []; let a = performance.now(), t0 = a, prog = i.programs.length, tex = i.memory.textures, geo = i.memory.geometries, w = 0, q = 0, largo = j.desenhista.domElement.width; const e = j.game.engine, orig = j.desenhista.render.bind(j.desenhista); let cpu = 0; j.desenhista.render = (...x) => { const k = performance.now(); orig(...x); cpu += performance.now() - k; };
    const longas = []; new PerformanceObserver((l) => { for (const x of l.getEntries()) longas.push([Math.round(x.startTime - t0), Math.round(x.duration)]); }).observe({ entryTypes: ['longtask'] });
    const v = (t) => { const d = t - a; a = t; q++; const m = [i.programs.length, i.memory.textures, i.memory.geometries, j.desenhista.domElement.width]; if (d > 25) r.push({ em: Math.round(t - t0), ms: Math.round(d), render: Math.round(cpu), prog: m[0] - prog, tex: m[1] - tex, geo: m[2] - geo, largo: m[3] === largo ? 0 : m[3], v: Math.round(j.corrida.eu.carro.vx), s: Math.round(j.corrida.eu.s) }); [prog, tex, geo, largo] = m; cpu = 0; if (t - t0 < ms) requestAnimationFrame(v); else ok({ fps: Math.round(q / ((t - t0) / 1000)), lentos: r, longas }); }; requestAnimationFrame(v); }), Number(seg) * 1000)));
} finally { await n.close(); await s.close(); }
