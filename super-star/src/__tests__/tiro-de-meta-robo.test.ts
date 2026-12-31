import { expect, it } from 'vitest';
import { preparar } from '../jogo/paradas.ts';
import { criarParada } from '../jogo/regras.ts';
import { jogar, nova } from './ajuda.ts';
it('a máquina bate o próprio tiro de meta em poucos segundos, e para a frente', () => {
  for (const time of [0, 1] as const) { const m = nova({ humano: null }), s = m.sentido[time]; m.parada = criarParada('tiroMeta', time, -47 * s, -4); preparar(m); let t = 0; while (m.fase === 'cobranca' && t < 10) { jogar(m, 1 / 60); t += 1 / 60; } expect(t).toBeLessThan(8); expect(m.fase).toBe('jogo'); expect(m.bola.vx * s).toBeGreaterThan(0); }
});
