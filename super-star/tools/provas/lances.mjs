/** Joga sozinho até cada gesto pedido aparecer e fotografa de perto. node tools/provas/lances.mjs <saida.jpg> <semente> <gesto@desvio> ... (desvio em segundos em volta do contato; "conduz" é a condução) */
import { chromium } from 'playwright'; import sharp from 'sharp';
const [, , saida, semente, ...pedidos] = process.argv;
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 85_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio'] }), fotos = [];
try {
  const p = await nav.newPage({ viewport: { width: 640, height: 480 } }); p.on('pageerror', (e) => console.log('ERRO', String(e.stack).slice(0, 500)));
  await p.goto(`http://127.0.0.1:5270/?robo&semente=${semente}&segundos=600`); await p.waitForFunction(() => window.pronto, null, { timeout: 40_000 });
  await p.evaluate(() => { const { game, camera } = window.jogo; game.engine.stop(); const r = game.engine.renderer, render = r.render.bind(r); let ver = false; r.render = (...a) => { if (ver) render(...a); }; camera.passar = () => {};
    // A câmera fica parada bem perto, para todos os corpos vizinhos usarem o nível mais fino.
    window.andar = () => { ver = false; game.engine.step(1 / 60); }; window.foto = (x, z, rumo, d = 3.6) => { const c = game.camera; c.position.set(x + Math.sin(rumo + 1.25) * d, 1.35, z + Math.cos(rumo + 1.25) * d); c.fov = 42; c.updateProjectionMatrix(); c.lookAt(x, 0.85, z); }; window.desenhar = () => { ver = true; game.engine.step(1 / 60); }; });
  for (const q of pedidos) {
    // "defesa:z:y@desvio" manda um chute de 15 m naquele ponto; "parada:tipo@s" monta a cobrança e espera s segundos.
    const [nome, desvio = '0'] = q.split('@');
    if (/^(defesa|parada|faz):/.test(nome)) {
      await p.evaluate(async ({ nome, desvio }) => {
        const m = window.jogo.m, [que, a, b] = nome.split(':'); let quem;
        if (que === 'faz') { const { criarGesto } = await import('/src/jogo/gestos.ts'); for (let i = 0; i < 900 && !quem; i++) { window.andar(); if (m.fase === 'jogo') quem = m.atletas.find((x) => !x.gesto && !x.goleiro && x !== m.dono && Math.hypot(x.vx, x.vz) > 2); } quem.gesto = criarGesto(a); quem.gesto.de = { x: quem.x, z: quem.z }; while (quem.gesto && quem.gesto.t < desvio) window.andar(); } else
        if (que === 'parada') { const { preparar } = await import('/src/jogo/paradas.ts'), { criarParada } = await import('/src/jogo/regras.ts'), l = { lateral: [10, 34], escanteio: [52.2, 33.7], penalti: [41.5, 0], falta: [28, 6] }[a]; m.parada = criarParada(a, 0, l[0] * m.sentido[0], l[1]); preparar(m); quem = m.atletas[m.parada.cobrador]; let n = 0; while (n++ < 400 && !(quem.gesto && Math.abs(quem.gesto.t - quem.gesto.chave - desvio) < 1 / 110)) window.andar(); }
        else { const g = m.atletas[11], { mirar } = await import('/src/jogo/bola.ts'); m.fase = 'jogo'; m.parada = null; m.naMao = null; m.dono = null; m.receptor = -1; m.vantagem = null; g.expulso = false; g.gesto = null; g.livre = 0; const s = Math.sign(m.sentido[0]); g.x = s * 51.4; g.z = 0; g.vx = g.vz = 0; for (const o of m.atletas) if (o !== g) { o.gesto = null; o.pedido = null; if (Math.abs(o.x - s * 45) < 16) o.x = -s * 5; } m.ultimo = m.atletas[9]; m.impedidos = []; Object.assign(m.bola, { x: s * 37, y: 0.11, z: 0, giro: 0 }); Object.assign(m.bola, mirar(m.bola, s * 52, +b, +a, 19)); m.tiro = { t: 0, time: 0, quem: 9 }; m.prevT = 0; quem = g; let n = 0; while (n++ < 200 && !(g.gesto && Math.abs(g.gesto.t - g.gesto.chave - desvio) < 1 / 110)) window.andar(); }
        window.foto(quem.x, quem.z, quem.rumo, 4); window.desenhar();
      }, { nome, desvio: +desvio }); fotos.push(await p.screenshot({ type: 'jpeg', quality: 90 })); console.log(q); continue;
    } const achou = await p.evaluate(async ({ nome, desvio }) => {
      const j = window.jogo; const t0 = performance.now(); let n = 0;
      while (performance.now() - t0 < 6000) {
        window.andar(); n++; const m = j.m; let a = null;
        if (nome === 'conduz') { const d = m.dono; if (d && !d.gesto && Math.hypot(d.vx, d.vz) > 4 && d.toque < 1 / 60 + 0.001 && d.desdeToque > 0.2) a = d; }
        else if (nome === 'rede') { if (m.fase === 'gol' && m.faseT > 0.12 && m.faseT < 0.15) a = { x: m.bola.x, z: m.bola.z, rumo: m.bola.x > 0 ? -2.6 : 0.6 }; }
        else a = m.atletas.find((x) => x.gesto?.nome === nome && Math.abs(x.gesto.t - x.gesto.chave - desvio) < 1 / 110 && (x.gesto.tipo !== 'x')) ?? null;
        if (a) { window.foto(a.x, a.z, a.rumo); window.desenhar(); return `${nome} aos ${m.tempo.toFixed(1)} s`; }
      } return null; }, { nome, desvio: +desvio });
    console.log(q, achou ?? 'não apareceu'); if (achou) fotos.push(await p.screenshot({ type: 'jpeg', quality: 90 }));
  }
} finally { await nav.close(); }
const col = Math.min(4, fotos.length); if (fotos.length) await sharp({ create: { width: col * 480, height: Math.ceil(fotos.length / col) * 360, channels: 3, background: '#222' } }).composite(await Promise.all(fotos.map(async (f, i) => ({ input: await sharp(f).resize(480, 360).toBuffer(), left: (i % col) * 480, top: Math.floor(i / col) * 360 })))).jpeg({ quality: 88 }).toFile(saida);
