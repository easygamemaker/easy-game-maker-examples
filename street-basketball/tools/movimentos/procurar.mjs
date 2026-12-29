/** Procura o melhor ciclo em várias capturas. Uso: node procurar.mjs min max velMin velMax arquivo... */
import { abrir, OSSOS, T } from './fonte.mjs';
const [min, max, v0, v1, ...arq] = process.argv.slice(2); const Y = new T.Vector3(0, 1, 0);
const rumo = (q) => { const v = new T.Vector3(0, 0, 1).applyQuaternion(q); return Math.atan2(v.x, v.z); };
const ang = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.dot(b)))) * 57.3;
for (const f of arq) { const c = abrir(f), q = []; for (let t = 0.02; t < Math.min(c.duracao, 14); t += 1 / 30) q.push(c.ler(t));
  q.forEach((a) => { const g = new T.Quaternion().setFromAxisAngle(Y, -rumo(a.D[0])); a.L = a.D.map((d) => g.clone().multiply(d)); });
  const r = [];
  for (let i = 0; i < q.length; i++) for (let n = Math.round(min * 30); n <= max * 30 && i + n < q.length; n++) { const j = i + n; const d = q[j].quadril.clone().sub(q[i].quadril).setY(0); const v = d.length() * 30 / n;
    if (v < +v0 || v > +v1) continue; let e = 0, pior = 0; for (let b = 0; b < OSSOS.length; b++) { const x = ang(q[i].L[b], q[j].L[b]); e += x; pior = Math.max(pior, x); }
    const dir = (Math.atan2(d.x, d.z) - rumo(q[i].D[0])) * 57.3; r.push([e / 22, pior, i / 30, n / 30, v, ((dir + 540) % 360) - 180, (rumo(q[j].D[0]) - rumo(q[i].D[0])) * 57.3]); }
  r.sort((a, b) => a[0] - b[0]); if (r[0]) console.log(f.split('/').pop(), r.slice(0, 2).map((x) => x.map((v) => v.toFixed(2)).join(' ')).join(' | ')); }
