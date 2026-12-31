/** Bate faltas e pênaltis pelo teclado e fotografa o lance. node tools/provas/cobranca.mjs <saida.jpg> falta|penalti|defesa[:x:z] [largura altura] */
import { chromium } from 'playwright'; import sharp from 'sharp';
const [, , saida, qual = 'falta', W = 1280, H = 720] = process.argv, [tipo, x = 30, z = 6] = qual.split(':');
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 85_000).unref(); const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio'] }), fotos = [];
try {
  const p = await nav.newPage({ viewport: { width: +W, height: +H }, hasTouch: +W < 1000 }); p.on('pageerror', (e) => console.log('ERRO', String(e.stack).slice(0, 400)));
  await p.goto('http://127.0.0.1:5270/?direto&semente=5&clima=noite'); await p.waitForFunction(() => window.pronto, null, { timeout: 45_000 });
  const passos = (n) => p.evaluate((n) => { const { game } = window.jogo, r = game.renderer.render; game.engine.stop(); game.renderer.render = () => {}; for (let i = 0; i < n - 1; i++) game.engine.step(1 / 60); game.renderer.render = r; game.engine.step(1 / 60); const m = window.jogo.m, q = m.parada; return { fase: m.fase, mira: q?.mira, bate: q?.bate, toque: q?.toque, bola: [m.bola.x, m.bola.y, m.bola.z].map((v) => +v.toFixed(1)), calls: game.renderer.info.render.calls }; }, n);
  const foto = async (r) => { console.log(JSON.stringify(r)); fotos.push(await p.screenshot({ type: 'jpeg', quality: 92 })); };
  await passos(5); await p.evaluate(({ tipo, x, z }) => { const m = window.jogo.m, penalti = tipo !== 'falta', time = tipo === 'defesa' ? 1 : 0, s = m.sentido[time]; Object.assign(m, { fase: 'parando', faseT: 9, tiro: null, dono: null, naMao: null, parada: { tipo: penalti ? 'penalti' : 'falta', time, x: penalti ? s * 41.5 : s * x, z: penalti ? 0 : +z, t: 0, cobrador: -1, indireta: false, mira: null, corrida: null, bate: null, toque: null } }); }, { tipo, x: +x, z });
  await foto(await passos(50));
  if (tipo === 'defesa') { await p.keyboard.down('KeyD'); for (const n of [60, 45, 12, 10, 40]) await foto(await passos(n)); }
  else {
    if (tipo === 'penalti') { await p.keyboard.down('KeyD'); await p.keyboard.down('KeyW'); await passos(38); await p.keyboard.up('KeyD'); await p.keyboard.up('KeyW'); }
    await p.keyboard.down('KeyK'); await foto(await passos(tipo === 'penalti' ? 34 : 22)); await p.keyboard.up('KeyK'); let r = await passos(tipo === 'penalti' ? 26 : 40); await foto(r);
    while (r.bate !== undefined && r.bate !== null && r.bate > 0.075) r = await passos(1); await p.keyboard.down('KeyK'); await passos(1); await p.keyboard.up('KeyK'); await foto(await passos(3)); await foto(await passos(22)); await foto(await passos(34));
  }
} finally { await nav.close(); }
const w = +W > +H ? 960 : 480, h = Math.round((w * H) / W); await sharp({ create: { width: 2 * w, height: Math.ceil(fotos.length / 2) * h, channels: 3, background: '#222' } }).composite(await Promise.all(fotos.map(async (f, i) => ({ input: await sharp(f).resize(w, h).toBuffer(), left: (i % 2) * w, top: (i >> 1) * h })))).jpeg({ quality: 90 }).toFile(saida);
