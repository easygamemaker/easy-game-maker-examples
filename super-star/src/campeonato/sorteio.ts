/** Quem joga contra quem: turno e returno, grupos, liga de oito jogos e chave. */
import { criarSorte } from '../jogo/campo.ts';
import type { Jogo } from './tipos.ts';

export function embaralhar<T>(l: readonly T[], r: () => number): T[] { const s = [...l]; for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [s[i], s[j]] = [s[j]!, s[i]!]; } return s; }
/** Todos contra todos, com mando alternado. */
export function turno(ids: readonly string[]): Jogo[][] {
  const n = ids.length, fixo = ids[n - 1]!, roda = ids.slice(0, n - 1);
  return Array.from({ length: n - 1 }, (_, k) => { const vez = (i: number): string => roda[(i + k) % (n - 1)]!, jogos: Jogo[] = [k % 2 ? { casa: fixo, fora: vez(0) } : { casa: vez(0), fora: fixo }]; for (let i = 1; i < n / 2; i++) { const a = vez(i), b = vez(n - 1 - i); jogos.push(i % 2 ? { casa: a, fora: b } : { casa: b, fora: a }); } return jogos; });
}
export const returno = (t: readonly (readonly Jogo[])[]): Jogo[][] => t.map((r) => r.map(({ casa, fora }) => ({ casa: fora, fora: casa })));

/** Doze grupos de quatro: um time de cada pote de força. `ids` vem do mais forte para o mais fraco. */
export function grupos(ids: readonly string[], r: () => number): string[][] {
  const n = ids.length / 4, potes = [0, 1, 2, 3].map((p) => embaralhar(ids.slice(p * n, (p + 1) * n), r)); return Array.from({ length: n }, (_, g) => potes.map((p) => p[g]!));
}

/** Procura um jogo para cada time usando só os confrontos que restam. */
function emparelhar(restam: readonly Jogo[], ids: readonly string[], r: () => number): Jogo[] | null {
  const vizinhos = new Map<string, Jogo[]>(ids.map((id) => [id, []])); for (const j of embaralhar(restam, r)) { vizinhos.get(j.casa)!.push(j); vizinhos.get(j.fora)!.push(j); }
  const usados = new Set<string>(), feitos: Jogo[] = []; let passos = 0;
  const livre = (id: string): Jogo[] => vizinhos.get(id)!.filter((j) => !usados.has(j.casa) && !usados.has(j.fora));
  const tentar = (): boolean => {
    if (feitos.length * 2 === ids.length) return true; if (++passos > 4000) return false;
    let menor: Jogo[] | null = null; for (const id of ids) if (!usados.has(id)) { const l = livre(id); if (!menor || l.length < menor.length) menor = l; if (!l.length) return false; }
    for (const j of menor!) { usados.add(j.casa); usados.add(j.fora); feitos.push(j); if (tentar()) return true; feitos.pop(); usados.delete(j.casa); usados.delete(j.fora); }
    return false;
  };
  return tentar() ? feitos : null;
}
/** Liga de 36: oito jogos por time, quatro em casa, dois contra cada pote de nove. */
export function ligaDeOito(ids: readonly string[], semente: number): Jogo[][] {
  for (let vez = 0; vez < 200; vez++) {
    const r = criarSorte(semente + vez * 7919), potes = [0, 1, 2, 3].map((p) => embaralhar(ids.slice(p * 9, p * 9 + 9), r)), todos: Jogo[] = [];
    for (let p = 0; p < 4; p++) for (let q = p; q < 4; q++) for (let i = 0; i < 9; i++) { const casa = potes[p]![i]!; if (p === q) todos.push({ casa, fora: potes[q]![(i + 1) % 9]! }); else todos.push({ casa, fora: potes[q]![(i + p) % 9]! }, { casa: potes[q]![(i + p + 4) % 9]!, fora: casa }); }
    const rodadas: Jogo[][] = []; let restam = todos; while (rodadas.length < 8) { const k = emparelhar(restam, ids, r); if (!k) break; rodadas.push(k); restam = restam.filter((j) => !k.includes(j)); }
    if (rodadas.length === 8) return rodadas;
  }
  throw new Error('Não foi possível sortear a tabela.');
}
/** Posições da chave de 16 confrontos para os melhores só se encontrarem no fim. */
const LUGARES = [0, 15, 7, 8, 3, 12, 4, 11, 1, 14, 6, 9, 2, 13, 5, 10];
/** Monta os 16 confrontos sem repetir adversário do mesmo grupo. As duas listas vêm do melhor para o pior. */
export function cruzar(cabecas: readonly string[], outros: readonly string[], grupo: ReadonlyMap<string, number>): Jogo[] {
  const par: string[] = [], usados = new Set<string>(), ordem = [...outros].reverse();
  const tentar = (i: number): boolean => { if (i === cabecas.length) return true; for (const o of ordem) if (!usados.has(o) && grupo.get(o) !== grupo.get(cabecas[i]!)) { usados.add(o); par[i] = o; if (tentar(i + 1)) return true; usados.delete(o); } return false; };
  if (!tentar(0)) throw new Error('Chave impossível.');
  return LUGARES.map((i) => ({ casa: cabecas[i]!, fora: par[i]! }));
}
