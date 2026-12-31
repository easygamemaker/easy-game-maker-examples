/** Filma uma falta, um pênalti e uma defesa, batidos pelo teclado. node tools/provas/filmar-cobranca.mjs <saida.mp4> [falta,penalti,defesa] */
import { spawn } from 'node:child_process'; import { chromium } from 'playwright';
const [, , saida, lista = 'falta,penalti,defesa'] = process.argv; setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 110_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio'] });
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', saida], { stdio: ['pipe', 'inherit', 'inherit'] });
try {
  const p = await nav.newPage({ viewport: { width: 960, height: 540 } }); await p.goto('http://127.0.0.1:5270/?direto&semente=5&clima=noite'); await p.waitForFunction(() => window.pronto, null, { timeout: 45_000 });
  const quadros = async (n, ate) => { let r; for (let i = 0; i < n; i++) { r = await p.evaluate(() => { const { game, m } = window.jogo; game.engine.stop(); game.engine.step(1 / 60); game.engine.step(1 / 60); return { bate: m.parada?.bate ?? null, fase: m.fase, pedido: m.atletas[m.parada?.cobrador ?? -1]?.pedido?.mz ?? 0 }; }); ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 86 })); if (ate?.(r)) break; } return r; };
  for (const tipo of lista.split(',')) {
    await p.evaluate((tipo) => { const m = window.jogo.m, penalti = tipo !== 'falta', time = tipo === 'defesa' ? 1 : 0, s = m.sentido[time]; Object.assign(m, { fase: 'parando', faseT: 9, tiro: null, dono: null, naMao: null, parada: { tipo: penalti ? 'penalti' : 'falta', time, x: s * (penalti ? 41.5 : 31), z: penalti ? 0 : 5, t: 0, cobrador: -1, indireta: false, mira: null, corrida: null, bate: null, toque: null } }); }, tipo);
    if (tipo === 'defesa') { const r = await quadros(60, (r) => r.pedido); const k = r.pedido > 0 ? 'KeyA' : 'KeyD'; await p.keyboard.down(k); await quadros(75); await p.keyboard.up(k); continue; }
    const teclas = tipo === 'falta' ? ['KeyA'] : ['KeyD', 'KeyW']; await quadros(18); for (const k of teclas) await p.keyboard.down(k); await quadros(tipo === 'falta' ? 5 : 16); for (const k of teclas) await p.keyboard.up(k); await quadros(6);
    await p.keyboard.down('KeyK'); await quadros(tipo === 'falta' ? 12 : 18); await p.keyboard.up('KeyK'); await quadros(60, (r) => r.bate !== null && r.bate < 0.09); await p.keyboard.down('KeyK'); await quadros(1); await p.keyboard.up('KeyK'); console.log(tipo, (await quadros(72)).fase);
  }
} finally { ff.stdin.end(); await new Promise((r) => ff.on('close', r)); await nav.close(); }
