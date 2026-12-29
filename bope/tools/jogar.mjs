// Um robô joga as três fases, uma atrás da outra, pelos controles de verdade, em passos fixos, e depois mede o ritmo ao vivo.
// node tools/jogar.mjs [jogar|vivo|medir] [fase inicial, de 1 a 3, ou passivo]   PLACA=intel mede na placa integrada.
// FACA=1 vai para cima de quem está perto com a faca e pula no caminho.
// "vivo" joga em tempo real, para ver a troca de fase e o quadro mais longo; para 10 s depois da troca (INTEIRO=1 vai até o fim).
import { chromium } from 'playwright';
const modo = process.argv[2] ?? 'jogar';
setTimeout(() => { console.error('tempo esgotado'); process.exit(1); }, process.env.INTEIRO ? 140_000 : 90_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--autoplay-policy=no-user-gesture-required', process.env.PLACA === 'intel' ? '--force_low_power_gpu' : '--force_high_performance_gpu'] });
try {
  const p = await nav.newPage({ viewport: modo === 'jogar' ? { width: 480, height: 270 } : { width: 1280, height: 720 } });
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  p.on('console', (m) => m.type() === 'error' && erros.push(m.text().slice(0, 300)));
  await p.goto(process.env.URL_JOGO ?? 'http://127.0.0.1:5260/');
  await p.waitForFunction(() => window.__ENSAIO__, null, { timeout: 30_000 });
  await p.evaluate(() => window.__ENSAIO__.pronto);
  if (modo !== 'medir') {
    if (modo === 'vivo' && !process.env.SEM_FOTOS) {
      // Fotos da partida em andamento: a tela entre as fases e a luta com o chefão.
      const fotografar = (nome, quando, espera) => p.waitForFunction(quando, null, { timeout: 0 }).then(() => p.waitForTimeout(espera)).then(() => p.screenshot({ path: `tools/.cache/fotos/vivo-${nome}.png` })).catch(() => undefined);
      void fotografar('passagem', () => window.__ENSAIO__.estado().passando, 1600);
      void fotografar('chefe', () => window.__ENSAIO__.estado().inimigos.some((i) => i.chefe && i.etapa === 1 && i.estado === 'mirar'), 200);
    }
    console.log(JSON.stringify(await p.evaluate(async ([passivo, inicial, vivo, inteiro, comFaca]) => {
      const e = window.__ENSAIO__, tecla = e.game.input;
      if (!vivo) e.mudarFase(0);
      e.mudarTurno(inicial - 1);
      if (vivo) { e.comecar(); tecla.locked = true; } else e.parar(8, 5);
      let agora = performance.now(), maior = 0, escuro = 0;
      const trancos = [];
      const passo = () => !vivo ? e.game.engine.step(1 / 60) : new Promise((ok) => requestAnimationFrame((t) => { const d = t - agora; agora = t; if (e.estado().passando) escuro += d; else if (quadros - desde > 5) { maior = Math.max(maior, d); if (d > 40) trancos.push([+((quadros - desde) / 60).toFixed(1), Math.round(d)]); } ok(); }));
      const fases = [];
      const fechar = (s) => fases.push({ fase: s.turno + 1, segundos: +((quadros - desde) / 60).toFixed(1), abatidos: s.abatidos, menorVida, chefe, maiorQuadro: Math.round(maior), escuro: Math.round(escuro) });
      const presa = new Set();
      const segurar = (t, sim) => { if (sim === presa.has(t)) return; sim ? (tecla.press(t), presa.add(t)) : (tecla.release(t), presa.delete(t)); };
      const olho = e.game.camera.position.clone();
      let cacada = [null, 0], pulos = 0, voava = 0, naFaca = new Set();
      let s, quadros = 0, menorVida = 100, disparo = 0, desde = 0, chefe = null, passava = false;
      for (; quadros < 60 * 420; quadros++) {
        s = e.estado();
        if (!s.jogando) break;
        if (s.passando && !passava) fechar(s);
        if (!s.passando && passava) { desde = quadros; menorVida = 100; }
        passava = s.passando;
        const c = s.inimigos.find((i) => i.chefe);
        if (c) chefe = { vida: c.vida, etapa: c.etapa, estado: c.estado };
        if (passava) { for (const t of [...presa]) segurar(t, false); await passo(); continue; }
        menorVida = Math.min(menorVida, s.vida);
        e.game.camera.getWorldPosition(olho);
        const vivos = s.inimigos.filter((i) => i.estado !== 'morto').map((i) => ({ i, d: Math.hypot(i.pos.x - olho.x, i.pos.z - olho.z) })).sort((a, b) => a.d - b.d);
        const alvo = vivos.find(({ i }) => i.estado === 'mirar') ?? vivos[0];
        if (passivo) { segurar('KeyW', e.corpo.position.z > -4); await passo(); continue; }
        if (alvo) { const { i, d } = alvo; e.controle.setLook(Math.atan2(-(i.pos.x - olho.x), -(i.pos.z - olho.z)), Math.atan2(i.pos.y + 1.25 - olho.y, d)); }
        else e.controle.setLook(Math.atan2(e.corpo.position.x, 6), 0.05);
        if (comFaca) {
          // Quem está a menos de 9 m vira caça; depois de 4 s sem alcançar, o fuzil resolve.
          const caca = vivos.find(({ i, d }) => d < 9 && !i.chefe && !(cacada[0] === i.id && cacada[1] > 240));
          if (caca && cacada[0] !== caca.i.id) cacada = [caca.i.id, 0];
          if (caca) cacada[1]++;
          segurar('KeyQ', !s.trocando && s.arma !== (caca ? 'faca' : 'fuzil') && quadros % 2 === 0);
          segurar('Space', quadros % 150 < 3);
          if (s.noAr && !voava) pulos++;
          voava = s.noAr;
          if (caca) {
            const { i, d } = caca;
            e.controle.setLook(Math.atan2(-(i.pos.x - olho.x), -(i.pos.z - olho.z)), Math.atan2(i.pos.y + 1.25 - olho.y, d));
            segurar('Mouse2', false); segurar('KeyW', d > 1.3); segurar('Mouse0', s.arma === 'faca' && d < 2);
            await passo();
            const depois = e.estado().inimigos.find((x) => x.id === i.id);
            if (depois?.estado === 'morto' && s.arma === 'faca' && d < 2.2) naFaca.add(`${s.turno}-${i.id}`);
            continue;
          }
        }
        segurar('Mouse2', !!alvo);
        disparo = alvo && alvo.d < 26 ? disparo + 1 : 0;
        segurar('Mouse0', disparo > 25);
        segurar('KeyW', !alvo || alvo.d > 20);
        await passo();
        if (vivo && !inteiro && s.turno === inicial && !passava && quadros - desde > 600) break;
      }
      fechar(s);
      return { fases, trancos, naFaca: naFaca.size, pulos, venceuTudo: s.venceuTudo, presos: s.inimigos.filter((i) => i.estado !== 'morto').map((i) => [i.estado, i.pos.x.toFixed(1), i.pos.z.toFixed(1), i.tempo.toFixed(1), i.posto?.x, i.posto?.z]), x: +e.corpo.position.x.toFixed(2), pente: s.pente, setor: s.setor, segundos: +(quadros / 60).toFixed(1), menorVida, abatidos: s.abatidos, vida: s.vida, z: +s.z.toFixed(1), titulo: document.querySelector('h1').textContent, resumo: document.getElementById('resumo').textContent };
    }, [process.argv[3] === 'passivo', Number(process.argv[3]) || 1, modo === 'vivo', !!process.env.INTEIRO, !!process.env.FACA])));
  } else {
    await p.evaluate(() => { const e = window.__ENSAIO__; e.comecar(); e.missaoEm(99); e.corpo.position.set(0.9, 3.2, -14.6); for (const [x, z] of [[-2.2, -20], [2.4, -25], [0.4, -26.4], [-3.4, -18]]) e.por(x, z); });
    const fases = (process.argv[3] ?? '0,3,4,5').split(',');
    for (const f of fases) console.log(JSON.stringify(await p.evaluate(async (f) => {
      const e = window.__ENSAIO__;
      e.mudarFase(Number(f));
      const t = [];
      await new Promise((ok) => { let a = performance.now(), n = 0; const q = (b) => { if (n++ > 60) t.push(b - a); a = b; t.length < 240 ? requestAnimationFrame(q) : ok(); }; requestAnimationFrame(q); });
      t.sort((a, b) => a - b);
      const i = e.game.renderer.info;
      return { fase: f, fps: +(1000 / t[120]).toFixed(0), p95ms: +t[228].toFixed(1), densidade: e.game.renderer.getPixelRatio(), desenhos: i.render.calls, look: JSON.stringify(e.look.stats?.() ?? null) };
    }, f)));
  }
  console.log(erros.length ? erros.slice(0, 5) : 'sem erros');
} finally { await nav.close(); }
