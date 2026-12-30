import { describe, expect, it } from 'vitest';
import { FACIL } from '../regras/carro.ts';
import { PASSO } from '../regras/comum.ts';
import { Corrida } from '../regras/corrida.ts';

const melhores = (nivel: number): number[] => {
  const c = new Corrida({ circuito: 'serra', voltas: 4, nivel, semente: 11, ajudas: FACIL, rivais: true, equipe: 'solaris', piloto: 0, reabastece: true, robo: true });
  while (c.fase !== 'fim' && c.tempo < 600) c.passar(c.eu.mente, PASSO);
  return c.carros.filter((q) => q !== c.eu).map((q) => q.melhor ?? 999).sort((a, b) => a - b);
};
describe('ritmo dos rivais', () => {
  const [facil, medio, forte] = [melhores(0.15), melhores(0.55), melhores(0.9)];
  it('cada nível é mais rápido que o anterior', () => { if (import.meta.env.VITE_VER) console.log('melhores', facil.map((x) => x.toFixed(0)).join(' '), '|', medio.map((x) => x.toFixed(0)).join(' '), '|', forte.map((x) => x.toFixed(0)).join(' ')); expect(facil[5]).toBeGreaterThan(medio[5]!); expect(medio[5]).toBeGreaterThan(forte[5]!); });
  it('no fácil, quem joga limpo com as ajudas consegue disputar a ponta', () => { expect(facil[0]).toBeGreaterThan(83); });
});
