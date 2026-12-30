/** Pneus: aderência, desgaste e calor. Ordem das rodas: dianteira esquerda, dianteira direita, traseira esquerda, traseira direita. */
import { limitar } from './comum.ts';

export type Liso = 'macio' | 'medio' | 'duro';
export type Composto = Liso | 'inter' | 'chuva';
export interface DadosDoComposto { readonly nome: string; readonly cor: string; readonly aderencia: number; /** Parte da corrida que ele aguenta em ritmo normal. */ readonly vida: number }
export const COMPOSTOS: Readonly<Record<Composto, DadosDoComposto>> = {
  macio: { nome: 'Macio', cor: '#e5352b', aderencia: 1.03, vida: 0.5 },
  medio: { nome: 'Médio', cor: '#f2c21a', aderencia: 1, vida: 0.75 },
  duro: { nome: 'Duro', cor: '#f1f1ee', aderencia: 0.972, vida: 1.1 },
  inter: { nome: 'Intermediário', cor: '#38b54a', aderencia: 1, vida: 0.9 },
  chuva: { nome: 'Chuva', cor: '#2f7fe0', aderencia: 1, vida: 1 },
};
/** Hot path: mutates in place for per-frame speed. */
export interface Pneus { composto: Composto; gasto: [number, number, number, number]; calor: number }
export const novosPneus = (composto: Composto): Pneus => ({ composto, gasto: [0, 0, 0, 0], calor: 0.25 });

export const ehLiso = (c: Composto): c is Liso => c !== 'inter' && c !== 'chuva';
/** Aderência que sobra com a água, em pontos de 0 a 1 de água. */
const NA_AGUA = { liso: [1, 0.8, 0.64, 0.55], inter: [0.935, 0.905, 0.8, 0.69], chuva: [0.885, 0.875, 0.85, 0.79] } as const;
export function fatorAgua(c: Composto, agua: number): number { const l = NA_AGUA[ehLiso(c) ? 'liso' : c], x = limitar(agua, 0, 1) * 3, i = Math.min(2, Math.floor(x)); return l[i]! + (l[i + 1]! - l[i]!) * (x - i); }
/** Pneu de sulco esquenta e se desfaz no asfalto seco. */
export const seFerve = (c: Composto, agua: number): number => (ehLiso(c) ? 1 : 1 + (c === 'chuva' ? 4.5 : 2.6) * limitar(1 - agua / (c === 'chuva' ? 0.35 : 0.15), 0, 1));
/** `lado` vai de -1 (curva para a direita) a 1 (esquerda, que carrega as rodas direitas). `distancia` é a da corrida toda. */
export function desgastar(p: Pneus, metros: number, usoFrente: number, usoTras: number, lado: number, distancia: number, escorrega: number, agua = 0, nuvem = 0.2): void {
  const base = (metros / (distancia * COMPOSTOS[p.composto].vida)) * seFerve(p.composto, agua) * (1 - 0.45 * agua) * (1 - (ehLiso(p.composto) ? 0.18 : 0) * (nuvem - 0.2));
  for (let i = 0; i < 4; i++) {
    const uso = i < 2 ? usoFrente : usoTras, carga = 1 + (i % 2 ? 1 : -1) * 0.4 * limitar(lado, -1, 1);
    p.gasto[i] = Math.min(1, p.gasto[i]! + base * carga * (0.35 + 1.1 * uso * uso + 1.5 * Math.max(0, escorrega - 0.12)));
  }
  p.calor = limitar(p.calor + (metros / 900) * ((0.15 + Math.max(usoFrente, usoTras)) * (1 - 0.12 * (nuvem - 0.2)) - p.calor), 0, 1.1);
}
/** Multiplicador de aderência de um eixo (0 é o dianteiro). */
export function aderencia(p: Pneus, eixo: 0 | 1, agua = 0): number {
  const g = (p.gasto[eixo * 2]! + p.gasto[eixo * 2 + 1]!) / 2;
  return (agua > 0 || !ehLiso(p.composto) ? fatorAgua(p.composto, agua) : 1) * COMPOSTOS[p.composto].aderencia * (1 - 0.05 * g - 0.23 * Math.max(0, g - 0.6) ** 1.5 / 0.253) * (0.92 + 0.08 * Math.min(1, p.calor / 0.6));
}
export const pior = (p: Pneus): number => Math.max(...p.gasto);
