/** Joga uma partida entre robôs em tempo real, grava o som que sai e fotografa o abraço, o replay e o cartão. node tools/provas/som.mjs [semente] */
import { chromium } from 'playwright';
const semente = process.argv[2] ?? '5'; setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 110_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
try {
  const p = await nav.newPage({ viewport: { width: 960, height: 540 } }), faltou = []; p.on('pageerror', (e) => console.log('ERRO', e.message)); p.on('requestfailed', (r) => faltou.push(r.url()));
  await p.goto(`http://127.0.0.1:5270/?robo&semente=${semente}&clima=chuva&segundos=1500`); await p.waitForFunction(() => window.pronto, null, { timeout: 45_000 }); await p.mouse.click(400, 200); await p.waitForFunction(() => window.sons, null, { timeout: 30_000 });
  await p.evaluate(() => { const { game } = window.jogo, a = game.audio, play = a.play.bind(a); window.diario = []; a.play = (n, o) => { const f = play(n, o); window.diario.push([+performance.now().toFixed(0), n, f ? 1 : 0]); return f; }; });
  // Salta até pouco antes do primeiro gol, sem desenhar, e segue em tempo real.
  console.log('fase', await p.evaluate(() => { const j = window.jogo, g = j.game.engine, r = g.renderer, d = r.render; g.stop(); r.render = () => {}; for (let i = 0; i < 40000; i++) { g.step(1 / 60); if (j.m.fase === 'gol') break; } r.render = d; window.diario.length = 0; g.start(); return j.m.fase; }));
  const fotos = {}; let t0 = Date.now(), replay = 0, fps = [];
  while (Date.now() - t0 < 30 * 1000) { const s = await p.evaluate(() => { const { m, replay } = window.jogo; return { fase: m.fase, t: m.faseT, replay: replay.rodando, cartao: m.arbitro.gesto?.nome === 'cartao' && m.arbitro.gesto.t > 0.8 }; }); if (s.replay) replay++;
    for (const [n, sim] of [['abraco', s.fase === 'gol' && s.t > 3.4 && !s.replay], ['replay', s.replay && replay > 6], ['replay2', s.replay && replay > 14], ['cartao', s.cartao]]) if (sim && !fotos[n]) { fotos[n] = 1; await p.screenshot({ path: `tools/.cache/ver/${n}.jpg`, type: 'jpeg', quality: 85 }); } await p.waitForTimeout(200); }
  console.log('fotos', Object.keys(fotos).join(', ')); console.log((await p.evaluate(() => window.diario)).map(([t, n, ok]) => `${((t) / 1000).toFixed(1)} ${n}${ok ? '' : ' MUDO'}`).join(' | ')); console.log('não chegaram', faltou.length);
  // Um cartão, para ver a mão do árbitro.
  await p.evaluate(() => { const { m, game } = window.jogo; Object.assign(m, { fase: 'parando', faseT: 0.45, tiro: null, dono: null, naMao: null }); m.eventos.push({ nome: 'vermelho', time: 1, quem: 14, forca: 0, t: m.tempo + 1 / 60 }); m.parada = { tipo: 'falta', time: 0, x: m.bola.x * 0.7, z: 5, t: 0, cobrador: -1, indireta: false, mira: null, corrida: null, bate: null, toque: null }; }); await p.waitForTimeout(1300); await p.screenshot({ path: 'tools/.cache/ver/cartao.jpg', type: 'jpeg', quality: 85 });
} finally { await nav.close(); }
