/** Tiro de meta com a direção do próprio gol segurada: o goleiro tem de olhar para o campo. node tools/provas/tirodemeta.mjs <saida.jpg> */
import { chromium } from 'playwright'; import sharp from 'sharp';
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 60_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio'] }), fotos = [];
try {
  const p = await nav.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => console.log('ERRO', String(e.stack).slice(0, 400)));
  await p.goto('http://127.0.0.1:5270/?semente=5&direto'); await p.waitForFunction(() => window.pronto); await p.waitForTimeout(1500);
  console.log(await p.evaluate(() => { const { m } = window.jogo; return JSON.stringify({ fase: m.fase, sentido: m.sentido, humano: m.humano?.time, chaves: Object.keys(window.jogo) }); }));
  // A bola sai pela linha de fundo, tocada pelo adversário, com a seta do próprio gol segurada.
  await p.evaluate(() => { const { m } = window.jogo, s = m.sentido[0]; m.fase = 'jogo'; m.faseT = 0; m.parada = null; m.dono = m.naMao = null; m.ultimo = m.atletas.find((a) => a.time === 1 && !a.goleiro); Object.assign(m.bola, { x: -51 * s, y: 0.11, z: 9, vx: -12 * s, vy: 0, vz: 0 }); });
  await p.keyboard.down('ArrowLeft');
  for (const t of [3000, 1500]) { await p.waitForTimeout(t); console.log(await p.evaluate(() => { const { m } = window.jogo, a = m.atletas[m.parada?.cobrador]; return JSON.stringify({ fase: m.fase, tipo: m.parada?.tipo, goleiro: a?.goleiro, frente: a && Math.sin(a.rumo) * m.sentido[0], atras: a && (m.bola.x - a.x) * m.sentido[0] }); })); fotos.push(await p.screenshot({ type: 'jpeg', quality: 90 })); }
} finally { await nav.close(); }
await sharp({ create: { width: 1920, height: 540, channels: 3, background: '#222' } }).composite(await Promise.all(fotos.map(async (f, i) => ({ input: await sharp(f).resize(960, 540).toBuffer(), left: i * 960, top: 0 })))).jpeg({ quality: 90 }).toFile(process.argv[2]);
