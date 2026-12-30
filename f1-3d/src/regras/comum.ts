/** Contas pequenas usadas por todas as regras. */
export const PASSO = 1 / 120;
export const G = 9.81;
export const limitar = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const misturar = (a: number, b: number, t: number): number => a + (b - a) * t;
/** De 0 a 1, com começo e fim macios. */
export const suave = (a: number, b: number, v: number): number => { const t = limitar((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Anda de `v` até `alvo` sem passar dele. */
export const andar = (v: number, alvo: number, max: number): number => v + limitar(alvo - v, -max, max);
export const angulo = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Sorteio com semente (mulberry32): a mesma semente repete a mesma corrida. */
export function sorteio(semente: number): () => number {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
