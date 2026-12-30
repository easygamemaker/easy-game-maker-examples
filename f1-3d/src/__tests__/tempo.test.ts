import { describe, expect, it } from 'vitest';
import { aderencia, fatorAgua, novosPneus, type Composto } from '../regras/pneus.ts';
import { Tempo, sortearCena, type Cena } from '../regras/tempo.ts';

const andar = (t: Tempo, seg: number): void => { for (let i = 0; i < seg * 4; i++) t.passar(0.25); };
const melhor = (agua: number): Composto => (['macio', 'medio', 'duro', 'inter', 'chuva'] as const).reduce((a, b) => (fatorAgua(b, agua) > fatorAgua(a, agua) ? b : a));

describe('tempo variável', () => {
  it('sol e nublado nunca molham a pista', () => { for (const cena of ['sol', 'nublado'] as const) { const t = new Tempo(cena, 5, 400); andar(t, 400); expect(t.agua).toBe(0); expect(t.chuva).toBe(0); } });
  it('quando a chuva chega, o céu fecha antes e a água sobe depois', () => {
    const t = new Tempo('chega', 5, 400); let nuvem = 0, chuva = 0, agua = 0;
    for (let s = 0; s < 400; s += 0.25) { t.passar(0.25); if (!nuvem && t.nuvem > 0.7) nuvem = s; if (!chuva && t.chuva > 0.1) chuva = s; if (!agua && t.agua > 0.2) agua = s; }
    expect(nuvem).toBeGreaterThan(60); expect(chuva).toBeGreaterThan(nuvem); expect(agua).toBeGreaterThan(chuva); expect(agua).toBeLessThan(300);
  });
  it('na cena que seca, começa molhado e termina seco', () => { const t = new Tempo('seca', 5, 400); expect(t.agua).toBeGreaterThan(0.4); andar(t, 390); expect(t.agua).toBeLessThan(0.05); });
  it('a previsão acerta o que vai acontecer e não mexe no agora', () => { const t = new Tempo('chega', 9, 400); andar(t, 100); const p = t.previsao(90), antes = t.agua; expect(t.agua).toBe(antes); andar(t, 90); expect(t.agua).toBeCloseTo(p, 1); });
  it('o trilho seca antes do resto da pista', () => { const t = new Tempo('seca', 5, 400); andar(t, 120); expect(t.aguaEm(0)).toBeLessThan(t.aguaEm(5)); });
  it('a mesma semente repete, e a maioria das corridas é seca', () => {
    const conta: Record<string, number> = {}; for (let s = 0; s < 1000; s++) { const c = sortearCena('variavel', s); expect(sortearCena('variavel', s)).toBe(c); conta[c] = (conta[c] ?? 0) + 1; }
    expect((conta.sol ?? 0) + (conta.nublado ?? 0)).toBeGreaterThan(500); expect(conta.chega).toBeGreaterThan(200); expect(conta.seca).toBeGreaterThan(60); expect(conta.chuva).toBeUndefined();
  });
  it('as opções fixas são respeitadas', () => { for (let s = 0; s < 50; s++) { expect(['sol', 'nublado']).toContain(sortearCena('seco', s)); expect(sortearCena('chuva', s)).toBe('chuva' satisfies Cena); } });
});
describe('pneus na água', () => {
  it('cada faixa de água tem o seu pneu', () => { expect(['macio', 'medio', 'duro']).toContain(melhor(0)); expect(melhor(0.25)).toBe('inter'); expect(melhor(0.85)).toBe('chuva'); });
  it('liso na chuva forte perde um terço da aderência ou mais', () => expect(fatorAgua('macio', 0.8)).toBeLessThan(0.67));
  it('sem água, os lisos ficam como sempre foram', () => { for (const c of ['macio', 'medio', 'duro'] as const) expect(aderencia(novosPneus(c), 0)).toBe(aderencia(novosPneus(c), 0, 0)); });
});
