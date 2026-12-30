/** Campeonato de três etapas, guardado no navegador. */
import { CIRCUITOS } from './circuitos.ts';
import { ESCOLHIVEIS, type EquipeId } from './equipes.ts';

export const PONTOS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1] as const;
export interface Campeonato { readonly equipe: EquipeId; readonly piloto: 0 | 1; readonly etapa: number; readonly pontos: readonly number[] }
export const comecar = (equipe: EquipeId, piloto: 0 | 1): Campeonato => ({ equipe, piloto, etapa: 0, pontos: Array.from({ length: 12 }, () => 0) });
/** `ordem` traz os carros do primeiro ao último; `fora`, os que abandonaram. */
export function pontuar(c: Campeonato, ordem: readonly number[], fora: readonly number[]): Campeonato {
  if (c.etapa >= CIRCUITOS.length) return c;
  const vale = ordem.filter((id) => !fora.includes(id));
  return { ...c, etapa: c.etapa + 1, pontos: c.pontos.map((p, id) => p + (PONTOS[vale.indexOf(id)] ?? 0)) };
}
export const tabela = (c: Campeonato): readonly { id: number; pontos: number }[] => c.pontos.map((pontos, id) => ({ id, pontos })).sort((a, b) => b.pontos - a.pontos || a.id - b.id);
export function ler(texto: string | null): Campeonato | null {
  if (!texto) return null;
  try {
    const c = JSON.parse(texto) as Partial<Campeonato> | null;
    const certo = !!c && ESCOLHIVEIS.some((e) => e.id === c.equipe) && (c.piloto === 0 || c.piloto === 1) && Number.isInteger(c.etapa) && c.etapa! >= 0 && c.etapa! <= CIRCUITOS.length && Array.isArray(c.pontos) && c.pontos.length === 12 && c.pontos.every((p) => Number.isInteger(p) && p >= 0);
    return certo ? { equipe: c.equipe!, piloto: c.piloto!, etapa: c.etapa!, pontos: [...c.pontos!] } : null;
  } catch { return null; }
}
