// Corta as músicas num número inteiro de compassos e emenda o fim no começo. O arquivo leva 0,3 s a mais, para o jogo dar a volta longe das pontas do MP3.
import { execFileSync, spawnSync } from 'node:child_process';
const SR = 48000, BPM = { menu: 112, corrida: 140, noite: 128, podio: 124 }, SOBRA = 0.3, CRUZA = 0.35;
for (const [n, bpm] of Object.entries(BPM)) {
  const cru = execFileSync('ffmpeg', ['-v', 'error', '-i', `art-src/audio-raw/musica-${n}.mp3`, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 28 }), x = new Float32Array(cru.buffer, cru.byteOffset, cru.length / 4);
  const compasso = 240 / bpm, voltas = Math.floor(58.4 / compasso), L = Math.round(voltas * compasso * SR), c = Math.round(CRUZA * SR), s = Math.round(SOBRA * SR), o = new Float32Array((L + s) * 2);
  for (let i = 0; i < L + s; i++) for (const k of [0, 1]) { const j = i % L, t = Math.min(1, j / c); o[i * 2 + k] = j < c ? x[j * 2 + k] * Math.sin(t * 1.5708) + x[(L + j) * 2 + k] * Math.cos(t * 1.5708) : x[j * 2 + k]; }
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-i', '-', '-af', 'volume=-5dB', '-c:a', 'libmp3lame', '-b:a', '128k', `public/som/musica-${n}.mp3`], { input: Buffer.from(o.buffer) });
  console.log(n, (L / SR).toFixed(5));
}
