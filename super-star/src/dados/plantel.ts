/** Os 26 atletas de cada time, sorteados sempre do mesmo jeito. */
import { criarSorte, limitar } from '../jogo/campo.ts';
import type { Atributos } from '../jogo/tipos.ts';
import { abreviarTodos } from './abreviar.ts';
import { APELIDOS, FONTES } from './nomes.ts';
import type { Ficha } from './times.ts';

export type Posicao = 'GOL' | 'DEF' | 'MEI' | 'ATA';
export interface Jogador { nome: string; curto: string; num: number; pos: Posicao; at: Atributos }
/** Os onze titulares vêm primeiro, na ordem dos papéis em campo. */
const TITULARES = [1, 6, 4, 3, 2, 5, 8, 10, 11, 9, 7], RESERVAS: readonly [number, Posicao][] = [[12, 'GOL'], [22, 'GOL'], [13, 'DEF'], [14, 'DEF'], [15, 'DEF'], [16, 'DEF'], [17, 'MEI'], [18, 'MEI'], [20, 'MEI'], [23, 'MEI'], [25, 'MEI'], [19, 'ATA'], [21, 'ATA'], [24, 'ATA'], [26, 'ATA']];
const POSICAO = (papel: number): Posicao => (papel === 0 ? 'GOL' : papel < 5 ? 'DEF' : papel < 8 ? 'MEI' : 'ATA');
export const semear = (s: string): number => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); return h >>> 0; };

function sortearNomes(t: Ficha, r: () => number, quantos: number): string[] {
  const nomes: string[] = [], familias = new Set<string>(), um = <T,>(l: readonly T[]): T => l[Math.floor(r() * l.length)]!;
  while (nomes.length < quantos) {
    if (t.origem === 'br' && r() < 0.16) { const a = um(APELIDOS); if (!nomes.includes(a)) nomes.push(a); continue; }
    const f = FONTES[r() < (t.liga === 'nacoes' ? 0.18 : t.liga === 'europa' ? 0.42 : 0.12) ? t.outra : t.origem], familia = um(f.familias);
    if (familias.has(familia)) continue; familias.add(familia); nomes.push(`${um(f.nomes)} ${familia}`);
  }
  return nomes;
}
export function plantel(t: Ficha): Jogador[] {
  const r = criarSorte(semear(t.id)), vagas: { num: number; pos: Posicao; papel: number }[] = [...TITULARES.map((num, papel) => ({ num, pos: POSICAO(papel), papel })), ...RESERVAS.map(([num, pos]) => ({ num, pos, papel: -1 }))];
  const nomes = sortearNomes(t, r, vagas.length), curtos = abreviarTodos(nomes);
  return vagas.map(({ num, pos, papel }, i) => {
    const base = t.forca - (papel < 0 ? 0.06 : 0), n = (extra: number): number => limitar(base + extra + (r() - 0.5) * 0.16, 0.35, 0.99), defesa = pos === 'DEF', meio = pos === 'MEI', ataque = pos === 'ATA';
    return { nome: nomes[i]!, curto: curtos[i]!, num, pos, at: { vel: n(ataque ? 0.08 : defesa ? -0.03 : 0), passe: n(meio ? 0.08 : defesa ? -0.05 : 0), chute: n(ataque ? 0.1 : defesa ? -0.2 : 0), desarme: n(defesa ? 0.1 : ataque ? -0.2 : 0), forca: n(papel === 2 || papel === 3 || papel === 9 ? 0.1 : -0.02), reflexo: n(pos === 'GOL' ? 0.06 : -0.3) } };
  });
}
