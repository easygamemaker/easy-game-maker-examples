import { describe, expect, it } from 'vitest';
import { FACIL } from '../regras/carro.ts';
import { PASSO } from '../regras/comum.ts';
import { Corrida } from '../regras/corrida.ts';

describe('chegada', () => {
  const c = new Corrida({ circuito: 'serra', voltas: 3, nivel: 0.5, semente: 3, ajudas: FACIL, rivais: true, equipe: 'solaris', piloto: 0, reabastece: true, robo: true }), gasto: string[] = [];
  let volta = 0; while (c.fase !== 'fim' && c.tempo < 500) { c.passar(c.eu.mente, PASSO); if (c.eu.volta !== volta) { volta = c.eu.volta; gasto.push(c.carros.map((q) => `${q.pneus.composto[0]}${Math.max(...q.pneus.gasto).toFixed(2)}`).join(' ')); } }
  if (import.meta.env.VITE_VER) console.log(gasto.join('\n'));
  it('depois da bandeirada o carro segue andando e o resultado dele não muda', () => {
    const total = c.eu.total, s = c.eu.s; expect(total).not.toBeNull(); for (let i = 0; i < 480; i++) c.passar(c.eu.mente, PASSO);
    expect(c.pista.diferenca(c.eu.s, s)).toBeGreaterThan(100); expect(c.eu.total).toBe(total); expect(c.fase).toBe('fim'); expect(c.classificacao()).toHaveLength(12);
  });
});
