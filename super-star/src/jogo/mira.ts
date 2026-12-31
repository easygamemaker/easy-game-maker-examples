/** Falta direta e pênalti: mira no gol, efeito, corrida até a bola, tempo do toque e barreira. Hot path: mutates in place for per-frame speed. */
import { BOLA, criarBola, mirar, voar, type Bola, type Saida } from './bola.ts';
import { CAMPO, DT, GOL, limitar, outro, sino, suave } from './campo.ts';
import { ativos } from './chutes.ts';
import { distancia, gesticular } from './corpo.ts';
import type { Atleta, Efeito, Mira, Parada, Partida, Pedido } from './tipos.ts';

export const EFEITOS: readonly Efeito[] = ['esquerda', 'direita', 'forte', 'rasteira'];
export const NOME_EFEITO: Readonly<Record<Efeito, string>> = { esquerda: 'Curva para a esquerda', direita: 'Curva para a direita', forte: 'Chute forte e reto', rasteira: 'Rasteira, por baixo da barreira' };
/** Metros até onde a mira passeia, e a que velocidade. */
const BORDA = { z: GOL.meia + 1.1, baixo: 0.2, alto: GOL.alto + 0.6 }, PASSEIO = { z: 4.2, y: 2 };
/** Segundos da corrida até a bola e a distância percorrida. */
export const CORRIDA_FALTA = 0.85;
const LONGE = 34;

/** Cobrança que vale mirar no gol: todo pênalti e a falta direta ao alcance de um chute. */
export const direta = (m: Partida, q: Parada): boolean => q.tipo === 'penalti' || (q.tipo === 'falta' && !q.indireta && Math.hypot(m.sentido[q.time] * CAMPO.meioX - q.x, q.z) < LONGE);
/** Começa no canto que a barreira deixa aberto, com a curva que sai por fora dela. */
export function criarMira(m: Partida, q: Parada): Mira {
  if (q.tipo === 'penalti') return { z: 0, y: 1, efeito: 'forte' };
  const perto = Math.sign(q.z || 1); return { z: perto * (GOL.meia - 0.7), y: 1.9, efeito: perto * m.sentido[q.time] > 0 ? 'esquerda' : 'direita' };
}
/** A direção vem no referencial do campo; a câmera olha da bola para o gol. */
export function moverMira(m: Partida, q: Parada, mx: number, mz: number): void {
  const a = q.mira!, s = m.sentido[q.time], r = Math.atan2(s * CAMPO.meioX - q.x, -q.z), lado = -mx * Math.cos(r) + mz * Math.sin(r), sobe = mx * Math.sin(r) + mz * Math.cos(r);
  a.z = limitar(a.z + (Math.abs(lado) > 0.2 ? lado : 0) * s * PASSEIO.z * DT, -BORDA.z, BORDA.z); a.y = limitar(a.y + (Math.abs(sobe) > 0.2 ? sobe : 0) * PASSEIO.y * DT, BORDA.baixo, BORDA.alto);
}
export const trocarEfeito = (a: Mira): void => { a.efeito = EFEITOS[(EFEITOS.indexOf(a.efeito) + 1) % EFEITOS.length]!; };

const VEL: Readonly<Record<Efeito, readonly [number, number]>> = { esquerda: [18.5, 9], direita: [18.5, 9], forte: [21, 11], rasteira: [19, 9] };
const CURVA = 58;
/** A batida perfeita para a mira: sem erro nenhum. */
export function batidaIdeal(m: Partida, b: Bola, time: number, a: Mira, forca: number, penalti: boolean): Saida {
  const s = m.sentido[time]!, f = limitar(forca, 0, 1), [v0, v1] = penalti ? [17, 13] : VEL[a.efeito], giro = penalti ? 0 : a.efeito === 'esquerda' ? CURVA : a.efeito === 'direita' ? -CURVA : 0;
  // A rasteira sai rente à grama, para caber embaixo de quem salta.
  if (!penalti && a.efeito === 'rasteira') { const dx = s * CAMPO.meioX - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz) || 1, v = v0 + f * v1; return { vx: (dx / d) * v, vz: (dz / d) * v, vy: 0.4, giro: 0, t: d / v }; }
  return mirar(b, s * CAMPO.meioX, a.y, a.z, v0 + f * v1, giro);
}
/** Quanto o segundo toque ajuda ou atrapalha: 0,35 no instante certo, 1 sem tentar, 2,2 muito fora. */
/** O instante certo fica um pouco antes do contato, porque depois dele a bola já saiu. */
export const NA_HORA = 0.055;
export function ajuste(toque: number | null): number { if (toque === null) return 1; const d = Math.abs(toque - NA_HORA); return d < 0.07 ? 0.35 : d < 0.16 ? 0.75 : 2.2; }
export function calcularCobranca(m: Partida, p: Atleta, q: Pedido, parada: Parada): { saida: Saida; receptor: number } {
  const a = parada.mira!, b = m.bola, penalti = parada.tipo === 'penalti', d = Math.hypot(m.sentido[p.time] * CAMPO.meioX - b.x, b.z);
  const erro = (penalti ? 0.8 : 0.12 + d * 0.022) * (1.5 - p.at.chute * 0.8) * (0.8 + q.forca * 0.5) * ajuste(parada.toque), passou = Math.max(0, q.forca - 0.9) * 7;
  return { saida: batidaIdeal(m, b, p.time, { ...a, z: a.z + sino(m.sorte) * erro, y: Math.max(0.12, a.y + passou + sino(m.sorte) * erro * 0.6) }, q.forca, penalti), receptor: -1 };
}
/** Pontos do caminho da bola, para o desenho na grama e no ar. */
const guia = criarBola();
export function caminho(b: Bola, s: Saida, sai: Float32Array): void {
  Object.assign(guia, b, { vx: s.vx, vy: s.vy, vz: s.vz, giro: s.giro }); const n = sai.length / 3; for (let i = 0; i < n; i++) { sai[i * 3] = guia.x; sai[i * 3 + 1] = Math.max(BOLA.r, guia.y); sai[i * 3 + 2] = guia.z; voar(guia, 1 / 60); }
}

/** Corrida até a bola: começa parado e chega embalado no lugar da batida. */
export function correrParaBola(q: Parada, p: Atleta): boolean {
  const c = q.corrida!; c.t += DT; const u = limitar(c.t / CORRIDA_FALTA, 0, 1), k = u * u * (1.6 - 0.6 * u), x = c.de.x + (c.para.x - c.de.x) * k, z = c.de.z + (c.para.z - c.de.z) * k;
  p.vx = (x - p.x) / DT; p.vz = (z - p.z) / DT; p.x = x; p.z = z; p.rumo = c.rumo[0] + (c.rumo[1] - c.rumo[0]) * suave(u); return u >= 1;
}

/** Quem está na barreira salta junto com a batida. */
export function saltarBarreira(m: Partida): void {
  for (const id of m.barreira) { const p = m.atletas[id]!; if (p.expulso) continue; const g = gesticular(p, 'cabeceio'), chega = distancia(p, m.bola) / 24; g.feito = true; g.chave = limitar(chega + (m.sorte() - 0.5) * 0.08, 0.24, 0.5); g.dur = g.chave + 0.6; g.sobe = 0.3 + m.sorte() * 0.12; p.vx = p.vz = 0; }
}
const ALTURA = 1.86;
/** A bola que encontra um corpo da barreira desvia. Passa por cima, pelos lados ou por baixo dos pés. */
export function baterNaBarreira(m: Partida): Atleta | null {
  if (!m.barreira.length || !m.tiro) return null; const b = m.bola;
  for (const id of m.barreira) {
    const p = m.atletas[id]!; if (p.expulso || p.time === m.tiro.time || Math.hypot(p.x - b.x, p.z - b.z) > 0.42) continue;
    const g = p.gesto, u = g?.nome === 'cabeceio' ? (g.t - g.chave) / 0.3 : 9, pes = g && Math.abs(u) < 1 ? g.sobe * (1 - u * u) : 0; if (b.y + BOLA.r * 0.5 < pes || b.y - BOLA.r * 0.5 > pes + ALTURA) continue;
    return p;
  }
  return null;
}
/** Um passo da barreira durante o voo; ela se desfaz quando a bola passa. */
export function passoBarreira(m: Partida): Atleta | null {
  if (!m.barreira.length || m.fase === 'cobranca') return null; const p = baterNaBarreira(m);
  if (p || !m.tiro || m.tiro.t > 1.2) m.barreira = []; if (!p) return null;
  const b = m.bola, a = sino(m.sorte) * 0.9, k = 0.22 + m.sorte() * 0.2, c = Math.cos(a), n = Math.sin(a), vx = -b.vx, vz = -b.vz; b.vx = (vx * c - vz * n) * k; b.vz = (vz * c + vx * n) * k; b.vy = m.sorte() * 4; b.giro = 0; p.livre = 0.35; m.ultimo = p; m.tiro = null; m.receptor = -1; m.prevT = 0; m.impedidos = [];
  return p;
}

/** O goleiro escolhe um lado antes de ver: quem joga aponta, os outros arriscam. Zero fica no meio e reage; dois chega até o cantinho. */
export function palpite(m: Partida, contra: number, ladoDaBola: number): number {
  const t = outro(contra as 0 | 1); if (m.humano.time === t) return m.humano.lado * 2; const r = m.sorte(); return r < 0.12 ? Math.sign(ladoDaBola) * 2 : r < 0.46 ? Math.sign(ladoDaBola) : r < 0.88 ? -Math.sign(ladoDaBola) : 0;
}
/** Os homens da barreira, do lado do gol mais perto da bola. */
export const daBarreira = (m: Partida, q: Parada, n: number): Atleta[] => ativos(m, outro(q.time)).filter((p) => !p.goleiro && p.papel >= 5).slice(0, n);
