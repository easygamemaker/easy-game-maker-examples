// Mede a nota de cada trecho dos sons de motor (autocorrelação) e o volume. Uso: node tools/ouvir.mjs <arquivo...>
import { execFileSync } from 'node:child_process';
for (const f of process.argv.slice(2)) {
  const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', '22050', '-f', 'f32le', '-'], { maxBuffer: 1e8 }), x = new Float32Array(b.buffer, b.byteOffset, b.length / 4), N = 4096, r = [];
  for (let t = 0; t + N * 2 < x.length; t += Math.floor(x.length / 9)) {
    let e = 0; for (let i = 0; i < N; i++) e += x[t + i] ** 2; const c = [];
    for (let l = 18; l < 420; l++) { let s = 0, q = 0; for (let i = 0; i < N; i++) { s += x[t + i] * x[t + i + l]; q += x[t + i + l] ** 2; } c.push(s / Math.sqrt(e * q + 1e-9)); }
    // O primeiro pico quase tão alto quanto o maior é a nota.
    const m = Math.max(...c); let k = c.findIndex((v, i) => i > 0 && i < c.length - 1 && v > 0.86 * m && v >= c[i - 1] && v >= c[i + 1]); r.push(`${(22050 / (k + 18)).toFixed(0)}Hz/${m.toFixed(2)}/${(20 * Math.log10(Math.sqrt(e / N) + 1e-6)).toFixed(0)}dB`);
  }
  console.log(f.split('/').pop().padEnd(18), (x.length / 22050).toFixed(2) + 's', r.join(' '));
}
