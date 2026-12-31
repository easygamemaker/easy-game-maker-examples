/** Impedimento, bola fora, gol e como o jogo para. */
import { BOLA } from './bola.ts';
import { CAMPO, GOL, naArea, outro, type Time } from './campo.ts';
import type { Atleta, NomeEvento, Parada, Partida, TipoParada } from './tipos.ts';

const avisar = (m: Partida, nome: NomeEvento, time: Time, quem = -1, forca = 0): void => { m.eventos.push({ nome, time, quem, forca, t: m.tempo }); };

/** Linha do penúltimo adversário, no sentido do ataque do time. */
export function linhaImpedimento(m: Partida, time: Time): number {
  const s = m.sentido[time]; let a = -99, b = -99;
  for (const p of m.atletas) if (p.time !== time && !p.expulso) { const x = p.x * s; if (x > a) { b = a; a = x; } else if (x > b) b = x; }
  return b;
}
/** Quem do time de `p` está em posição irregular no instante do passe. */
export function impedidosAgora(m: Partida, p: Atleta): number[] {
  const s = m.sentido[p.time], linha = Math.max(linhaImpedimento(m, p.time), m.bola.x * s, 0) + 0.12;
  return m.atletas.filter((q) => q.time === p.time && q !== p && !q.expulso && q.x * s > linha).map((q) => q.id);
}
export function marcarImpedimento(m: Partida, p: Atleta): void {
  m.numeros[p.time].impedimentos++; avisar(m, 'impedimento', p.time, p.id); parar(m, 'falta', outro(p.time), p.x, p.z, true);
}

/** O árbitro apita: a bola ainda corre um instante e depois vem a cobrança. */
export function parar(m: Partida, tipo: TipoParada, time: Time, x: number, z: number, indireta = false): void {
  if (m.fase !== 'jogo') return;
  m.parada = criarParada(tipo, time, x, z, indireta); m.fase = 'parando'; m.faseT = 0; m.vantagem = null; m.dono = null; m.naMao = null; m.impedidos = []; m.receptor = -1; m.tiro = null; m.ultimoPasse = null;
  if (tipo !== 'lateral' && tipo !== 'tiroMeta' && tipo !== 'escanteio') avisar(m, 'apito', time);
}
export const criarParada = (tipo: TipoParada, time: Time, x: number, z: number, indireta = false): Parada => ({ tipo, time, x, z, t: 0, cobrador: -1, indireta, mira: null, corrida: null, bate: null, toque: null });

/** Bola que saiu pela linha: gol, escanteio, tiro de meta ou lateral. */
export function conferirSaida(m: Partida): void {
  const b = m.bola, X = CAMPO.meioX + BOLA.r, Z = CAMPO.meioZ + BOLA.r, u: Time = m.ultimo?.time ?? 0;
  if (Math.abs(b.x) > X) {
    const lado = Math.sign(b.x), ataca: Time = m.sentido[0] === lado ? 0 : 1;
    if (Math.abs(b.z) < GOL.meia && b.y < GOL.alto) { marcarGol(m, ataca); return; }
    if (m.tiro) avisar(m, 'fora', m.tiro.time, m.tiro.quem);
    if (u === ataca) { avisar(m, 'tiroMeta', outro(ataca)); parar(m, 'tiroMeta', outro(ataca), lado * (CAMPO.meioX - CAMPO.pequenaX), Math.sign(b.z || 1) * 5); }
    else { m.numeros[ataca].escanteios++; avisar(m, 'escanteio', ataca); parar(m, 'escanteio', ataca, lado * (CAMPO.meioX - 0.3), Math.sign(b.z || 1) * (CAMPO.meioZ - 0.3)); }
  } else if (Math.abs(b.z) > Z) { avisar(m, 'lateral', outro(u)); parar(m, 'lateral', outro(u), Math.max(-CAMPO.meioX + 1, Math.min(CAMPO.meioX - 1, b.x)), Math.sign(b.z) * CAMPO.meioZ); }
}
function marcarGol(m: Partida, time: Time): void {
  if (!m.disputa) m.placar[time]++; m.autor = m.tiro?.time === time ? m.tiro.quem : m.ultimo?.id ?? -1; if (m.tiro?.time === time) m.numeros[time].noGol++;
  avisar(m, 'gol', time, m.autor); m.fase = 'gol'; m.faseT = 0; m.parada = criarParada('saida', outro(time), 0, 0); m.dono = null; m.naMao = null; m.tiro = null; m.vantagem = null; m.receptor = -1; m.impedidos = []; m.ultimoPasse = null;
}
/** Falta dentro da área do infrator vira pênalti. */
export function paradaDaFalta(m: Partida, contra: Time, x: number, z: number): Parada {
  const lado = -m.sentido[contra]; return naArea(x, z, lado) ? criarParada('penalti', outro(contra), lado * (CAMPO.meioX - CAMPO.marca), 0) : criarParada('falta', outro(contra), x, z);
}
