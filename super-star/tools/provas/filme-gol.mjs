/** Filma um gol inteiro, com replay, e mistura o som que o jogo pediu. node tools/provas/filme-gol.mjs <saida.mp4> [semente] [segundos] */
import { execFileSync, spawn } from 'node:child_process'; import { chromium } from 'playwright';
const [, , saida, semente = '5', segundos = '20'] = process.argv, mudo = saida.replace('.mp4', '-mudo.mp4'); setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 170_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const abre = async () => { const p = await nav.newPage({ viewport: { width: 960, height: 540 } }); await p.goto(`http://127.0.0.1:5270/?robo&semente=${semente}&segundos=1500&clima=noite`); await p.waitForFunction(() => window.sons, null, { timeout: 60_000 }); await p.mouse.click(400, 200);
  await p.evaluate(() => { const { game } = window.jogo, g = game.engine, a = game.audio, play = a.play.bind(a), r = g.renderer, d = r.render; let t = 0; g.stop(); performance.now = () => t * 1000; window.diario = []; window.liga = (s) => { r.render = s ? d : () => {}; }; window.anda = () => { t += 1 / 60; g.step(1 / 60); }; window.liga(false); window.agora = () => t;
    a.play = (n, o = {}) => { const f = play(n, { ...o, gain: 0 }), linha = { t, n, g: o.gain ?? 1, p: o.pan ?? 0, fim: null }; window.diario.push(linha); return { stop() { linha.fim = t; f?.stop?.(); } }; }; }); return p; };
let ff, diario, inicio;
try {
  let p = await abre(); const gol = await p.evaluate(() => { let n = 0; const j = window.jogo; while (n < 60000 && j.m.fase !== 'gol') { window.anda(); n++; } return j.m.fase === 'gol' ? n : 0; }); console.log('gol no passo', gol); if (!gol) process.exit(2); await p.close();
  p = await abre(); inicio = await p.evaluate((n) => { for (let i = 0; i < n; i++) window.anda(); window.liga(true); return window.agora(); }, gol - 6 * 60);
  ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '21', '-pix_fmt', 'yuv420p', mudo], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < +segundos * 30; i++) { await p.evaluate(() => { window.anda(); window.anda(); }); ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 85 })); } ff.stdin.end(); await new Promise((r) => ff.on('close', r)); diario = await p.evaluate(() => window.diario);
} finally { await nav.close(); }
// Também entram os sons que já tocavam quando a filmagem começou.
const l = diario.map((x) => ({ ...x, t: x.t - inicio, fim: x.fim === null ? null : x.fim - inicio })).filter((x) => x.t > -10 && (x.t >= 0 || /ambiente|batuque/.test(x.n))), arq = (n) => (n.startsWith('voz-') ? `public/som/voz/${n.slice(4)}.mp3` : `public/som/${n}.mp3`);
console.log(l.filter((x) => !/passe|ambiente/.test(x.n)).map((x) => `${x.t.toFixed(1)} ${x.n}`).join(' | '));
const f = l.map((x, i) => `[${i + 1}:a]aformat=channel_layouts=stereo,${x.t < 0 ? `atrim=start=${-x.t},asetpts=PTS-STARTPTS,` : ''}${x.fim !== null ? `atrim=end=${Math.max(0.05, x.fim - x.t)},` : ''}volume=${(x.g * 0.8).toFixed(3)},adelay=${Math.max(0, Math.round(x.t * 1000))}:all=1[s${i}]`).join(';');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mudo, ...l.flatMap((x) => ['-i', arq(x.n)]), '-filter_complex', `${f};${l.map((_, i) => `[s${i}]`).join('')}amix=inputs=${l.length}:normalize=0:duration=longest,alimiter=limit=0.95[a]`, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-t', segundos, '-movflags', '+faststart', saida], { stdio: 'inherit' });
