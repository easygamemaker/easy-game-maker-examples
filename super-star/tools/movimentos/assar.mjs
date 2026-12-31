/** Converte as capturas em public/mov/movimentos.bin. Uso: node assar.mjs [pasta das capturas] */
import fs from 'node:fs';
import path from 'node:path';
import { abrir, OSSOS, T } from './fonte.mjs';
import { CATALOGO, PRONTOS } from './catalogo.mjs';

const QPS = 30, FINO = 60, ESC = 4096;
const raiz = process.argv[2] ?? path.resolve(import.meta.dirname, '../.cache/capturas');
const Y = new T.Vector3(0, 1, 0);
const achar = (de) => {
  const [pasta, nome] = [path.join(raiz, path.dirname(de)), path.basename(de)];
  const f = fs.readdirSync(pasta).find((x) => x.startsWith(nome + '.') || x.startsWith(nome + '_'));
  if (!f) throw new Error(`Captura ausente: ${de}`);
  return path.join(pasta, f);
};
const rumoDe = (q) => { const v = new T.Vector3(0, 0, 1).applyQuaternion(q); return Math.atan2(v.x, v.z); };
const difAng = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const ang = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.dot(b))));

/** Suaviza uma série por média gaussiana, com `s` em quadros. */
function suave(v, s) {
  const r = Math.ceil(s * 3);
  return v.map((_, i) => { let a = 0, p = 0; for (let k = -r; k <= r; k++) { const j = Math.min(v.length - 1, Math.max(0, i + k)); const w = Math.exp(-k * k / (2 * s * s)); a += v[j] * w; p += w; } return a / p; });
}

function contato(q, chao) {
  // Pé apoiado: calcanhar ou ponta quase parados e perto do chão.
  return [0, 1].map((s) => q.map((f, i) => {
    const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], dt = (Math.min(q.length - 1, i + 1) - Math.max(0, i - 1)) / FINO;
    return ['calcanhar', 'dedos'].some((k) => {
      const v = b.pes[s][k].distanceTo(a.pes[s][k]) / dt;
      return v < 0.75 && f.pes[s][k].y - chao[k] < 0.09;
    });
  }));
}

function melhorCiclo(q, [min, max], parado) {
  let melhor = null;
  const lados = q.map((f) => f.D);
  for (let i = 1; i < q.length - min * FINO - 1; i++) for (let n = Math.round(min * FINO); n <= max * FINO && i + n < q.length - 1; n++) {
    const j = i + n; let e = 0;
    const gi = new T.Quaternion().setFromAxisAngle(Y, -rumoDe(q[i].D[0])), gj = new T.Quaternion().setFromAxisAngle(Y, -rumoDe(q[j].D[0]));
    for (let b = 0; b < OSSOS.length; b++) {
      const peso = b >= 14 ? 1.6 : 1;
      e += peso * ang(gi.clone().multiply(lados[i][b]), gj.clone().multiply(lados[j][b]));
      // Mesma pose com velocidade diferente ainda dá tranco: compara também o quadro seguinte.
      if (b % 3 === 1) e += peso * ang(gi.clone().multiply(lados[i + 1][b]), gj.clone().multiply(lados[j + 1][b]));
    }
    e += 6 * Math.abs(q[i].quadril.y - q[j].quadril.y);
    // Parado de verdade: os dois pés têm de voltar ao mesmo lugar.
    if (parado) for (const s of [0, 1]) e += 30 * q[i].pes[s].calcanhar.distanceTo(q[j].pes[s].calcanhar);
    if (!melhor || e < melhor.e) melhor = { e, i, j };
  }
  return melhor;
}

async function assar(c) {
  const f = await abrir(achar(c.de));
  const [t0, t1] = c.inteiro ? [0, f.duracao] : [c.trecho[0], Math.min(c.trecho[1], f.duracao - 0.02)];
  let q = []; for (let t = t0; t <= t1 + 1e-6; t += (c.ritmo ?? 1) / FINO) q.push(f.ler(t));
  // Chão da captura inteira, não do trecho: um trecho no ar não tem pé no chão.
  const am = []; for (let t = 0.05; t < f.duracao; t += Math.max(0.05, f.duracao / 80)) am.push(f.ler(t));
  const chao = {}; for (const k of ['calcanhar', 'dedos']) { const h = am.flatMap((a) => a.pes.map((p) => p[k].y)).sort((a, b) => a - b); chao[k] = h[Math.floor(h.length * 0.06)]; }
  const info = { nome: c.nome };
  if (c.inteiro) info.ciclo = true; else if (c.ciclo) { const m = melhorCiclo(q, c.ciclo, c.parado); q = q.slice(m.i, m.j + 1); info.ciclo = true; info.erro = +(m.e / OSSOS.length * 57.3).toFixed(1); }
  const n = q.length, ch = c.chave ? Math.round(((c.chave - t0) / (c.ritmo ?? 1)) * FINO) : 0;
  const px = q.map((a) => a.quadril.x), pz = q.map((a) => a.quadril.z);
  let rumo;
  if (c.inteiro && !c.frente) rumo = Math.atan2(px[n - 1] - px[0], pz[n - 1] - pz[0]);
  else if (c.ciclo) { let sx = 0, sz = 0; q.forEach((a) => { const r = rumoDe(a.D[0]); sx += Math.sin(r); sz += Math.cos(r); }); rumo = Math.atan2(sx, sz); }
  else if (c.frente === 'viagem') rumo = Math.atan2(px[ch] - px[0], pz[ch] - pz[0]);
  else rumo = rumoDe(q[ch].D[0]);
  const gira = new T.Quaternion().setFromAxisAngle(Y, -rumo);
  const ped = contato(q, chao);
  const orig = q[0].quadril.clone();
  q.forEach((a) => {
    a.D = a.D.map((d) => gira.clone().multiply(d)); a.p = a.quadril.clone().sub(orig).setY(0).applyQuaternion(gira);
    a.y = a.quadril.y - chao.calcanhar;
  });
  // Troca esquerda por direita: a bandeja canhota vira a base da enterrada com a mão direita.
  if (c.espelha) {
    const par = OSSOS.map(([o]) => OSSOS.findIndex(([m]) => m === (o.endsWith('E') ? o.slice(0, -1) + 'D' : o.endsWith('D') ? o.slice(0, -1) + 'E' : o)));
    q.forEach((a) => { a.D = par.map((k) => new T.Quaternion(a.D[k].x, -a.D[k].y, -a.D[k].z, a.D[k].w)); a.p.x = -a.p.x; }); ped.reverse();
  }
  if (c.cai) q.forEach((a, i) => { a.y = Math.min(a.y, Math.max(0.17, 1.02 - 4.6 * Math.max(0, i / FINO - c.cai) ** 2)); });
  if (c.ergue) q.forEach((a) => { const reto = new T.Quaternion().setFromAxisAngle(Y, rumoDe(a.D[3])); a.D[4].slerp(reto, c.ergue * 0.7); a.D[5].slerp(reto, c.ergue); });
  if (c.baixa) {
    const ref = q.reduce((m, a) => (Math.abs(a.maos[1].y - 1.02) < Math.abs(m.maos[1].y - 1.02) ? a : m)).D.map((d) => d.clone());
    q.forEach((a) => { for (const b of [11, 12, 13]) a.D[b].slerp(ref[b], c.baixa); });
  }
  let rx, rz;
  if (c.ciclo) {
    const fim = q[n - 1].p; info.vel = [+(fim.x / ((n - 1) / FINO)).toFixed(3), +(fim.z / ((n - 1) / FINO)).toFixed(3)];
    if (c.parado) info.vel = [0, 0];
    rx = q.map((_, i) => fim.x * i / (n - 1)); rz = q.map((_, i) => fim.z * i / (n - 1));
    // O resto do desencaixe é espalhado pelo ciclo inteiro, para a emenda não dar tranco.
    const conserta = q[0].D.map((d, b) => q[n - 1].D[b].clone().invert().multiply(d)); const dy = q[0].y - q[n - 1].y;
    const base = q[0].D.map((d) => d.clone());
    q.forEach((a, i) => { a.D = a.D.map((d, b) => d.multiply(new T.Quaternion().slerp(conserta[b], i / (n - 1)))); a.y += dy * i / (n - 1); }); void base;
    const mx = q.reduce((s, a, i) => s + a.p.x - rx[i], 0) / n, mz = q.reduce((s, a, i) => s + a.p.z - rz[i], 0) / n;
    q.forEach((a, i) => { a.h = [a.p.x - rx[i] - mx, a.y, a.p.z - rz[i] - mz]; }); rx = rx.map(() => 0); rz = rz.map(() => 0);
  } else {
    rx = suave(q.map((a) => a.p.x), 5); rz = suave(q.map((a) => a.p.z), 5);
    q.forEach((a, i) => { a.h = [a.p.x - rx[i], a.y, a.p.z - rz[i]]; });
    const x0 = rx[0], z0 = rz[0]; rx = rx.map((v) => v - x0); rz = rz.map((v) => v - z0);
    info.chave = +(ch / FINO).toFixed(3);
    // Saída e volta ao chão em torno do ponto mais alto.
    let topo = 0; q.forEach((a, i) => { if (a.y > q[topo].y) topo = i; });
    const ar = (i) => !ped[0][i] && !ped[1][i];
    if (ar(topo)) { let a = topo, b = topo; while (a > 0 && ar(a - 1)) a--; while (b < n - 1 && ar(b + 1)) b++; info.ar = [+(a / FINO).toFixed(3), +(topo / FINO).toFixed(3), +(b / FINO).toFixed(3)]; info.salto = +(q[topo].y - q[a].y).toFixed(3); }
  }
  if (c.ciclo && !c.parado) {
    // Todo ciclo começa quando o pé esquerdo toca o chão: é o que deixa misturar trote com corrida.
    const m = n - 1; let ini = 0;
    for (let i = 0; i < m; i++) if (ped[0][i] && !ped[0][(i + m - 1) % m]) { let k = 0; while (k < 6 && ped[0][(i + k) % m]) k++; if (k >= 6 || n < 30) { ini = i; break; } }
    const roda = (v) => { const r = []; for (let i = 0; i <= m; i++) r.push(v[(i + ini) % m]); return r; };
    q = roda(q); ped[0] = roda(ped[0]); ped[1] = roda(ped[1]);
  }
  if (c.bola) {
    // A mão empurra a bola para baixo e para; quando volta a subir, a bola já chegou.
    const m = n - 1, y = q.slice(0, m).map((a) => a.maos[1].y - a.quadril.y + a.y), v = y.map((_, i) => (y[(i + 2) % m] - y[(i + m - 2) % m]) * 15);
    let d = 0, u = 0; v.forEach((x, i) => { if (x < v[d]) d = i; if (x > v[u]) u = i; });
    let a = d; while (v[a % m] < v[d] * 0.35) a++;
    let b = u; while (v[(b + m) % m] > v[u] * 0.45) b--;
    a %= m; b = ((b % m) + m) % m; let livre = ((b - a + m) % m) / 60; if (livre < 0.26) { livre = 0.26; }
    info.solta = +(a / m).toFixed(4); info.livre = +(livre).toFixed(3);
  }
  if (c.chave) { const a = q[ch], d = (v) => v.map((x) => +x.toFixed(3)), g = (k) => { const m = a.maos[c.espelha ? 1 - k : k].clone().sub(orig).setY(0).applyQuaternion(gira); if (c.espelha) m.x = -m.x; return d([m.x - rx[ch], a.maos[c.espelha ? 1 - k : k].y - chao.calcanhar, m.z - rz[ch]]); }; info.maoD = g(1); info.maoE = g(0);
    const pe = (k) => { const m = a.pes[c.espelha ? 1 - k : k].dedos.clone().sub(orig).setY(0).applyQuaternion(gira); if (c.espelha) m.x = -m.x; return d([m.x - rx[ch], m.z - rz[ch]]); }; info.peE = pe(0); info.peD = pe(1); }
  if (c.toques) info.toques = c.toques.map(([t, s]) => [+((t - t0) / (c.ritmo ?? 1)).toFixed(3), c.espelha ? 1 - s : s]);
  if (c.bola) { info.bola = c.bola; if (process.env.MAO) console.log(c.nome, q.filter((_, i) => i % 2 === 0).map((a) => (a.maos[1].y * 100).toFixed(0)).join(' ')); }
  // Regrava a 30 por segundo, com o número de quadros ajustado para o ciclo fechar exato.
  const dur = (n - 1) / FINO, N = Math.max(2, Math.round(dur * QPS)); info.dur = +dur.toFixed(4); info.n = N + 1;
  const dados = [];
  let ant = null;
  for (let k = 0; k <= N; k++) {
    const x = k * (n - 1) / N, i = Math.min(n - 2, Math.floor(x)), u = x - i, a = q[i], b = q[i + 1];
    const mundo = a.D.map((d, o) => d.clone().slerp(b.D[o], u));
    const local = mundo.map((d, o) => (OSSOS[o][1] < 0 ? d : mundo[OSSOS[o][1]].clone().invert().multiply(d)));
    local.forEach((d, o) => { if (ant && ant[o].dot(d) < 0) d.set(-d.x, -d.y, -d.z, -d.w); for (const v of d.toArray()) dados.push(Math.round(Math.max(-1, Math.min(1, v)) * 32767)); });
    ant = local;
    const m = (p, r) => p + (r - p) * u;
    for (const v of [m(a.h[0], b.h[0]), m(a.h[1], b.h[1]), m(a.h[2], b.h[2]), m(rx[i], rx[i + 1]), m(rz[i], rz[i + 1])]) dados.push(Math.round(v * ESC));
    const ii = Math.round(x); dados.push((ped[0][ii] ? 1 : 0) | (ped[1][ii] ? 2 : 0));
  }
  return { info, dados };
}

const partes = [];
for (const c of CATALOGO) if (!process.env.SO || process.env.SO.split(',').includes(c.nome)) { const r = await assar(c); console.log(JSON.stringify(r.info)); partes.push(r); }
if (!process.env.SO && fs.existsSync(PRONTOS.arquivo)) {
  const b = fs.readFileSync(PRONTOS.arquivo), tam = b.readUInt32LE(0), cab = JSON.parse(b.subarray(4, 4 + tam)), corpo = b.subarray(4 + tam), passo = OSSOS.length * 4 + 6;
  for (const nome of PRONTOS.nomes) { const { ini, ...info } = cab.clipes.find((k) => k.nome === nome), dados = []; for (let i = 0; i < info.n * passo; i++) dados.push(corpo.readInt16LE((ini + i) * 2)); partes.push({ info, dados }); }
}
let ini = 0; for (const p of partes) { p.info.ini = ini; ini += p.dados.length; }
const cab = Buffer.from(JSON.stringify({ qps: QPS, passo: OSSOS.length * 4 + 6, escala: ESC, clipes: partes.map((p) => p.info) }));
const resto = (4 - (cab.length % 4)) % 4; const cabeca = Buffer.concat([cab, Buffer.alloc(resto, 32)]);
const tam = Buffer.alloc(4); tam.writeUInt32LE(cabeca.length);
const corpo = Buffer.from(Int16Array.from(partes.flatMap((p) => p.dados)).buffer);
const sai = path.resolve(import.meta.dirname, '../../public/mov/movimentos.bin');
fs.writeFileSync(sai, Buffer.concat([tam, cabeca, corpo])); console.log((fs.statSync(sai).size / 1024).toFixed(0), 'KB');
// O que as regras precisam saber de cada gesto, sem carregar as poses: tempos e caminho do corpo.
const tempos = Object.fromEntries(partes.filter((p) => !p.info.ciclo).map(({ info: i, dados: d }) => {
  const passo = OSSOS.length * 4 + 6; const caminho = [], alto = [];
  for (let k = 0; k < i.n; k += 3) alto.push(+(d[k * passo + 89] / ESC).toFixed(3)), caminho.push([+(d[k * passo + 91] / ESC).toFixed(3), +(d[k * passo + 92] / ESC).toFixed(3)]);
  return [i.nome, { dur: i.dur, chave: i.chave, ar: i.ar, salto: i.salto, maoD: i.maoD, maoE: i.maoE, peE: i.peE, peD: i.peD, caminho, ...(i.ar ? { alto } : {}) }];
}));
if (!process.env.SO) fs.writeFileSync(path.resolve(import.meta.dirname, '../../src/jogo/tempos.json'), JSON.stringify(tempos));
void difAng;
