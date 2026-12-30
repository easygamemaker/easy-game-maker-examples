import { describe, expect, it } from 'vitest';
import { FACIL } from '../regras/carro.ts';
import { PASSO } from '../regras/comum.ts';
import { Corrida, type Opcoes } from '../regras/corrida.ts';
import { melhorPneu, planejar, pneuDaPista } from '../regras/estrategia.ts';
import { ehLiso, novosPneus } from '../regras/pneus.ts';

const nova = (o: Partial<Opcoes> = {}): Corrida => new Corrida({ circuito: 'serra', voltas: 5, nivel: 0.5, semente: 7, ajudas: FACIL, rivais: false, equipe: 'solaris', piloto: 0, reabastece: true, robo: true, ...o });
describe('planejar a parada', () => {
  it('escolhe o pneu pela água e pela distância que falta', () => {
    expect(ehLiso(pneuDaPista(0))).toBe(true); expect(pneuDaPista(0.3)).toBe('inter'); expect(pneuDaPista(0.9)).toBe('chuva');
    expect(melhorPneu([0], 5, 90).composto).toBe('macio'); expect(melhorPneu([0, 0, 0, 0, 0], 5, 90).composto).not.toBe('macio');
  });
  it('com tanque cheio e pneu novo, não manda parar à toa', () => { const c = nova({ voltas: 3, reabastece: false }); c.eu.pneus = novosPneus('duro'); expect(planejar(c, c.eu).em).toBeNull(); });
  it('combustível curto marca a volta e pede litros que chegam ao fim', () => {
    const c = nova(); c.eu.pneus = novosPneus('duro'); c.eu.carro.litros = c.porVolta * 2.5; const p = planejar(c, c.eu);
    expect(p.em).not.toBeNull(); expect(p.em!).toBeLessThanOrEqual(1); expect(p.pedido.litros).toBeGreaterThan(c.porVolta * (4 - p.em!) - c.porVolta * (1.5 - p.em!));
  });
  it('liso na chuva forte vai para o box já nesta volta', () => { const c = nova({ cena: 'chuva', composto: 'medio', litros: 105 }); const p = planejar(c, c.eu); expect(p.em).toBe(0); expect(p.motivo).toBe('chuva'); expect(ehLiso(p.pedido.composto!)).toBe(false); });
  it('pista que seca pede pneu liso', () => { const c = nova({ cena: 'seca', composto: 'inter', litros: 105, voltas: 10 }); for (let i = 0; i < 1200; i++) c.ceu.passar(0.1); const p = planejar(c, c.eu); expect(p.motivo).toBe('seca'); expect(ehLiso(p.pedido.composto!)).toBe(true); });
  it('asa quebrada manda parar agora', () => { const c = nova(); c.eu.carro.dano = 0.6; const p = planejar(c, c.eu); expect(p.em).toBe(0); expect(p.motivo).toBe('asa'); expect(p.pedido.asa).toBe(true); });
  it('na última volta não manda parar', () => { const c = nova(); c.eu.volta = 4; c.eu.carro.dano = 0.6; expect(planejar(c, c.eu).em).toBeNull(); });
});
describe('corridas inteiras com chuva', () => {
  const corre = (cena: Opcoes['cena'], semente: number) => { const c = nova({ rivais: true, cena, semente }); let agua = 0, saiu = 0; while (c.fase !== 'fim' && c.tempo < 1100) { c.passar(c.eu.mente, PASSO); agua = Math.max(agua, c.ceu.agua); for (const e of c.eventos) if (e.tipo === 'seco') saiu++; } return { c, agua, saiu }; };
  it.each([['chega', 3], ['seca', 5], ['chuva', 9]] as const)('%s: todos chegam e quase todos trocam de pneu', (cena, s) => {
    const { c, agua, saiu } = corre(cena, s); if (import.meta.env.VITE_VER) console.log(cena, 'água', agua.toFixed(2), 'melhor', Math.min(...c.carros.map((q) => q.melhor ?? 999)).toFixed(1), c.classificacao().map((r) => `${r.total?.toFixed(0)}/${r.paradas}/${c.carros.find((q) => q.id === r.id)!.pneus.composto}`).join(' '));
    expect(c.fase).toBe('fim'); expect(saiu).toBe(0); expect(agua).toBeGreaterThan(0.25); expect(c.carros.filter((q) => q.paradas > 0).length).toBeGreaterThanOrEqual(9);
  });
});
