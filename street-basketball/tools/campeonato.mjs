// Percorre todas as telas clicando de verdade: treino, campeonato com derrota, volta depois de recarregar, taça.
// O placar é escrito à força e o relógio zerado, para o caminho inteiro caber em um minuto. node tools/campeonato.mjs [largura x altura] [toque]
import { chromium } from 'playwright';
const [tam = '1280x720', toque] = process.argv.slice(2), [width, height] = tam.split('x').map(Number), pasta = `tools/.cache/fotos/tela-${tam}`;
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 110_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_high_performance_gpu', '--autoplay-policy=no-user-gesture-required'] });
let falhas = 0; const conta = (n, ok, x = '') => { console.log(ok ? 'ok   ' : 'FALHA', n, x); if (!ok) falhas++; };
try {
  const p = await nav.newPage({ viewport: { width, height }, hasTouch: !!toque, isMobile: !!toque });
  p.on('pageerror', (e) => conta('erro na página', false, String(e))); p.on('console', (m) => m.type() === 'error' && conta('console', false, m.text().slice(0, 200))); p.on('response', (r) => r.status() >= 400 && conta('arquivo', false, r.url()));
  const ver = () => p.evaluate(() => window.__EGM_GAME__.probe().partida), tela = async (n, q) => { const v = await ver(); conta(n, v.tela === q, v.tela); return v; };
  const foto = async (n) => {
    await p.waitForTimeout(450); await p.screenshot({ path: `${pasta}-${n}.jpg`, type: 'jpeg', quality: 82 });
    // Nada pode sair da folha para os lados, e todo botão à vista precisa ser alcançável.
    const fora = await p.evaluate(() => { const f = [...document.querySelectorAll('.folha')].filter((e) => !e.hidden).at(-1); if (!f) return []; const alto = f.scrollHeight; return [...f.querySelectorAll('button,h1,h2,table')].filter((b) => b.offsetParent && !b.closest('.dupla')).filter((b) => { const r = b.getBoundingClientRect(); return r.left < -6 || r.right > innerWidth + 6 || r.top + f.scrollTop < -6 || r.bottom + f.scrollTop > alto + 6; }).map((b) => b.id || b.textContent.slice(0, 20)); });
    conta(`${n} cabe na tela`, !fora.length, fora.join());
  };
  const jogar = async () => { await p.waitForFunction(() => !document.querySelector('#jogar').disabled, null, { timeout: 40_000 }); await p.click('#jogar'); };
  const acabar = async (a, b) => { await p.waitForTimeout(500); await p.evaluate(([x, y]) => { const P = window.jogo.partida; P.fase = 'jogo'; P.placar[0] = x; P.placar[1] = y; P.relogio = 0.05; }, [a, b]); await p.waitForFunction(() => !document.querySelector('#fim').hidden, null, { timeout: 12_000 }); };

  await p.goto('http://127.0.0.1:5262/index.html'); await p.waitForFunction(() => window.jogo); await p.waitForTimeout(900); await foto('1-inicio');
  await p.click('#ir-treino'); await tela('treino abre a escolha', 'escolha'); await foto('2-treino');
  await p.click('[data-id=vila]'); await p.click('#com-rivais'); await p.click('#com-relogio'); await p.click('#escolhi'); await jogar();
  { const v = await tela('treino livre começa', 'jogo'); conta('sem adversários e sem relógio', !v.rivais && !v.relogio && (await p.textContent('#relogio')) !== null && await p.evaluate(() => window.jogo.partida.atletas.length === 2)); }
  await p.waitForTimeout(700); conta('relógio mostra Livre', (await p.textContent('#relogio')) === 'Livre'); await foto('3-livre');
  await p.click('#pausar'); await tela('pausa', 'pausa'); { const x = () => p.evaluate(() => window.jogo.partida.tempo), a = await x(); await p.waitForTimeout(400); conta('pausa congela a partida', a === await x()); }
  await foto('4-pausa'); await p.click('#continuar'); await tela('volta ao jogo', 'jogo'); await p.click('#pausar'); await p.click('#sair'); await tela('sai para o início', 'inicio');

  await p.click('#ir-campeonato'); await p.click('[data-id=mare]'); await p.click('#escolhi'); await foto('5-confronto'); await jogar(); { const v = await ver(); conta('jogo 1 no morro', v.quadra === 'morro' && v.minha === 'mare' && v.deles === 'vila', v.deles); }
  await acabar(18, 11); await foto('6-vitoria'); await p.click('#seguir'); await jogar(); conta('jogo 2 na orla', (await ver()).quadra === 'orla');
  await acabar(9, 14); conta('derrota oferece nova tentativa', (await p.textContent('#seguir')) === 'Tentar de novo'); await foto('7-derrota');
  await p.reload(); await p.waitForFunction(() => window.jogo); conta('progresso guardado', /jogo 2 de 3/.test(await p.textContent('#ir-campeonato')), await p.textContent('#ir-campeonato small'));
  await p.click('#ir-campeonato'); await jogar(); conta('recomeça na orla', (await ver()).quadra === 'orla'); await acabar(20, 16);
  await p.click('#seguir'); await foto('8-final'); await jogar(); { const v = await ver(); conta('final no viaduto, mais difícil', v.quadra === 'viaduto' && v.nivel > 0.6, String(v.nivel)); }
  await acabar(23, 21); await p.click('#seguir'); await tela('taça', 'taca'); await p.waitForTimeout(700); await foto('9-taca');
  await p.click('#taca-sair'); await p.click('#ir-campeonato'); await tela('campeão pode começar outro', 'escolha');
} finally { await nav.close(); }
console.log(falhas ? `${falhas} falha(s)` : 'tudo certo'); process.exit(falhas ? 1 : 0);
