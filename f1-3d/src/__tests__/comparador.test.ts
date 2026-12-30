import { describe, expect, it } from 'vitest';
import { Comparador, Gravador, INTERVALO } from '../regras/fantasma.ts';
const L = 1000, g = new Gravador(); for (let t = 0; t <= 20 + 1e-6; t += INTERVALO / 2) g.passar(t, t * 50, 0, 0);
const f = g.fechar('serra', 20), c = new Comparador(f, (x) => x % L, L);
describe('diferença para o fantasma', () => {
  it('é zero no mesmo ritmo, positiva atrás e negativa na frente', () => { expect(c.diferenca(10, 500)).toBeCloseTo(0, 1); expect(c.diferenca(11, 500)).toBeCloseTo(1, 1); expect(c.diferenca(9.5, 500)).toBeCloseTo(-0.5, 1); });
  it('não salta quando o fantasma anda para trás ou cruza a linha', () => {
    const h = new Gravador(); [0, 5, 10, 8, 15, 20].forEach((x, i) => h.passar(i * INTERVALO, x, 0, 0)); const d = new Comparador(h.fechar('serra', 0.5), (x) => (x < 5 ? L - 1 : x), L); let antes = Infinity;
    for (let s = 1; s < 20; s++) { const v = d.diferenca(0, s); expect(v).toBeLessThanOrEqual(antes); antes = v; }
  });
});
