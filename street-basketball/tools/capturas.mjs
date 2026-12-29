// Fotos em 1920x1080 dos lances de uma partida de robôs. node tools/capturas.mjs <quadra> <dupla> <semente> [lateral|atras]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const [quadra, dupla, semente = "3", modo = "lateral", max = "6"] = process.argv.slice(2), pasta = 'tools/.cache/fotos/loja';
mkdirSync(pasta, { recursive: true }); setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 85_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_high_performance_gpu', '--mute-audio'] });
try {
  const p = await nav.newPage({ viewport: { width: 480, height: 270 } });
  await p.addInitScript((m) => localStorage.setItem('street-camera', m), modo);
  await p.goto(`http://127.0.0.1:5262/index.html?robo&quadra=${quadra}&dupla=${dupla}&semente=${semente}`); await p.waitForFunction(() => window.pronto, null, { timeout: 40_000 });
  await p.evaluate(() => { window.jogo.comecar(); window.jogo.game.engine.stop(); });
  for (let n = 0, t = 0; n < +max && t < 118 * 60;) {
    // Anda até um lance: enterrada pouco antes da cravada, arremesso no alto, bandeja ou toco.
    const r = await p.evaluate(async (t) => {
      const { game, quandoSolta } = window.jogo;
      for (; t < 118 * 60; t++) {
        game.engine.step(1 / 60); const a = window.jogo.partida.atletas.find((x) => x.gesto && ['enterrada', 'bandeja', 'arremesso'].includes(x.gesto.tipo) && !x.gesto.feito && quandoSolta(x.gesto) - x.gesto.t < 0.05 && quandoSolta(x.gesto) - x.gesto.t > 0.02);
        if (a && (a.gesto.tipo !== 'arremesso' || t % 3 === 0)) return { t: t + 1, tipo: a.gesto.tipo, seg: (t / 60).toFixed(1) };
        if (t % 20 === 0) await new Promise((r) => requestAnimationFrame(r)); // sem pausa, a fila da placa transborda e o navegador a derruba
      } return { t, tipo: null };
    }, t);
    if (!r.tipo) break;
    // Avança em tamanho pequeno e só fotografa em Full HD.
    await p.setViewportSize({ width: 1920, height: 1080 }); await p.evaluate(async () => { for (let i = 0; i < 3; i++) { window.jogo.game.engine.step(0.0001); await new Promise((r) => requestAnimationFrame(r)); } });
    await p.screenshot({ path: `${pasta}/${quadra}-${modo}-${n}.jpg`, type: 'jpeg', quality: 92 }); if (await p.evaluate(() => window.jogo.game.renderer.getContext().isContextLost())) throw new Error('a placa caiu'); console.log(n, r.tipo, r.seg); n++; t = r.t + 60; await p.setViewportSize({ width: 480, height: 270 });
  }
} finally { await nav.close(); }
