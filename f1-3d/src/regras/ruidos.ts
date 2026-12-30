/** Que sons a parada faz entre dois instantes, para o ouvido bater com o que se vê. */
import type { Parada } from './box.ts';
import type { Fala } from './falas.ts';
import { regua } from './coreografia.ts';

export type Ruido = 'solta' | 'aperta' | 'macaco' | 'desce' | 'engata';
/** `lado` de -1 a 1; `atraso` em segundos. */
export interface Toque { readonly som: Ruido; readonly lado: number; readonly atraso: number; readonly tom: number }
export interface Instante { readonly u: number; readonly t: number; readonly livre: boolean }
export const instante = (p: Parada): Instante => ({ u: regua(p), t: p.t, livre: p.livre });
const passou = (a: number, b: number, k: number): boolean => a < k && b >= k;
/** As quatro pistolas nunca disparam juntas. */
const CANTOS = [[-0.5, 0, 1], [0.5, 0.05, 1.06], [-0.35, 0.09, 0.95], [0.35, 0.02, 1.02]] as const;
export function ruidos(antes: Instante, p: Parada): Toque[] {
  const u = regua(p), r: Toque[] = [];
  if (p.pedido.composto) {
    if (passou(antes.u, u, 0.45)) r.push({ som: 'macaco', lado: 0.1, atraso: 0, tom: 1 }, { som: 'macaco', lado: -0.1, atraso: 0.07, tom: 0.92 });
    if (passou(antes.u, u, 0.98)) for (const [lado, atraso, tom] of CANTOS) r.push({ som: 'solta', lado, atraso, tom });
    if (passou(antes.u, u, 4.05)) for (const [lado, atraso, tom] of CANTOS) r.push({ som: 'aperta', lado, atraso: atraso * 1.4, tom });
    if (passou(antes.u, u, 5.75)) r.push({ som: 'desce', lado: 0, atraso: 0, tom: 1 });
  }
  if (p.pedido.litros > 0 && passou(antes.t, p.t, 0.5)) r.push({ som: 'engata', lado: 0.3, atraso: 0, tom: 1 });
  if (p.pedido.litros > 0 && passou(antes.t, p.t, p.abastece - 0.35)) r.push({ som: 'engata', lado: 0.3, atraso: 0, tom: 1.12 });
  return r;
}
/** O combustível está passando pela mangueira. */
export const bombeia = (p: Parada): boolean => p.pedido.litros > 0 && p.colocados > 0 && p.colocados < p.pedido.litros;
/** Fala do engenheiro dentro do box: pede calma se ainda falta mais de um segundo, e solta no verde. */
export function falaDaParada(antes: Instante, p: Parada): Fala | null {
  if (p.livre && !antes.livre) return 'vai';
  const total = Math.max(p.troca, p.abastece), k = Math.max(0.6, total - 2.2); return total - k > 1 && passou(antes.t, p.t, k) ? 'segura' : null;
}
