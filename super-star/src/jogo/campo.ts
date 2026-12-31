/** Medidas oficiais, em metros. x corre de gol a gol, z de lateral a lateral, y para cima. */
export const CAMPO = { meioX: 52.5, meioZ: 34, areaX: 16.5, areaZ: 20.16, pequenaX: 5.5, pequenaZ: 9.16, marca: 11, circulo: 9.15 } as const;
export const GOL = { meia: 3.66, alto: 2.44, fundo: 2, trave: 0.06 } as const;
export const DT = 1 / 60;

export type Time = 0 | 1;
export const outro = (t: Time): Time => (t ? 0 : 1);
export const limitar = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const suave = (u: number): number => { const x = limitar(u, 0, 1); return x * x * (3 - 2 * x); };
export const mistura = (a: number, b: number, f: number): number => a + (b - a) * f;
/** Menor giro que leva o ângulo `de` até `para`. */
export const giroCurto = (de: number, para: number): number => { const d = (para - de) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };

/** Dentro da grande área do gol que fica em x = lado * 52,5. */
export const naArea = (x: number, z: number, lado: number): boolean => x * lado > CAMPO.meioX - CAMPO.areaX && x * lado <= CAMPO.meioX && Math.abs(z) < CAMPO.areaZ;
/** Distância de um ponto a um segmento e a fração do segmento onde ela acontece. */
export function aoSegmento(px: number, pz: number, ax: number, az: number, bx: number, bz: number): { d: number; f: number } {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1e-9, f = limitar(((px - ax) * dx + (pz - az) * dz) / l, 0, 1);
  return { d: Math.hypot(px - ax - dx * f, pz - az - dz * f), f };
}

/** Sorteio repetível: a mesma semente dá a mesma partida. */
export function criarSorte(semente: number): () => number {
  let s = semente >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Desvio em sino, quase sempre entre -1 e 1. */
export const sino = (s: () => number): number => (s() + s() + s() - 1.5) / 1.5 * 1.7;
