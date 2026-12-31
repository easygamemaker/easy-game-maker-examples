/** Folha de um arquivo de captura como boneco de linhas, vista de lado e de frente. node folha.mjs <saida.jpg> <arquivo> [t0] [t1] [n] */
import { abrir, OSSOS, T } from './fonte.mjs';
import sharp from 'sharp';
const CORPO = { quadril: [0, 0, 0], coluna1: [0, .12, 0], coluna2: [0, .15, 0], coluna3: [0, .15, 0], pescoco: [0, .2, 0], cabeca: [0, .12, .02],
  ombroE: [.03, .13, 0], bracoE: [.19, 0, 0], antebracoE: [.33, 0, 0], maoE: [.3, 0, 0], ombroD: [-.03, .13, 0], bracoD: [-.19, 0, 0], antebracoD: [-.33, 0, 0], maoD: [-.3, 0, 0],
  coxaE: [.11, -.04, 0], canelaE: [0, -.5, 0], peE: [0, -.5, 0], dedosE: [0, -.07, .17], coxaD: [-.11, -.04, 0], canelaD: [0, -.5, 0], peD: [0, -.5, 0], dedosD: [0, -.07, .17] };
const [saida, arquivo, a = '0', b = '999', n = '30'] = process.argv.slice(2);
const f = await abrir(arquivo), t0 = +a, t1 = Math.min(+b, f.duracao - 0.02), N = +n, COL = 10, L = 150, A = 170, esc = 62;
let svg = '';
for (let k = 0; k < N; k++) {
  const t = t0 + (t1 - t0) * k / (N - 1), s = f.ler(t), P = [], x0 = (k % COL) * L, y0 = Math.floor(k / COL) * A;
  OSSOS.forEach(([o, pai]) => P.push(pai < 0 ? s.quadril.clone() : P[pai].clone().add(new T.Vector3(...CORPO[o]).applyQuaternion(s.D[pai]))));
  const g = Math.atan2(...(() => { const v = new T.Vector3(0, 0, 1).applyQuaternion(s.D[0]); return [v.x, v.z]; })());
  const vista = (cx, ang) => OSSOS.forEach(([o, pai], i) => { if (pai < 0) return; const pr = (p) => { const d = p.clone().sub(s.quadril), x = d.x * Math.cos(ang) - d.z * Math.sin(ang); return [x0 + cx + x * esc, y0 + A - 18 - p.y * esc]; }; const [u, v] = [pr(P[pai]), pr(P[i])]; svg += `<line x1="${u[0]}" y1="${u[1]}" x2="${v[0]}" y2="${v[1]}" stroke="${o.endsWith('D') ? '#d33' : o.endsWith('E') ? '#26c' : '#222'}" stroke-width="2.6"/>`; });
  vista(L * 0.27, g + Math.PI / 2); vista(L * 0.75, g);
  svg += `<text x="${x0 + 4}" y="${y0 + 13}" font-size="12" font-family="Arial">${t.toFixed(2)}s  ${s.quadril.x.toFixed(1)},${s.quadril.z.toFixed(1)}</text><line x1="${x0}" x2="${x0 + L}" y1="${y0 + A - 18}" y2="${y0 + A - 18}" stroke="#999"/>`;
}
const w = COL * L, h = Math.ceil(N / COL) * A;
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#eee"/>${svg}</svg>`)).jpeg({ quality: 85 }).toFile(saida);
console.log(arquivo.split('/').pop(), f.duracao.toFixed(2));
