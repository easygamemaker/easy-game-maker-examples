/** Medidas da quadra, em metros. O comprimento corre em X e a largura em Z. */
export const MEIO = 11;
export const LADO = 6;
/** Distância do centro da quadra ao centro do aro. */
export const ARO_X = 9.55;
export const ARO_Y = 3.05;
export const ARO_R = 0.2286;
export const TABELA_X = ARO_X + ARO_R + 0.15;
export const TABELA = { y0: 2.9, y1: 3.97, z: 0.915 } as const;
export const RAIO_3 = 6.25;
export const BOLA_R = 0.12;
export const GRAVIDADE = 9.81;
export const PASSO = 1 / 60;

export type Lado = 1 | -1;
export interface Ponto { x: number; z: number }

export const dist = (a: Ponto, b: Ponto): number => Math.hypot(a.x - b.x, a.z - b.z);
export const limitar = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
export const suave = (t: number): number => { const u = limitar(t, 0, 1); return u * u * (3 - 2 * u); };
/** Menor diferença entre dois rumos, em radianos. */
export const giroCurto = (de: number, para: number): number => Math.atan2(Math.sin(para - de), Math.cos(para - de));
export const distanciaDoAro = (p: Ponto, lado: Lado): number => Math.hypot(p.x - ARO_X * lado, p.z);
export const valeTres = (p: Ponto, lado: Lado): boolean => distanciaDoAro(p, lado) > RAIO_3;

/** Sorteio com semente: a mesma partida pode ser repetida nos testes. */
export function sorteio(semente: number): () => number {
  let s = semente >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
