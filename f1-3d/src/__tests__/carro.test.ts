import { describe, expect, it } from 'vitest';
import { AMBIENTE, FACIL, REAL, novoCarro, passarCarro, type Comando } from '../regras/carro.ts';
import { PASSO } from '../regras/comum.ts';

const nada: Comando = { virar: 0, acelerar: 0, frear: 0, impulso: false, marcha: 0 };
const rodar = (c: ReturnType<typeof novoCarro>, cmd: Partial<Comando>, seg: number, ajudas = FACIL, amb = AMBIENTE) => {
  for (let i = 0; i < seg / PASSO; i++) passarCarro(c, { ...nada, ...cmd }, amb, ajudas, PASSO);
  return c;
};
const kmh = (c: { vx: number }) => c.vx * 3.6;

describe('física do carro', () => {
  it('chega a 200 km/h entre 4 e 7 segundos', () => {
    const c = novoCarro(); let t = 0;
    while (kmh(c) < 200 && t < 20) { rodar(c, { acelerar: 1 }, PASSO); t += PASSO; }
    expect(t).toBeGreaterThan(4); expect(t).toBeLessThan(7);
  });
  it('tem velocidade final entre 310 e 350 km/h', () => {
    const c = rodar(novoCarro(), { acelerar: 1 }, 45);
    expect(kmh(c)).toBeGreaterThan(310); expect(kmh(c)).toBeLessThan(350);
    expect(c.marcha).toBe(8);
  });
  it('freia de 300 a 0 em menos de 180 metros e não anda para trás sozinho', () => {
    const c = novoCarro(); c.vx = 300 / 3.6; const z = c.z;
    rodar(c, { frear: 1 }, 5);
    expect(c.z - z).toBeLessThan(180); expect(c.z - z).toBeGreaterThan(70);
  });
  it('faz curva rápida acima de 3 g e curva lenta abaixo de 2,5 g', () => {
    const alta = novoCarro(); alta.vx = 65; rodar(alta, { virar: 1, acelerar: 0.6 }, 1);
    expect(Math.abs(alta.gLado)).toBeGreaterThan(3);
    const baixa = novoCarro(); baixa.vx = 18; rodar(baixa, { virar: 1, acelerar: 0.2 }, 0.6);
    expect(Math.abs(baixa.gLado)).toBeLessThan(2.5);
  });
  it('vira para o lado pedido e fica estável com direção total em qualquer velocidade', () => {
    for (const v of [3, 8, 20, 45, 85]) {
      const c = novoCarro(); c.vx = v; rodar(c, { virar: 1, acelerar: 0.4 }, 0.4);
      expect(c.rumo).toBeGreaterThan(0);
      rodar(c, { virar: 1, acelerar: 0.4 }, 4);
      for (const n of [c.x, c.z, c.vx, c.vy, c.giro]) expect(Number.isFinite(n)).toBe(true);
      expect(Math.abs(c.vy)).toBeLessThan(12);
    }
  });
  it('sem ajudas, frear tudo na curva perde a direção', () => {
    const curva = (aj: typeof FACIL) => { const c = novoCarro(); c.vx = 55; rodar(c, { virar: 1, frear: 1 }, 0.8, aj); return Math.abs(c.rumo); };
    expect(curva(REAL)).toBeLessThan(curva(FACIL) * 0.8);
  });
  it('a grama reduz a aderência e a velocidade', () => {
    const grama = { ...AMBIENTE, aderencia: 0.45, arrasto: 0.35 };
    const a = novoCarro(), b = novoCarro(); a.vx = b.vx = 50;
    rodar(a, { acelerar: 1 }, 2); rodar(b, { acelerar: 1 }, 2, FACIL, grama);
    expect(b.vx).toBeLessThan(a.vx - 10);
  });
  it('tanque cheio acelera menos; vazio, o motor apaga', () => {
    const leve = novoCarro(), cheio = novoCarro(), seco = novoCarro(); leve.litros = 10; cheio.litros = 110; seco.litros = 0;
    for (const c of [leve, cheio, seco]) rodar(c, { acelerar: 1 }, 5);
    expect(leve.vx).toBeGreaterThan(cheio.vx); expect(seco.vx).toBeLessThan(1);
  });
  it('o impulso gasta a bateria e a freada devolve', () => {
    const c = novoCarro(); c.vx = 70; rodar(c, { acelerar: 1, impulso: true }, 4);
    const gasta = c.bateria; expect(gasta).toBeLessThan(0.8);
    rodar(c, { frear: 1 }, 1); expect(c.bateria).toBeGreaterThan(gasta);
  });
  it('dá ré depois de parado, segurando o freio', () => {
    const c = novoCarro(); rodar(c, { frear: 1 }, 2.5); expect(c.vx).toBeLessThan(-1); expect(c.vx).toBeGreaterThan(-8);
  });
  it('troca de marcha na mão', () => {
    const c = novoCarro(); c.vx = 40; rodar(c, { acelerar: 1 }, 0.1, { ...REAL }); const m = c.marcha;
    passarCarro(c, { ...nada, marcha: 1 }, AMBIENTE, REAL, PASSO); expect(c.marcha).toBe(m + 1);
  });
});
