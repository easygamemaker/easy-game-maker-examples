/** Os times como o jogo usa: uniforme, formação e os onze que entram em campo. */
import { comNomes, elencoEditado, VAZIA, type Edicao } from '../dados/edicao.ts';
import { TIMES, type Ficha } from '../dados/times.ts';
import type { Escalado } from './partida.ts';

export interface Clube extends Ficha { goleiro: string; forma: number }
const GOLEIROS = ['#f2c230', '#3fbf5f', '#ff7a1a', '#7bd3ea', '#d94f9b', '#8a8f98'];
const rgb = (c: string): number[] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const distanciaDeCor = (a: string, b: string): number => { const p = rgb(a), q = rgb(b); return Math.hypot(...p.map((v, i) => v - q[i]!)); };
/** O goleiro veste a cor mais distante da camisa do time. */
const doGoleiro = (t: Ficha): string => [...GOLEIROS].sort((a, b) => distanciaDeCor(b, t.camisa) - distanciaDeCor(a, t.camisa))[0]!;
const FABRICA: readonly Clube[] = TIMES.map((t, i) => ({ ...t, goleiro: doGoleiro(t), forma: i % 2 }));
let edicao = VAZIA, porId = new Map(FABRICA.map((c) => [c.id, c]));
/** Muda quando quem joga troca algum nome: leia sempre daqui, sem guardar cópia. */
export let CLUBES = FABRICA;
export function usarNomes(e: Edicao): void { edicao = e; CLUBES = FABRICA.map((c) => ({ ...c, ...comNomes(c, e) })); porId = new Map(CLUBES.map((c) => [c.id, c])); }
export function clube(id: string): Clube { const c = porId.get(id); if (!c) throw new Error(`Time desconhecido: ${id}`); return c; }
export const escalar = (c: Clube): Escalado[] => elencoEditado(c, edicao).slice(0, 11).map(({ curto, num, at }) => ({ nome: curto, num, at }));
/** O nome é o original, e não um trocado por quem joga. */
export const clubeDeFabrica = (c: Clube): boolean => FABRICA.some((f) => f.id === c.id && f.nome === c.nome);
