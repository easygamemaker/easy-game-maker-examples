/** Classificação de liga e de grupos, com o desempate de cada competição. */
import type { Liga } from '../dados/times.ts';
import type { Jogo, Linha } from './tipos.ts';

type Criterio = (a: Linha, b: Linha) => number;
const pontos: Criterio = (a, b) => b.pts - a.pts, vitorias: Criterio = (a, b) => b.v - a.v, saldo: Criterio = (a, b) => b.gp - b.gc - (a.gp - a.gc), gols: Criterio = (a, b) => b.gp - a.gp;
const CRITERIOS: Readonly<Record<Liga, readonly Criterio[]>> = { brasil: [pontos, vitorias, saldo, gols], europa: [pontos, saldo, gols, vitorias], nacoes: [pontos, saldo, gols] };
const primeiro = (cs: readonly Criterio[], a: Linha, b: Linha): number => { for (const c of cs) { const n = c(a, b); if (n) return n; } return 0; };
/** Sorteio repetível: decide quando tudo o mais empata. */
const sorte = (id: string, semente: number): number => { let h = semente | 0; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

export function somar(ids: readonly string[], jogos: readonly Jogo[]): Linha[] {
  const t = new Map(ids.map((id) => [id, { id, j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, pts: 0 }]));
  for (const { casa, fora, gols: g } of jogos) if (g) for (const [id, a, b] of [[casa, g[0], g[1]], [fora, g[1], g[0]]] as const) { const l = t.get(id); if (!l) continue; l.j++; l.gp += a; l.gc += b; if (a > b) { l.v++; l.pts += 3; } else if (a === b) { l.e++; l.pts++; } else l.d++; }
  return [...t.values()];
}
export function classificar(liga: Liga, ids: readonly string[], jogos: readonly Jogo[], semente: number): Linha[] {
  const linhas = somar(ids, jogos), cs = CRITERIOS[liga], confronto = new Map<string, Linha>();
  // Na copa, quem empata em pontos é comparado primeiro nos jogos entre si.
  if (liga === 'nacoes') for (const pts of new Set(linhas.map((l) => l.pts))) { const iguais = linhas.filter((l) => l.pts === pts).map((l) => l.id); if (iguais.length > 1) for (const l of somar(iguais, jogos.filter((j) => iguais.includes(j.casa) && iguais.includes(j.fora)))) confronto.set(l.id, l); }
  return linhas.sort((a, b) => { const x = confronto.get(a.id), y = confronto.get(b.id); return pontos(a, b) || (x && y ? primeiro(cs, x, y) : 0) || primeiro(cs, a, b) || sorte(a.id, semente) - sorte(b.id, semente); });
}
/** Compara times de grupos diferentes, que não se enfrentaram. */
export const ordenarEntreGrupos = (l: readonly Linha[], semente: number): Linha[] => [...l].sort((a, b) => primeiro(CRITERIOS.nacoes, a, b) || sorte(a.id, semente) - sorte(b.id, semente));
