import { describe, expect, it } from 'vitest';
import { BANDAS, CICLOS, giroParaRpm, misturar, sintetizar } from '../som/motor.ts';

const SR = 44100, rms = (x: Float32Array): number => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
/** Energia numa frequência que cabe um número inteiro de vezes no trecho. */
const tom = (x: Float32Array, voltas: number): number => { let a = 0, b = 0; for (let i = 0; i < x.length; i++) { const w = (2 * Math.PI * voltas * i) / x.length; a += x[i]! * Math.cos(w); b += x[i]! * Math.sin(w); } return Math.hypot(a, b) / x.length; };
describe('motor sintetizado', () => {
  it.each(BANDAS)('em %d rpm, a nota é a das dez explosões por ciclo', (rpm) => {
    const x = sintetizar(rpm, 1, SR); expect(x.length / SR).toBeCloseTo((CICLOS * 120) / rpm, 3);
    const nota = tom(x, CICLOS * 10); for (const fora of [7, 13]) expect(nota).toBeGreaterThan(tom(x, CICLOS * 10 + fora) * 4);
  });
  it('emenda sem estalo e com volume parelho', () => {
    for (const rpm of BANDAS) for (const gas of [0, 1] as const) { const x = sintetizar(rpm, gas, SR); let pior = 0; for (let i = 1; i < x.length; i++) pior = Math.max(pior, Math.abs(x[i]! - x[i - 1]!)); expect(Math.abs(x[0]! - x.at(-1)!)).toBeLessThanOrEqual(pior); expect(rms(x)).toBeCloseTo(0.2, 1); expect(Math.max(...x.map(Math.abs))).toBeLessThanOrEqual(1); }
  });
  it('sem acelerar o som é mais abafado', () => { const agudo = (x: Float32Array): number => { let s = 0; for (let i = 1; i < x.length; i++) s += (x[i]! - x[i - 1]!) ** 2; return s / x.length; }; expect(agudo(sintetizar(12000, 0, SR))).toBeLessThan(agudo(sintetizar(12000, 1, SR))); });
  it('a mistura usa só as duas faixas vizinhas, com potência constante', () => {
    for (let g = 0; g <= 1.001; g += 0.05) { const m = misturar(giroParaRpm(g)), vivas = m.filter((v) => v > 0.001); expect(vivas.length).toBeLessThanOrEqual(2); expect(m.reduce((s, v) => s + v * v, 0)).toBeCloseTo(1, 5); }
  });
});
