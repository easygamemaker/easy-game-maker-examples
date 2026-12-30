// Joga uma corrida inteira no navegador, acelerada, aceitando as chamadas do engenheiro. Uso: node tools/inteira.mjs [pasta] [busca] [velocidade]
import { chromium } from 'playwright';
import { createServer } from 'vite';
const [pasta = '.', busca = 'semente=5&cena=chega', veloz = '8'] = process.argv.slice(2), s = await createServer({ server: { port: 0 }, logLevel: 'error' }); await s.listen();
const n = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await n.newPage({ viewport: { width: 1280, height: 720 } }), erros = [];
p.on('pageerror', (e) => erros.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
try {
  await p.goto(`http://localhost:${s.httpServer.address().port}/?${busca}&veloz=${veloz}`); await p.waitForFunction(() => window.pronto); await p.click('#entrar'); await p.click('#modo-rapida'); await p.click('#seguir'); await p.click('#correr');
  // Um jogador que só acelera e segue a ajuda de curva: é humano para o engenheiro e para o painel.
  await p.evaluate(() => { const c = window.jogo.corrida, f = c.passar.bind(c); window.falas = []; c.passar = (_, dt) => f({ virar: c.eu.mente.virar, acelerar: 1, frear: 0, impulso: false, marcha: 0 }, dt); let antes = ''; setInterval(() => { const t = document.getElementById('fala').textContent; if (t && t !== antes) window.falas.push(`${c.eu.volta + 1}ª ${c.tempo.toFixed(0)}s ${c.eu.pneus.composto} água ${c.ceu.agua.toFixed(2)}: ${t}`); antes = t; }, 60); });
  let foto = 0; const fim = Date.now() + 80000; while (Date.now() < fim && !(await p.evaluate(() => !document.getElementById('fim').hidden))) { if (await p.evaluate(() => document.getElementById('pedir').classList.contains('chama'))) { await p.screenshot({ path: `${pasta}/chama${foto++}.png` }); await p.click('#pedir'); } await p.waitForTimeout(120); }
  await p.screenshot({ path: `${pasta}/resultado.png` }); console.log((await p.evaluate(() => window.falas)).join('\n')); console.log(await p.evaluate(() => { const c = window.jogo.corrida; return JSON.stringify({ fase: c.fase, pos: c.eu.posicao, paradas: c.eu.paradas, total: c.eu.total, pararam: c.carros.map((q) => q.paradas) }); })); console.log(erros.join('\n') || 'sem erros');
} finally { await n.close(); await s.close(); }
