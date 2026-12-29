/** Desenha capturas como boneco de linhas, já na pose comum. Uso: node folha.mjs saida.json arquivo... */
import fs from 'node:fs';
import { abrir, OSSOS, T } from './fonte.mjs';
// Um corpo médio, para conferir a tradução sem depender de atleta nenhum (perna = 1).
export const CORPO = { quadril: [0, 0, 0], coluna1: [0, .12, 0], coluna2: [0, .15, 0], coluna3: [0, .15, 0], pescoco: [0, .2, 0], cabeca: [0, .12, .02],
  ombroE: [.03, .13, 0], bracoE: [.19, 0, 0], antebracoE: [.33, 0, 0], maoE: [.3, 0, 0], ombroD: [-.03, .13, 0], bracoD: [-.19, 0, 0], antebracoD: [-.33, 0, 0], maoD: [-.3, 0, 0],
  coxaE: [.11, -.04, 0], canelaE: [0, -.5, 0], peE: [0, -.5, 0], dedosE: [0, -.07, .17], coxaD: [-.11, -.04, 0], canelaD: [0, -.5, 0], peD: [0, -.5, 0], dedosD: [0, -.07, .17] };
const [saida, ...arquivos] = process.argv.slice(2);
const r = {};
for (const a of arquivos) {
  const f = abrir(a); const N = +(process.env.N || 0) || Math.min(40, Math.max(20, Math.round(f.duracao * 5))); const q = [];
  for (let k = 0; k < N; k++) { const t = 0.04 + k * (f.duracao - 0.05) / (N - 1); const s = f.ler(t); const P = [];
    OSSOS.forEach(([n, pai], i) => P.push(pai < 0 ? s.quadril.clone() : P[pai].clone().add(new T.Vector3(...CORPO[n]).applyQuaternion(s.D[pai]))));
    for (const m of [9, 13]) P.push(P[m].clone().add(new T.Vector3(m === 9 ? .15 : -.15, 0, 0).applyQuaternion(s.D[m])));
    P.push(P[5].clone().add(new T.Vector3(0, .1, .12).applyQuaternion(s.D[5])));
    q.push([+t.toFixed(2), P.map((v) => v.toArray().map((x) => +x.toFixed(3)))]); }
  r[a.split('/').pop()] = q;
}
fs.writeFileSync(saida, JSON.stringify(r));
