/** O mata-mata em colunas, para desenhar a chave. */
import { golsDaIda, vencedor } from './campeonato.ts';
import type { Campeonato, Placar } from './tipos.ts';

export interface Confronto { a: string; b: string; /** Soma dos dois jogos, quando há dois. */ gols: Placar | null; pen: Placar | null; passou: string | null }
export interface Coluna { nome: string; jogos: readonly (Confronto | null)[] }
const NOMES: Readonly<Record<number, string>> = { 4: 'Quartas de final', 2: 'Semifinal', 1: 'Final' };

export function chave(c: Campeonato): Coluna[] {
  const colunas: Coluna[] = [];
  for (const [i, r] of c.rodadas.entries()) {
    if (r.fase === 'liga' || (r.fase === 'ida' && c.rodadas[i + 1])) continue;
    colunas.push({ nome: r.nome.split(',')[0]!, jogos: r.jogos.map((j) => { const ida = golsDaIda(c, r, j), g = j.gols ?? (ida ? [0, 0] as const : null); return { a: j.casa, b: j.fora, gols: g && [g[0] + (ida?.[0] ?? 0), g[1] + (ida?.[1] ?? 0)], pen: j.pen ?? null, passou: j.gols ? vencedor(c, r, j) : null }; }) });
  }
  // As fases que ainda não foram sorteadas aparecem vazias, para a chave já ter o tamanho certo.
  if (colunas.length) for (let ultima = colunas.at(-1)!; ultima.jogos.length > 1;) { const repete = ultima.nome === 'Repescagem', n = repete ? ultima.jogos.length : ultima.jogos.length / 2; ultima = { nome: NOMES[n] ?? 'Oitavas de final', jogos: Array.from({ length: n }, () => null) }; colunas.push(ultima); }
  return colunas;
}
