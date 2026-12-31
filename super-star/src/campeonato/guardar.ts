/** Um campeonato salvo por competição. O que vem do armazenamento é conferido antes de usar. */
import { TIMES, type Liga } from '../dados/times.ts';
import type { Campeonato, Jogo, Placar } from './tipos.ts';

const CHAVE = (l: Liga): string => `ssf-campeonato-${l}`, IDS = new Set(TIMES.map((t) => t.id));
const inteiro = (x: unknown, max: number): boolean => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= max;
const placar = (x: unknown): x is Placar => Array.isArray(x) && x.length === 2 && x.every((n) => inteiro(n, 99));
const jogo = (x: Partial<Jogo> | null): boolean => !!x && IDS.has(x.casa!) && IDS.has(x.fora!) && (x.gols === undefined || placar(x.gols)) && (x.pen === undefined || placar(x.pen)) && (x.grupo === undefined || inteiro(x.grupo, 11));
export function valido(x: unknown, liga: Liga): x is Campeonato {
  const c = x as Partial<Campeonato> | null; if (!c || typeof c !== 'object' || c.v !== 1 || c.liga !== liga || !IDS.has(c.meu!) || !Number.isFinite(c.semente) || !inteiro(c.nivel, 3) || !inteiro(c.minutos, 20) || c.minutos! < 1 || !(c.campeao === null || IDS.has(c.campeao!)) || !Array.isArray(c.rodadas)) return false;
  const total = c.rodadas.length; if (!total || !inteiro(c.atual, total) || (c.atual === total && !c.campeao)) return false;
  return c.rodadas.every((r, i) => !!r && typeof r.nome === 'string' && ['liga', 'mata', 'ida'].includes(r.fase) && (r.ida === undefined || inteiro(r.ida, i - 1)) && Array.isArray(r.jogos) && r.jogos.length > 0 && r.jogos.every(jogo) && (i >= c.atual! || r.jogos.every((j: Jogo) => !!j.gols)));
}
export function abrir(liga: Liga, onde: Pick<Storage, 'getItem'> = localStorage): Campeonato | null { try { const x: unknown = JSON.parse(onde.getItem(CHAVE(liga)) ?? 'null'); return valido(x, liga) ? x : null; } catch { return null; } }
/** Devolve falso quando o navegador não deixa salvar. */
export function salvar(c: Campeonato, onde: Pick<Storage, 'setItem'> = localStorage): boolean { try { onde.setItem(CHAVE(c.liga), JSON.stringify(c)); return true; } catch { return false; } }
