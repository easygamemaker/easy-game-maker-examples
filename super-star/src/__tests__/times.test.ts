import { describe, expect, it } from 'vitest';
import { abreviar, abreviarTodos } from '../dados/abreviar.ts';
import { plantel } from '../dados/plantel.ts';
import { TIMES } from '../dados/times.ts';
import { clube, CLUBES, distanciaDeCor, escalar } from '../jogo/clubes.ts';

describe('nome curto', () => {
  it.each([['Roberto Carlos', 'R. Carlos'], ['Carlos Alberto Torres', 'C. Torres'], ['Marco van Basten', 'M. van Basten'], ['Lars van der Horst', 'L. van der Horst'], ['Pelé', 'Pelé'], ['João Silva Júnior', 'J. Silva Jr.'], ['  Ana   Lima ', 'A. Lima'], ['Ítalo dos Anjos', 'Í. dos Anjos'], ['', '']])('%s vira %s', (a, b) => expect(abreviar(a)).toBe(b));
  it('nomes iguais no time ganham mais letras', () => expect(abreviarTodos(['Bruno Silva', 'Bento Silva', 'Caio Reis'])).toEqual(['Br. Silva', 'Be. Silva', 'C. Reis']));
  it('nem dois nomes idênticos ficam iguais', () => expect(new Set(abreviarTodos(['Caio Reis', 'Caio Reis', 'Caio Reis'])).size).toBe(3));
});
describe('os 104 times', () => {
  it('48 países, 36 europeus e 20 brasileiros, sem repetir sigla na mesma competição', () => { const n = (l: string): number => TIMES.filter((t) => t.liga === l).length; expect([n('nacoes'), n('europa'), n('brasil')]).toEqual([48, 36, 20]); expect(new Set(TIMES.map((t) => t.id)).size).toBe(104); });
  it('cores e forças são válidas', () => { for (const t of CLUBES) { for (const c of [t.camisa, t.detalhe, t.calcao, t.meiao, t.goleiro]) expect(c).toMatch(/^#[0-9a-f]{6}$/); expect(t.forca).toBeGreaterThan(0.6); expect(t.forca).toBeLessThan(0.9); expect(distanciaDeCor(t.camisa, t.goleiro), t.nome).toBeGreaterThan(110); expect(distanciaDeCor(t.camisa, t.detalhe), t.nome).toBeGreaterThan(80); } });
  it('cada elenco tem 26 atletas com números e nomes únicos, e três goleiros', () => { for (const t of TIMES) { const p = plantel(t); expect(p).toHaveLength(26); expect(new Set(p.map((j) => j.num)).size).toBe(26); expect(new Set(p.map((j) => j.curto)).size, t.nome).toBe(26); expect(p.filter((j) => j.pos === 'GOL')).toHaveLength(3); } });
  it('o mesmo time tem sempre o mesmo elenco', () => expect(plantel(TIMES[3]!)).toEqual(plantel(TIMES[3]!)));
  it('entram onze, com o goleiro primeiro', () => { const e = escalar(clube('nacoes-bra')); expect(e).toHaveLength(11); expect(e[0]!.num).toBe(1); expect(() => clube('nada')).toThrow('desconhecido'); });
});
