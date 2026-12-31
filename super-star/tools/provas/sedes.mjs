/** Fotografa os estádios e climas. node tools/provas/sedes.mjs <saida.jpg> estadio/clima/vista ... Vistas: tv, dentro, alto, atras, janela (a câmera do jogo). */
import { chromium } from 'playwright'; import sharp from 'sharp';
const [, , saida, ...quais] = process.argv, V = { dentro: [20, 2, 6, 62, 6, -20, 60], alto: [-20, 24, 40, 14, 6, -30, 60], fundo: [-10, 3, 20, 10, 9, -52, 62], gol: [40, 6.5, 14, 54, 0.8, -1, 40], banco: [-6, 4, -14, -9, 1.2, -41, 34] };
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 85_000).unref(); const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio'] }), fotos = [];
try {
  const p = await nav.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => console.log('ERRO', String(e.stack).slice(0, 400))); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 900)));
  let antes = '';
  for (const q of quais) {
    const [estadio, clima, vista = 'tv'] = q.split('/'); if (antes !== estadio + clima) { await p.goto(`http://127.0.0.1:5270/?robo&semente=5&estadio=${estadio}&clima=${clima}`); await p.waitForFunction(() => window.pronto, null, { timeout: 45_000 }); await p.addStyleTag({ content: '#jogo{display:none!important}' }); antes = estadio + clima; }
    const d = await p.evaluate(({ v }) => { const { game, camera } = window.jogo; game.engine.stop(); if (v) camera.passar = () => { const c = game.camera; c.position.set(...v.slice(0, 3)); c.fov = v[6]; c.updateProjectionMatrix(); c.lookAt(...v.slice(3, 6)); }; const r = game.renderer.render; game.renderer.render = () => {}; for (let i = 0; i < 200; i++) game.engine.step(1 / 60); game.renderer.render = r; if (v) window.jogo.estadio?.dentro(true); for (let i = 0; i < 3; i++) game.engine.step(1 / 60); const i = game.renderer.info.render; return [i.calls, i.triangles]; }, { v: V[vista] });
    console.log(q, ...d); fotos.push(await p.screenshot({ type: 'jpeg', quality: 92 }));
  }
} finally { await nav.close(); }
const w = 960, h = 540; await sharp({ create: { width: 2 * w, height: Math.ceil(fotos.length / 2) * h, channels: 3, background: '#222' } }).composite(await Promise.all(fotos.map(async (f, i) => ({ input: await sharp(f).resize(w, h).toBuffer(), left: (i % 2) * w, top: (i >> 1) * h })))).jpeg({ quality: 90 }).toFile(saida);
