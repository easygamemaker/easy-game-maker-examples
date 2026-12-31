/** Onde e com que tempo se joga. */
import { semear } from '../dados/plantel.ts';
import type { Ficha } from '../dados/times.ts';

export const ESTADIOS = ['arena', 'monumental', 'vila'] as const;
export type NomeEstadio = (typeof ESTADIOS)[number];
export const NOME_ESTADIO: Readonly<Record<NomeEstadio, string>> = { arena: 'Arena Aurora', monumental: 'Monumental da Serra', vila: 'Campo da Vila' };
export const CLIMAS = ['dia', 'noite', 'chuva'] as const;
export type NomeClima = (typeof CLIMAS)[number];
export const NOME_CLIMA: Readonly<Record<NomeClima, string>> = { dia: 'Dia', noite: 'Noite', chuva: 'Chuva' };
export interface Sede { estadio: NomeEstadio; clima: NomeClima }

/** O estádio do mandante é sempre o mesmo. Time grande não manda jogo em campo pequeno. */
export function estadioDe(t: Pick<Ficha, 'id' | 'forca'>): NomeEstadio { const l = t.forca >= 0.78 ? ESTADIOS.slice(0, 2) : ESTADIOS; return l[semear(`${t.id}/estadio`) % l.length]!; }
/** O tempo de um jogo de campeonato sai do próprio jogo: recomeçar a partida não muda o céu. */
export function climaDe(semente: number, rodada: number): NomeClima { const s = semear(`${semente}/${rodada}/clima`) % 100; return s < 40 ? 'dia' : s < 78 ? 'noite' : 'chuva'; }
/** Final de copa é em campo neutro, à noite, no estádio maior. */
export const SEDE_DA_FINAL: Sede = { estadio: 'arena', clima: 'noite' };
