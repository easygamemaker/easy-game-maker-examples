import { existsSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { aparencias, daPartida, DE_LINHA, GOLEIROS, JUIZ } from '../dados/corpos.ts';
import { TIMES } from '../dados/times.ts';

const chave = (a: { corpo: string; tom: number; cabelo: string | null }): string => `${a.corpo}/${a.tom}/${a.cabelo}`;
describe('corpos dos atletas', () => {
  test('todo time recebe um goleiro e dez de linha, sempre iguais', () => {
    for (const t of TIMES) { const l = aparencias(t); expect(l).toHaveLength(11); expect(GOLEIROS).toContain(l[0]!.corpo); for (const a of l.slice(1)) expect(DE_LINHA).toContain(a.corpo); expect(aparencias(t)).toEqual(l); }
  });
  test('ninguém sai idêntico a um companheiro', () => { for (const t of TIMES) expect(new Set(aparencias(t).map(chave)).size, t.nome).toBe(11); });
  test('fora do leste da Ásia nenhum corpo aparece mais de três vezes no time', () => {
    for (const t of TIMES.filter((x) => !['jp', 'kr'].includes(x.origem))) { const n = new Map<string, number>(); for (const a of aparencias(t)) n.set(a.corpo, (n.get(a.corpo) ?? 0) + 1); expect(Math.max(...n.values()), t.nome).toBeLessThanOrEqual(3); }
  });
  test('os clubes brasileiros têm pelo menos sete rostos diferentes em campo', () => { for (const t of TIMES.filter((x) => x.liga === 'brasil')) expect(new Set(aparencias(t).map((a) => a.corpo)).size, t.nome).toBeGreaterThanOrEqual(7); });
  test('todos os corpos são usados e têm arquivo', () => {
    const usados = new Set(TIMES.flatMap((t) => aparencias(t).map((a) => a.corpo))); expect(usados.size).toBe(DE_LINHA.length + GOLEIROS.length);
    for (const c of [...usados, JUIZ]) for (const f of ['.glb', '-cor.webp', '-kit.webp', '-normal.webp', '-dados.webp']) expect(existsSync(`public/modelos/${c}${f}`), c + f).toBe(true);
  });
  test('os dois goleiros nunca são iguais e o árbitro fecha a lista', () => {
    for (let i = 1; i < TIMES.length; i++) { const l = daPartida(TIMES[i - 1]!, TIMES[i]!); expect(l).toHaveLength(23); expect(chave(l[0]!)).not.toBe(chave(l[11]!)); expect(l[22]!.corpo).toBe(JUIZ); }
  });
});
