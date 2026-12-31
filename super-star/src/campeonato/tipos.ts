/** O estado de um campeonato: só dados simples, para caber no armazenamento do navegador. */
import type { Liga } from '../dados/times.ts';
export type Placar = readonly [number, number];
export interface Jogo { casa: string; fora: string; grupo?: number; gols?: Placar; pen?: Placar }
/** `ida` guarda o índice da rodada do primeiro jogo quando o confronto tem dois. */
export interface Rodada { nome: string; fase: 'liga' | 'mata' | 'ida'; ida?: number; jogos: readonly Jogo[] }
export interface Ajustes { liga: Liga; meu: string; semente: number; nivel: number; minutos: number; curta?: boolean }
export interface Campeonato extends Ajustes { v: 1; rodadas: readonly Rodada[]; atual: number; campeao: string | null }
export interface Resultado { gols: Placar; pen?: Placar }
export interface Linha { id: string; j: number; v: number; e: number; d: number; gp: number; gc: number; pts: number }
