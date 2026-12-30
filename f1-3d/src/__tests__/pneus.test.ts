import { describe, expect, it } from 'vitest';
import { COMPOSTOS, aderencia, desgastar, novosPneus } from '../regras/pneus.ts';

const andar = (id: 'macio' | 'medio' | 'duro', metros: number, uso = 0.7) => {
  const p = novosPneus(id); for (let i = 0; i < metros; i += 5) desgastar(p, 5, uso, uso, 0, 22_000, 0.08); return p;
};
describe('pneus', () => {
  it('macio gruda mais e dura menos', () => {
    expect(COMPOSTOS.macio.aderencia).toBeGreaterThan(COMPOSTOS.duro.aderencia);
    expect(Math.max(...andar('macio', 5000).gasto)).toBeGreaterThan(Math.max(...andar('duro', 5000).gasto));
  });
  it('gasto perde aderência, cada vez mais rápido no fim', () => {
    const p = novosPneus('medio'); p.calor = 1; const em = (g: number) => { p.gasto = [g, g, g, g]; return aderencia(p, 0); };
    expect(em(0) - em(0.5)).toBeLessThan(em(0.5) - em(1)); expect(em(1)).toBeGreaterThan(0.5);
  });
  it('frio segura menos', () => { const p = novosPneus('medio'); p.calor = 0; const frio = aderencia(p, 0); p.calor = 1; expect(aderencia(p, 0)).toBeGreaterThan(frio); });
  it('a curva para a esquerda gasta mais o lado direito', () => {
    const p = novosPneus('medio'); for (let i = 0; i < 500; i++) desgastar(p, 5, 0.8, 0.8, 1, 22_000, 0.08);
    expect(p.gasto[1]).toBeGreaterThan(p.gasto[0]); 
  });
  it('o macio não aguenta a corrida inteira e o duro quase chega ao fim', () => {
    expect(Math.max(...andar('macio', 22_000).gasto)).toBe(1); expect(Math.max(...andar('duro', 15_000).gasto)).toBeLessThan(1);
  });
});
