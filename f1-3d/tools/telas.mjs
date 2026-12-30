// Percorre as telas como um jogador: abertura, modos, campeonato até o pódio e contra o relógio. Uso: node tools/telas.mjs <pasta> [largura x altura]
import { chromium } from 'playwright';
import { createServer } from 'vite';
const [pasta, tamanho = '1280x720'] = process.argv.slice(2), [width, height] = tamanho.split('x').map(Number), erros = [];
const s = await createServer({ server: { port: 0 }, logLevel: 'error' }); await s.listen();
const n = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await n.newPage({ viewport: { width, height } });
p.on('pageerror', (e) => erros.push(String(e.stack))); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/Clock|AudioContext/.test(m.text())) erros.push(m.text()); });
const foto = async (q, espera = 700) => { await p.waitForTimeout(espera); await p.screenshot({ path: `${pasta}/t-${q}.png` }); };
/** Põe o jogador a 60 m da bandeirada, na última volta. */
const vencer = () => p.evaluate(() => { const c = jogo.corrida, q = c.eu; while (c.fase === 'luzes') jogo.passar(1); q.correu = true; q.volta = c.opcoes.voltas - 1; q.marcos = 3; c.por(q, c.pista.comprimento - 60, 0, 60); q.volta = c.opcoes.voltas - 1; jogo.passar(180); return { fase: c.fase, pos: c.eu.posicao }; });
try {
  await p.goto(`http://localhost:${s.httpServer.address().port}/?semente=5&voltas=3`); await foto('0-abertura', 1500); await p.waitForFunction(() => window.pronto, null, { timeout: 40000 });
  await p.click('#entrar'); await foto('1-modos', 1200); await p.click('#modo-campeonato'); await foto('2-time'); await p.click('#seguir'); await foto('3-montando', 500); await foto('4-inicio', 1900);
  for (let k = 0; k < 3; k++) { await p.click('#correr'); await p.waitForTimeout(500); console.log(JSON.stringify(await vencer())); await p.waitForSelector('#fim:not([hidden])', { timeout: 15000 }); await foto(`5-fim-${k}`, 1300); await p.click('#de-novo'); await foto(`6-depois-${k}`); }
  await p.click('#voltar'); await p.click('#modo-relogio'); await p.click('#seguir'); await foto('7-relogio-inicio', 2200); await p.click('#correr'); await p.waitForTimeout(500);
  console.log(await p.evaluate(() => { const c = jogo.corrida; c.eu.carro.vx = 0; return JSON.stringify({ treino: c.opcoes.treino, carros: c.carros.length }); })); await foto('8-relogio', 1000);
  // Uma volta dirigida pelo computador vira o fantasma; na seguinte ele aparece.
  await p.goto(p.url().split('?')[0] + '?semente=5&direto&robo&jogo=relogio&circuito=litoral&veloz=5'); await p.waitForFunction(() => window.pronto, null, { timeout: 40000 });
  await p.waitForFunction(() => jogo.corrida.eu.volta >= 1, null, { timeout: 50000 }); await foto('9-recorde', 300); await foto('10-fantasma', 1500);
  console.log(await p.evaluate(() => JSON.stringify({ guardado: localStorage.getItem('formula-z:fantasma:litoral')?.length, melhor: jogo.corrida.eu.melhor, delta: document.getElementById('delta').textContent })));
} catch (e) { console.log(String(e)); await p.screenshot({ path: `${pasta}/t-erro.png` }); } finally { console.log([...new Set(erros)].slice(0, 8).join('\n') || 'sem erros'); await n.close(); await s.close(); }
