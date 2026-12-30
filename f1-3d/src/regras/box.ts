/** O serviço dentro do box: quem faz o quê e quando. A cena anima a partir de `fase` e `andamento`. */
import type { Composto } from './pneus.ts';

export const TANQUE = 110, LITROS_POR_SEGUNDO = 12, LIMITE_DA_VIA = 80 / 3.6;
export interface Pedido { composto: Composto | null; litros: number; asa: boolean }
export type Fase = 'sobe' | 'solta' | 'tira' | 'poe' | 'aperta' | 'desce' | 'espera' | 'verde';
const FASES: readonly (readonly [Fase, number])[] = [['sobe', 0.18], ['solta', 0.12], ['tira', 0.2], ['poe', 0.22], ['aperta', 0.16], ['desce', 0.12]];

export interface Parada {
  readonly pedido: Pedido; readonly troca: number; readonly abastece: number;
  t: number; fase: Fase; andamento: number; colocados: number; livre: boolean;
}
/** `sorte` de 0 (parada perfeita) a 1 (lenta); `torto` são os segundos perdidos por parar fora da marca. */
export function novaParada(pedido: Pedido, noTanque: number, sorte: number, torto: number): Parada {
  const cabe = Math.max(0, Math.min(pedido.litros, TANQUE - noTanque)), mexe = pedido.composto !== null || pedido.asa;
  const troca = (pedido.composto ? 2.3 + sorte * 1.1 : 0) + (pedido.asa ? (pedido.composto ? 3 : 5) : 0) + (mexe ? torto : 0);
  return { pedido: { ...pedido, litros: cabe }, troca, abastece: cabe > 0 ? 1.1 + cabe / LITROS_POR_SEGUNDO + torto : 0, t: 0, fase: mexe ? 'sobe' : 'espera', andamento: 0, colocados: 0, livre: false };
}
export function passarParada(p: Parada, dt: number): void {
  p.t += dt;
  p.colocados = Math.min(p.pedido.litros, Math.max(0, p.t - (p.abastece - p.pedido.litros / LITROS_POR_SEGUNDO - 0.4)) * LITROS_POR_SEGUNDO);
  if (p.troca > 0 && p.t < p.troca) {
    let f = p.t / p.troca;
    for (const [nome, parte] of FASES) { if (f < parte) { p.fase = nome; p.andamento = f / parte; return; } f -= parte; }
    p.fase = 'desce'; p.andamento = 1; return;
  }
  const total = Math.max(p.troca, p.abastece);
  if (p.t < total) { p.fase = 'espera'; p.andamento = (p.t - p.troca) / Math.max(0.01, total - p.troca); return; }
  p.colocados = p.pedido.litros; p.fase = 'verde'; p.andamento = 1; p.livre = true;
}
