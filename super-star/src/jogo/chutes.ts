/** Passe, lançamento, enfiada e chute: quem recebe, com que força, e quanto a bola desvia. */
import { lancar, mirar, rolar, rolarEm, type Saida } from './bola.ts';
import { aoSegmento, CAMPO, GOL, limitar, outro, sino } from './campo.ts';
import { distancia, frenteDe } from './corpo.ts';
import type { Acao, Atleta, Partida, Pedido } from './tipos.ts';

export const ativos = (m: Partida, time: number): Atleta[] => m.atletas.filter((p) => p.time === time && !p.expulso);
/** De 0 (livre) a 1 (marcador colado). */
export function pressao(m: Partida, p: Atleta): number { let d = 9; for (const q of m.atletas) if (q.time !== p.time && !q.expulso) d = Math.min(d, distancia(p, q)); return limitar((3 - d) / 2.4, 0, 1); }

/** De 0 (alguém corta) a 1 (linha limpa) para uma bola rasteira. */
export function linhaLimpa(m: Partida, p: Atleta, x: number, z: number): number {
  let folga = 9; const d = Math.hypot(x - p.x, z - p.z);
  for (const q of m.atletas) { if (q.time === p.time || q.expulso) continue; const r = aoSegmento(q.x + q.vx * 0.2, q.z + q.vz * 0.2, p.x, p.z, x, z); if (r.f <= 0.02) continue; folga = Math.min(folga, r.d - 0.4 - ((r.f * d) / 15) * 3.4); }
  return limitar(0.5 + folga / 3, 0, 1);
}
/** O companheiro que mais combina com a direção e a força pedidas. */
export function escolherAlvo(m: Partida, p: Atleta, dx: number, dz: number, forca: number, acao: Acao): Atleta | null {
  const l = Math.hypot(dx, dz) || 1, espera = acao === 'passe' ? 7 + forca * 24 : 14 + forca * 32; let melhor: Atleta | null = null, custo = 9;
  for (const q of ativos(m, p.time)) {
    if (q === p) continue;
    const ax = q.x + q.vx * 0.4 - p.x, az = q.z + q.vz * 0.4 - p.z, d = Math.hypot(ax, az); if (d < 2) continue;
    const ang = Math.acos(limitar((ax * dx + az * dz) / (d * l), -1, 1)); if (ang > (q.goleiro ? 0.35 : 1.05)) continue;
    const c = ang * 1.9 + (Math.abs(d - espera) / 30) * 0.75 + (d > 42 ? 0.6 : 0) + (acao === 'passe' ? (1 - linhaLimpa(m, p, ax + p.x, az + p.z)) * 1 : 0); if (c < custo) { custo = c; melhor = q; }
  }
  return melhor;
}

export interface Batida { saida: Saida; receptor: number }
const noCampo = (x: number, z: number): [number, number] => [limitar(x, -CAMPO.meioX + 1, CAMPO.meioX - 1), limitar(z, -CAMPO.meioZ + 1, CAMPO.meioZ - 1)];

export function calcularPasse(m: Partida, p: Atleta, q: Pedido, comErro = true): Batida {
  const f = frenteDe(p), b = m.bola, tem = Math.hypot(q.mx, q.mz) > 0.25, dx = tem ? q.mx : f.x, dz = tem ? q.mz : f.z, l = Math.hypot(dx, dz) || 1, s = m.sentido[p.time];
  const alvo = q.alvo !== undefined ? m.atletas[q.alvo]! : escolherAlvo(m, p, dx, dz, q.forca, q.acao); let saida: Saida;
  if (!alvo) {
    const d = q.acao === 'passe' ? 8 + q.forca * 18 : 16 + q.forca * 30, [x, z] = noCampo(b.x + (dx / l) * d, b.z + (dz / l) * d);
    if (q.acao === 'lancamento') saida = lancar(b, x, z, 0.65); else { const v = rolar(d, 4).v; saida = { vx: (dx / l) * v, vz: (dz / l) * v, vy: 0, giro: 0, t: 1 }; }
  } else if (q.acao === 'lancamento') {
    const area = alvo.x * s > 34 && Math.abs(b.z) > 13 && b.x * s > 24; let x = alvo.x, z = alvo.z, t = 1.2; saida = lancar(b, x, z, 0.6);
    for (let i = 0; i < 3; i++) { [x, z] = noCampo(alvo.x + alvo.vx * t * 0.9 + (area ? 0 : s * 1.5), alvo.z + alvo.vz * t * 0.9); const d = Math.hypot(x - b.x, z - b.z); saida = lancar(b, x, z, area ? 0.42 : d > 32 ? 0.6 : 0.72, area ? 1.75 : 0.3); t = saida.t; }
  } else if (q.acao === 'enfiada') {
    // A bola vai para o espaço à frente do companheiro e chega junto com ele.
    const d0 = 7 + q.forca * 9, [x, z] = noCampo(alvo.x + (s * 0.85 + (dx / l) * 0.3) * d0, alvo.z * 0.94 + (dz / l) * d0 * 0.35 + alvo.vz * 0.5), corre = Math.hypot(x - alvo.x, z - alvo.z) / 6.7 + 0.45, d = Math.hypot(x - b.x, z - b.z);
    const v = limitar(rolarEm(d, corre), rolar(d, 1.5).v, 25); saida = { vx: ((x - b.x) / d) * v, vz: ((z - b.z) / d) * v, vy: 0, giro: 0, t: corre };
  } else {
    let x = alvo.x, z = alvo.z, d = 1, r = { v: 10, t: 0.5 };
    for (let i = 0; i < 3; i++) { [x, z] = noCampo(alvo.x + alvo.vx * r.t * 0.85, alvo.z + alvo.vz * r.t * 0.85); d = Math.hypot(x - b.x, z - b.z) || 1; r = rolar(d, limitar(4.6 + d * 0.16, 5, 9)); }
    const v = Math.min(r.v, 25); saida = { vx: ((x - b.x) / d) * v, vz: ((z - b.z) / d) * v, vy: 0, giro: 0, t: r.t };
  }
  if (comErro) {
    const e = (0.008 + 0.05 * (1 - p.at.passe)) * (1 + pressao(m, p)) * (q.acao === 'lancamento' ? 1.3 : 1) * (m.humano.time === p.time ? 0.7 : m.dif[p.time].erro), a = sino(m.sorte) * e, c = Math.cos(a), n = Math.sin(a), k = 1 + sino(m.sorte) * e * 0.8;
    saida = { ...saida, vx: (saida.vx * c - saida.vz * n) * k, vz: (saida.vz * c + saida.vx * n) * k };
  }
  return { saida, receptor: alvo ? alvo.id : -1 };
}

/** Chute a gol: a direção escolhe o canto, a força escolhe velocidade e altura. */
export function calcularChute(m: Partida, p: Atleta, q: Pedido, bonus = 0): Batida {
  const b = m.bola, s = m.sentido[p.time], gx = s * CAMPO.meioX, d = Math.hypot(gx - b.x, b.z), gk = m.atletas.find((a) => a.goleiro && !a.expulso && a.time === outro(p.time));
  const canto = Math.abs(q.mz) > 0.3 ? Math.sign(q.mz) : gk && Math.abs(gk.z) > 0.25 ? -Math.sign(gk.z) : -Math.sign(b.z) || 1;
  let z = canto * (GOL.meia - 0.42 - 0.45 * (1 - p.at.chute)), y = q.forca < 0.3 ? 0.2 : 0.3 + ((q.forca - 0.3) / 0.6) * 1.75; if (q.forca > 0.95) y += 0.5;
  const f = frenteDe(p), corpo = 1 - limitar((f.x * (gx - p.x) + f.z * -p.z) / (Math.hypot(gx - p.x, p.z) || 1), 0, 1), vel = Math.hypot(p.vx, p.vz) / 8;
  const erro = Math.max(0.25, (0.3 + d * (0.029 + 0.05 * (1 - p.at.chute))) * (1 + 0.7 * pressao(m, p) + 0.8 * corpo + 0.25 * vel + (b.y > 0.5 ? 0.6 : 0)) * (m.humano.time === p.time ? 0.85 : m.dif[p.time].erro) - bonus);
  z += sino(m.sorte) * erro; y = Math.max(0.12, y + sino(m.sorte) * erro * 0.55);
  const curva = d > 14 && q.forca < 0.75 ? -canto * s * 14 : 0;
  return { saida: mirar(b, gx, y, z, 19 + limitar(q.forca, 0, 1) * 12 + p.at.chute * 2, curva), receptor: -1 };
}
/** Chance aproximada de gol de um ponto do campo, sem contar a marcação. */
export function chance(m: Partida, time: number, x: number, z: number): number {
  const gx = m.sentido[time]! * CAMPO.meioX, dx = Math.abs(gx - x) + 0.01, d = Math.hypot(dx, z), abre = Math.abs(Math.atan2(z + GOL.meia, dx) - Math.atan2(z - GOL.meia, dx));
  return limitar(Math.exp(-d / 10.5) * Math.min(1, abre * 1.6), 0, 0.85);
}
