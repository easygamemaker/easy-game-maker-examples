/** A partida inteira, um passo por vez. Hot path: mutates in place for per-frame speed. */
import { criarBola, passoBola, prever, PREVE } from './bola.ts';
import { CAMPO, criarSorte, DT, giroCurto, limitar, type Time } from './campo.ts';
import { moverAtleta, separar } from './corpo.ts';
import { passoFesta } from './festa.ts';
import { criarGesto } from './gestos.ts';
import { passoFaltas } from './faltas.ts';
import { passoGoleiro } from './goleiro.ts';
import { levarNaMao, passoCobranca, preparar } from './paradas.ts';
import { passoBarreira } from './mira.ts';
import { avisar, passoPosse } from './posse.ts';
import { conferirSaida, criarParada } from './regras.ts';
import { comecarDisputa, passoDisputa } from './disputa.ts';
import { interceptar, passoIA } from '../ia/time.ts';
import type { Acao, Atleta, Atributos, Dificuldade, Numeros, Partida, Pedido } from './tipos.ts';

export const DIFICULDADES: readonly Dificuldade[] = [
  { nome: 'Fácil', reacao: 0.31, pensa: 0.6, erro: 2, pressao: 0.32, vel: 0.87 },
  { nome: 'Normal', reacao: 0.24, pensa: 0.36, erro: 1.35, pressao: 0.6, vel: 0.94 },
  { nome: 'Difícil', reacao: 0.175, pensa: 0.18, erro: 0.8, pressao: 1, vel: 1 },
  { nome: 'Craque', reacao: 0.14, pensa: 0.12, erro: 0.6, pressao: 1.25, vel: 1.03 },
];
/** Nível dos companheiros de quem joga, seja qual for a dificuldade. */
const COMPANHEIROS = 2;
export interface Escalado { nome: string; num: number; at: Atributos }
export interface Opcoes { semente?: number; duracao?: number; humano?: Time | null; dificuldade?: number; dificuldades?: [number, number]; times: [readonly Escalado[], readonly Escalado[]]; formas?: [number, number]; /** Gols da ida, quando o jogo não pode acabar empatado. */ decide?: readonly [number, number] }
/** Entrada de quem joga, já no referencial do campo. */
export interface Entrada { mx: number; mz: number; corre: boolean; troca: boolean; goleiro: boolean; pedido: { acao: Acao; forca: number } | null; /** Apertou o chute agora: vale como segundo toque na cobrança. */ toque?: boolean }
export const SEM_ENTRADA: Entrada = { mx: 0, mz: 0, corre: false, troca: false, goleiro: false, pedido: null };

const zerados = (): Numeros => ({ chutes: 0, noGol: 0, posse: 0, passes: 0, certos: 0, faltas: 0, defesas: 0, escanteios: 0, impedimentos: 0 });
export function criarPartida(o: Opcoes): Partida {
  const dif = (i: number): Dificuldade => DIFICULDADES[limitar(i, 0, DIFICULDADES.length - 1)]!, nivel = o.dificuldade ?? 1, d = o.dificuldades ?? [o.humano === 0 ? COMPANHEIROS : nivel, o.humano === 1 ? COMPANHEIROS : nivel];
  const atletas = o.times.flatMap((l, time) => l.slice(0, 11).map((e, papel): Atleta => ({ id: time * 11 + papel, time: time as Time, papel, num: e.num, nome: e.nome, goleiro: papel === 0, at: e.at, x: 0, z: 0, vx: 0, vz: 0, rumo: 0, energia: 1, cmd: { mx: 0, mz: 0, corre: false, encara: true }, pedido: null, gesto: null, livre: 0, toque: 0, desdeToque: 1, rumoToque: 0, dribla: 0, amarelos: 0, expulso: false, pensa: 0, faltas: 0 })));
  const m: Partida = { atletas, bola: criarBola(), dono: null, ultimo: null, naMao: null, maoT: 0, receptor: -1, placar: [0, 0], fase: 'cobranca', faseT: 0, parada: criarParada('saida', 0, 0, 0), relogio: 0, duracao: o.duracao ?? 180, metade: 1, sentido: [1, -1], humano: { time: o.humano ?? null, sel: 9, troca: 0, lado: 0 }, dif: [dif(d[0]), dif(d[1])], sorte: criarSorte(o.semente ?? 1), prev: new Float32Array(PREVE.n * 3), prevT: 0, impedidos: [], tiro: null, vantagem: null, barreira: [], palpite: null, eventos: [], numeros: [zerados(), zerados()], tempo: 0, arbitro: { x: 0, z: -12, vx: 0, vz: 0, rumo: 0, gesto: null }, decide: o.decide ?? null, disputa: null, autor: -1, ultimoPasse: null, forma: o.formas ?? [0, 0], quadro: 0 };
  preparar(m); return m;
}
/** Cada tempo da prorrogação tem um terço do tempo normal: 15 minutos no placar. */
export const duracaoDoTempo = (m: Partida): number => (m.metade > 2 ? m.duracao / 3 : m.duracao);
const COMECA = [0, 0, 45, 90, 105];
/** Minuto mostrado no placar, de 0 a 120. */
export const minuto = (m: Partida): number => { const n = m.metade > 2 ? 15 : 45; return Math.min(COMECA[m.metade]! + n + 9, COMECA[m.metade]! + (m.relogio / duracaoDoTempo(m)) * n); };
export const empatado = (m: Partida): boolean => !!m.decide && m.placar[0] + m.decide[0] === m.placar[1] + m.decide[1];

/** Volta do intervalo: segundo tempo, prorrogação ou pênaltis. */
export function segundoTempo(m: Partida): void {
  if (m.metade === 4) { comecarDisputa(m); return; }
  m.metade = (m.metade + 1) as 2 | 3 | 4; m.relogio = 0; m.sentido = [-m.sentido[0] as 1 | -1, -m.sentido[1] as 1 | -1]; m.parada = criarParada('saida', m.metade % 2 ? 0 : 1, 0, 0);
  for (const p of m.atletas) p.energia = Math.min(1, p.energia + (m.metade === 2 ? 0.5 : 0.25)); preparar(m);
}

export function trocarSelecao(m: Partida, manual: boolean): void {
  const t = m.humano.time; if (t === null) return; const b = m.bola, s = m.sentido[t]; let melhor = -1, nota = 99;
  for (const p of m.atletas) { if (p.time !== t || p.goleiro || p.expulso || (p.gesto && !manual) || (manual && p.id === m.humano.sel)) continue; const n = m.dono ? Math.hypot(p.x - b.x - m.dono.vx * 0.4, p.z - b.z - m.dono.vz * 0.4) + Math.max(0, (p.x - b.x) * s) * 0.6 : interceptar(m, p).t * 6; if (n < nota) { nota = n; melhor = p.id; } }
  const atual = m.atletas[m.humano.sel]!; if (melhor < 0) return;
  if (!manual && !atual.expulso && !atual.goleiro) { const d = Math.hypot(atual.x - b.x, atual.z - b.z), n = Math.hypot(m.atletas[melhor]!.x - b.x, m.atletas[melhor]!.z - b.z); if (n > d - 3.5) return; }
  m.humano.sel = melhor; m.humano.troca = 0.45;
}
function comandar(m: Partida, e: Entrada): void {
  const t = m.humano.time, q = m.parada; if (t !== null && m.fase === 'cobranca' && q?.tipo === 'penalti' && q.time !== t) m.humano.lado = Math.abs(e.mz) > 0.35 ? Math.sign(e.mz) : 0;
  // Depois do pedido, o mesmo botão marca o tempo da batida.
  if (m.fase === 'cobranca' && q && q.bate !== null) { if (q.time === t && e.toque && q.toque === null) q.toque = q.bate; return; }
  if (t === null || (m.disputa && (m.disputa.vez !== t || m.fase !== 'cobranca'))) return; m.humano.troca -= DT;
  const com = m.dono ?? m.naMao;
  if (m.fase === 'jogo') { if (com?.time === t) m.humano.sel = com.id; else if (m.receptor >= 0 && m.atletas[m.receptor]!.time === t) { if (m.humano.troca <= 0) m.humano.sel = m.receptor; } else if (e.troca) trocarSelecao(m, true); else if (m.humano.troca <= 0) trocarSelecao(m, false); }
  const p = m.atletas[m.humano.sel]!, mexe = Math.hypot(e.mx, e.mz) > 0.15; p.cmd = { mx: e.mx, mz: e.mz, corre: e.corre, encara: com?.time !== t && !e.corre && m.fase === 'jogo' };
  // Na marcação, correr para o portador mira o ponto por onde ele vai passar, do lado do próprio gol.
  if (mexe && m.fase === 'jogo' && m.dono && m.dono.time !== t && !p.goleiro) {
    const o = m.dono, d = Math.hypot(o.x - p.x, o.z - p.z), n = Math.hypot(e.mx, e.mz);
    if (d < 16 && ((o.x - p.x) * e.mx + (o.z - p.z) * e.mz) / ((d || 1) * n) > 0.6) {
      const gx = -m.sentido[t] * CAMPO.meioX - o.x, gd = Math.hypot(gx, o.z) || 1, q = limitar(d / 8, 0, 0.9), f = limitar(d * 0.35, 0.7, 2.2), x = o.x + o.vx * q + (gx / gd) * f - p.x, z = o.z + o.vz * q - (o.z / gd) * f - p.z, l = Math.hypot(x, z) || 1, k = Math.min(1, l / 0.8) * n;
      p.cmd = { ...p.cmd, mx: (x / l) * k, mz: (z / l) * k };
    }
  }
  // Quem vai receber anda até a bola sozinho; a direção apertada só desvia um pouco o caminho.
  if ( m.fase === 'jogo' && p.id === m.receptor && !com) { const i = interceptar(m, p), dx = i.x - p.x, dz = i.z - p.z, d = Math.hypot(dx, dz); if (d > 0.1) { const k = Math.min(1, d), u = mexe ? 0.2 : 0; p.cmd = { mx: (dx / d) * k + e.mx * u, mz: (dz / d) * k + e.mz * u, corre: d > 4, encara: false }; } }
  if (!e.pedido) return; const { acao, forca } = e.pedido, novo: Pedido = { acao, forca, mx: e.mx, mz: e.mz, vale: 1.1 }; p.pedido = novo;
}

/** O árbitro para perto e mostra o cartão de frente para quem fez a falta. */
function mostrarCartao(m: Partida): void { const a = m.arbitro, e = m.eventos.filter((v) => v.nome === 'amarelo' || v.nome === 'vermelho').at(-1)!, p = m.atletas[e.quem]!; a.gesto = criarGesto('cartao'); a.rumo = Math.atan2(p.x - a.x, p.z - a.z); }
function passoArbitro(m: Partida): void {
  const a = m.arbitro, b = m.bola, lado = a.z > b.z ? (b.z > 17 ? -1 : 1) : b.z < -17 ? 1 : -1; if (a.gesto) { a.gesto.t += DT; if (a.gesto.t > a.gesto.dur) a.gesto = null; a.vx = a.vz = 0; return; }
  const x = b.x * 0.86, z = limitar(b.z + lado * 10, -28, 28), dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz), v = d < 2.5 ? 0 : Math.min(6.4, d * 0.9), k = Math.min(1, DT * 4); a.vx += ((dx / (d || 1)) * v - a.vx) * k; a.vz += ((dz / (d || 1)) * v - a.vz) * k; a.x += a.vx * DT; a.z += a.vz * DT;
  const quer = Math.hypot(a.vx, a.vz) > 1 ? Math.atan2(a.vx, a.vz) : Math.atan2(b.x - a.x, b.z - a.z); a.rumo += limitar(giroCurto(a.rumo, quer), -8 * DT, 8 * DT);
}

const ESPERA = { parando: 1.5, gol: 5.2 };
export function passo(m: Partida, e: Entrada = SEM_ENTRADA): void {
  if (m.fase === 'intervalo' || m.fase === 'fim') return;
  m.tempo += DT; m.faseT += DT; m.quadro++; if (m.eventos.length > 40) m.eventos.splice(0, 20);
  if (m.fase === 'jogo') { if (!m.disputa) m.relogio += DT; const com = m.dono ?? m.naMao; if (com) m.numeros[com.time].posse += DT; if (m.tiro) { m.tiro.t += DT; if (m.tiro.t > 4) m.tiro = null; } }
  m.prevT -= DT; if (m.prevT <= 0) { prever(m.bola, m.prev); m.prevT = m.dono ? 0.1 : 0.05; }
  for (const p of m.atletas) if (!p.expulso && !(m.fase === 'jogo' && m.dono === p)) { p.cmd.mx = 0; p.cmd.mz = 0; }
  if (m.fase === 'jogo' && !m.disputa) { passoIA(m, 0); passoIA(m, 1); }
  comandar(m, e); passoFesta(m);
  // Quem cobra o tiro de meta não está defendendo: a mira é de quem joga.
  const cobra = m.fase === 'cobranca' ? m.parada?.cobrador : -1;
  for (const p of m.atletas) if (p.goleiro && !p.expulso && m.fase !== 'gol' && p.id !== cobra && !(m.disputa && p.time === m.disputa.vez)) passoGoleiro(m, p, e.goleiro && m.humano.time === p.time);
  if (m.fase === 'cobranca') passoCobranca(m);
  passoFaltas(m);
  for (const p of m.atletas) if (!p.expulso && !(m.fase === 'cobranca' && p.id === m.parada?.cobrador && !p.gesto)) moverAtleta(m, p);
  if (m.fase !== 'cobranca') separar(m.atletas);
  passoPosse(m); { const p = passoBarreira(m); if (p) avisar(m, 'toque', p.time, p.id, 0.9); }
  if (m.naMao) levarNaMao(m); else if (m.fase !== 'cobranca') { const c = passoBola(m.bola); if (c === 'trave') { avisar(m, 'trave', m.ultimo?.time ?? 0); m.prevT = 0; } else if (c === 'rede' && m.faseT < 1) avisar(m, 'rede', m.ultimo?.time ?? 0); }
  if (m.fase === 'jogo') { conferirSaida(m); if (!m.disputa) terminar(m); }
  if (m.disputa) { passoDisputa(m); passoArbitro(m); return; }
  if ((m.fase === 'parando' && m.faseT > ESPERA.parando + (m.arbitro.gesto ? 1.4 : 0)) || (m.fase === 'gol' && m.faseT > ESPERA.gol)) { if (acabou(m)) encerrar(m); else preparar(m); }
  if (m.fase === 'parando' && !m.arbitro.gesto && m.faseT > 0.5 && m.faseT < 0.5 + DT * 1.5 && m.eventos.some((v) => (v.nome === 'amarelo' || v.nome === 'vermelho') && m.tempo - v.t < 0.7)) mostrarCartao(m);
  passoArbitro(m);
}
const acabou = (m: Partida): boolean => m.relogio >= duracaoDoTempo(m);
/** Ninguém apita com a bola perto do gol: até seis segundos de tolerância. */
function terminar(m: Partida): void { if (!acabou(m)) return; const t = (m.dono ?? m.ultimo)?.time, perigo = t !== undefined && m.bola.x * m.sentido[t] > CAMPO.meioX - 24; if (m.tiro || (perigo && m.relogio < duracaoDoTempo(m) + 6)) return; encerrar(m); }
function encerrar(m: Partida): void { m.dono = null; m.naMao = null; m.parada = null; if (m.metade % 2 || empatado(m)) { m.fase = 'intervalo'; avisar(m, 'intervalo', 0); } else { m.fase = 'fim'; avisar(m, 'fim', 0); } m.faseT = 0; }
