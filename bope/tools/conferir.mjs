// Confere no navegador o que as regras puras não alcançam: a pausa do Esc, o clique da volta e o passo agachado.
import { chromium } from 'playwright';
const navegador = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
const p = await navegador.newPage({ viewport: { width: 640, height: 360 } });
const erros = [];
p.on('pageerror', (e) => erros.push(e.message));
p.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const ver = () => p.evaluate(() => { const e = window.__ENSAIO__, s = e.estado(); return { pente: s.pente, vida: s.vida, tempos: s.inimigos.map((i) => i.tempo).join(), passo: Math.hypot(e.corpo.velocity.x, e.corpo.velocity.z), aviso: document.querySelector('#aviso').textContent }; });
const prender = (sim) => p.evaluate((v) => { window.__ENSAIO__.game.input.locked = v; }, sim);
let falhas = 0;
const conferir = (nome, certo, dado) => { if (!certo) falhas++; console.log(certo ? 'ok   ' : 'FALHA', nome, JSON.stringify(dado)); };

await p.goto('http://127.0.0.1:5260/?fase=0');
await p.waitForFunction(() => window.__ENSAIO__);
await p.evaluate(() => { const e = window.__ENSAIO__; return e.pronto.then(() => { e.comecar(); e.missaoEm(99); e.por(1, -8); }); });
await prender(true);
await esperar(300);
await p.keyboard.down('KeyW'); await p.keyboard.down('ShiftLeft'); await esperar(700);
const correndo = await ver();
await p.keyboard.down('KeyC'); await esperar(900);
const agachado = await ver();
conferir('correr é mais rápido que agachar', correndo.passo > 4.5 && agachado.passo < 2.3, [correndo.passo, agachado.passo]);
for (const t of ['KeyW', 'ShiftLeft', 'KeyC']) await p.keyboard.up(t);
await prender(false); await esperar(100);
const antes = await ver();
await esperar(500);
const parado = await ver();
conferir('sem o mouse, o jogo espera e avisa', antes.tempos === parado.tempos && antes.vida === parado.vida && parado.pente === antes.pente && /Clique/.test(parado.aviso), parado);
// O próprio clique prende o mouse de novo, como na partida.
await p.mouse.move(320, 180); await p.mouse.down(); await esperar(500);
const voltou = await ver();
conferir('o clique da volta não atira', voltou.pente === antes.pente && voltou.tempos !== antes.tempos, voltou);
await p.mouse.up(); await esperar(80); await p.mouse.down(); await esperar(300); await p.mouse.up();
conferir('o clique seguinte atira', (await ver()).pente < antes.pente, null);
// Cair na segunda fase recomeça na segunda, e não do início.
await p.evaluate(() => { const e = window.__ENSAIO__; e.mudarTurno(1); e.missaoEm(99); e.corpo.position.set(0, 3.2, -16); for (const [x, z] of [[-1, -19], [0, -19], [1, -19], [-2, -20], [2, -20], [0, -21]]) e.por(x, z); });
await prender(true);
await p.waitForFunction(() => !window.__ENSAIO__.estado().jogando, null, { timeout: 25_000 });
const botao = await p.locator('#entrar').textContent();
await p.locator('#entrar').click(); await esperar(300);
const denovo = await p.evaluate(() => { const s = window.__ENSAIO__.estado(); return { jogando: s.jogando, turno: s.turno, vida: s.vida }; });
conferir('quem cai recomeça da mesma fase', /fase 2/.test(botao) && denovo.jogando && denovo.turno === 1 && denovo.vida === 100, [botao, denovo]);
await p.screenshot({ path: 'tools/.cache/fotos/conferir-jogo.png' });
conferir('sem erros', erros.length === 0, erros);
await navegador.close();
process.exit(falhas ? 1 : 0);
