/** Onde cada um deveria estar, conforme a bola e quem a tem. */
import { CAMPO, limitar, type Time } from '../jogo/campo.ts';
import type { Atleta, Partida } from '../jogo/tipos.ts';

/** Papel: profundidade e largura sem a bola, profundidade e largura com a bola. z positivo é a direita de quem ataca para +x. */
type Lugar = readonly [number, number, number, number];
const F433: readonly Lugar[] = [[-50, 0, -46, 0], [0, -17, 6, -25], [-1.5, -6, -2, -8], [-1.5, 6, -2, 8], [0, 17, 6, 25], [10, 0, 12, 0], [14, -10, 22, -11], [14, 10, 22, 11], [25, -19, 38, -25], [31, 0, 41, 0], [25, 19, 38, 25]];
const F442: readonly Lugar[] = [[-50, 0, -46, 0], [0, -17, 5, -25], [-1.5, -6, -2, -8], [-1.5, 6, -2, 8], [0, 17, 5, 25], [12, -5, 15, -6], [14, 6, 21, 7], [16, 20, 29, 25], [16, -20, 29, -25], [30, -5, 40, -6], [27, 6, 38, 8]];
export const FORMAS = [F433, F442] as const;

export function alvoFormacao(m: Partida, p: Atleta, posse: Time | null): { x: number; z: number } {
  const s = m.sentido[p.time], bx = m.bola.x * s, bz = m.bola.z * s, k = FORMAS[m.forma[p.time]]![p.papel]!, tem = posse === p.time;
  if (p.goleiro) return { x: -s * 50, z: 0 };
  // A última linha acompanha a bola; o resto do time mantém distância dela.
  const linha = tem ? limitar(-15 + bx * 0.52, -33, 10) : limitar(-22 + bx * 0.46, -43, 2), x = limitar(linha + k[tem ? 2 : 0], -46, CAMPO.meioX - 4.5), z = tem ? k[3] + bz * 0.14 : k[1] * 0.82 + bz * 0.42;
  return { x: x * s, z: limitar(z, -CAMPO.meioZ + 1.5, CAMPO.meioZ - 1.5) * s };
}
