import { describe, expect, it } from 'vitest';
import { PASSO, RAIO_JOGADOR, chao, type Caixa } from '../logica';
import { ALTURA_DO_PULO, apoio, barrar, noChao, passarAltura, pedirPulo, type Altura } from '../pulo';

const mureta: Caixa = { min: { x: -0.6, y: 0, z: 3.3 }, max: { x: 0.6, y: 1.02, z: 3.5 } };
const passar = (a: Altura, segundos: number, x: number, z: (t: number) => number, caixas: readonly Caixa[] = []): Altura[] =>
  Array.from({ length: Math.round(segundos / PASSO) }).reduce<Altura[]>((l, _, n) => [...l, passarAltura(l.at(-1) ?? a, x, z(n * PASSO), caixas, PASSO)], []);

describe('pulo', () => {
  it('sobe pouco mais que uma mureta e volta ao chão em menos de um segundo', () => {
    const v = passar(pedirPulo(noChao(8)), 1, 0, () => 8);
    const topo = Math.max(...v.map((a) => a.y));
    expect(topo).toBeGreaterThan(1.1);
    expect(topo).toBeCloseTo(ALTURA_DO_PULO, 1);
    expect(v.at(-1)).toMatchObject({ y: 0, noAr: false });
    expect(v.filter((a) => a.impacto > 0)).toHaveLength(1);
  });

  it('a altura não depende dos quadros por segundo', () => {
    const topo = (dt: number): number => {
      let [a, alto] = [pedirPulo(noChao(8)), 0];
      for (let t = 0; t < 1; t += dt) {
        a = passarAltura(a, 0, 8, [], dt);
        alto = Math.max(alto, a.y);
      }
      return alto;
    };
    expect(Math.abs(topo(1 / 30) - topo(1 / 144))).toBeLessThan(0.03);
  });

  it('não pula de novo no ar, mas lembra o pedido feito logo antes de cair', () => {
    const subindo = passar(pedirPulo(noChao(8)), 0.2, 0, () => 8).at(-1) as Altura;
    const cedo = passar(pedirPulo(subindo), 1, 0, () => 8);
    expect(Math.max(...cedo.map((a) => a.y))).toBeLessThan(ALTURA_DO_PULO + 0.05);
    expect(cedo.at(-1)?.noAr).toBe(false);
    const caindo = passar(pedirPulo(noChao(8)), 0.64, 0, () => 8).at(-1) as Altura;
    expect(caindo.noAr).toBe(true);
    expect(passar(pedirPulo(caindo), 0.3, 0, () => 8).at(-1)?.y).toBeGreaterThan(0.5);
  });

  it('fica de pé em cima da mureta e cai ao sair dela', () => {
    const emCima = passar(pedirPulo(noChao(3.4)), 1, 0, () => 3.4, [mureta]);
    // Quem começa embaixo não atravessa a mureta: só o topo já ultrapassado segura.
    expect(emCima.at(-1)?.y).toBeCloseTo(1.02);
    const desce = passar(emCima.at(-1) as Altura, 1, 0, (t) => 3.4 + t * 3, [mureta]);
    expect(desce[8]?.noAr || desce[20]?.noAr).toBe(true);
    expect(desce.at(-1)).toMatchObject({ y: 0, noAr: false });
  });

  it('andando ao lado, o topo da mureta não puxa para cima', () => {
    expect(apoio(0, 3.4, 0, [mureta])).toBe(0);
    expect(apoio(0, 3.4, 1.05, [mureta])).toBe(1.02);
  });

  it('desce e sobe a escada correndo sem sair do chão', () => {
    for (const anda of [(t: number) => -5 - t * 6.8, (t: number) => -14 + t * 6.8]) {
      const v = passar(noChao(anda(0)), 1.3, 0, anda);
      expect(v.every((a) => !a.noAr)).toBe(true);
      expect(v.at(-1)?.y).toBeCloseTo(chao(anda(1.3 - PASSO)));
    }
  });

  it('pulando na escada nunca fica abaixo do degrau', () => {
    const anda = (t: number): number => -6.5 - t * 6;
    passar(pedirPulo(noChao(-6.5)), 1, 0, anda).forEach((a, n) => expect(a.y).toBeGreaterThanOrEqual(chao(anda(n * PASSO)) - 1e-6));
  });

  it('quem pula cedo demais para na frente da mureta em vez de afundar nela', () => {
    const mureta = [{ min: { x: -1, y: chao(0) - 0.2, z: -0.3 }, max: { x: 1, y: chao(0) + 1, z: 0.3 } }];
    const pes = chao(0) + 0.5;
    const fora = barrar(0, 0.4, pes, mureta);
    expect(fora.z).toBeCloseTo(0.3 + RAIO_JOGADOR);
    expect(fora.x).toBe(0);
    expect(barrar(0, 0.4, chao(0) + 1, mureta)).toEqual({ x: 0, z: 0.4 });
    expect(barrar(0, 0.4, pes - 5, mureta)).toEqual({ x: 0, z: 0.4 });
    expect(barrar(0, 2, pes, mureta)).toEqual({ x: 0, z: 2 });
  });
});
