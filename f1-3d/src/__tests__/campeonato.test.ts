import { describe, expect, it } from 'vitest';
import { PONTOS, comecar, ler, pontuar, tabela } from '../regras/campeonato.ts';

const ordem = [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11];
describe('campeonato', () => {
  it('soma pontos e passa de etapa, sem mudar o original', () => {
    const a = comecar('solaris', 0), b = pontuar(a, ordem, []); expect(a.etapa).toBe(0); expect(b.etapa).toBe(1); expect(b.pontos[3]).toBe(PONTOS[0]); expect(tabela(b)[0]!.id).toBe(3);
  });
  it('quem abandona não pontua', () => expect(pontuar(comecar('solaris', 0), ordem, [3]).pontos[3]).toBe(0));
  it('termina na terceira etapa e não passa dela', () => { let c = comecar('solaris', 0); for (let i = 0; i < 5; i++) c = pontuar(c, ordem, []); expect(c.etapa).toBe(3); expect(c.pontos[3]).toBe(PONTOS[0]! * 3); });
  it('recusa dados guardados estragados', () => { for (const t of [null, '', '{', '{"etapa":9}', '[]', '{"equipe":"x","piloto":0,"etapa":0,"pontos":[]}']) expect(ler(t)).toBeNull(); const c = comecar('solaris', 1); expect(ler(JSON.stringify(c))).toEqual(c); });
});
