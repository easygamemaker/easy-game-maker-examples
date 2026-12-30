import { describe, expect, it } from 'vitest';
import { PASSO } from '../regras/comum.ts';
import { LITROS_POR_SEGUNDO, TANQUE, novaParada, passarParada, type Pedido } from '../regras/box.ts';

const pedido: Pedido = { composto: 'duro', litros: 60, asa: false };
const ate = (p: ReturnType<typeof novaParada>, seg: number) => { for (let i = 0; i < seg / PASSO; i++) passarParada(p, PASSO); return p; };
const duracao = (q: Partial<Pedido>, noTanque = 0, extra = 0) => { const p = novaParada({ ...pedido, ...q }, noTanque, 0.5, extra); let t = 0; while (!p.livre && t < 60) { passarParada(p, PASSO); t += PASSO; } return t; };

describe('parada nos boxes', () => {
  it('só pneus leva de 2,2 a 3,5 segundos', () => { const t = duracao({ litros: 0 }); expect(t).toBeGreaterThan(2.1); expect(t).toBeLessThan(3.6); });
  it('com combustível leva de 5 a 9 segundos', () => { for (const l of [45, 60, 80]) { const t = duracao({ litros: l }); expect(t).toBeGreaterThan(4.7); expect(t).toBeLessThan(9.1); } });
  it('respeita 12 litros por segundo e o tamanho do tanque', () => {
    expect(LITROS_POR_SEGUNDO).toBe(12);
    const p = ate(novaParada({ ...pedido, litros: 100 }, 50, 0.5, 0), 20); expect(p.colocados).toBeCloseTo(TANQUE - 50, 3);
  });
  it('na ordem certa: sobe, tira, põe, desce, luz verde', () => {
    const p = novaParada(pedido, 0, 0.5, 0), ordem: string[] = [];
    for (let i = 0; i < 12 / PASSO; i++) { passarParada(p, PASSO); if (ordem.at(-1) !== p.fase) ordem.push(p.fase); }
    expect(ordem).toEqual(['sobe', 'solta', 'tira', 'poe', 'aperta', 'desce', 'espera', 'verde']);
  });
  it('trocar a asa ou parar torto demora mais', () => { expect(duracao({ litros: 0, asa: true })).toBeGreaterThan(duracao({ litros: 0 }) + 2); expect(duracao({ litros: 0 }, 0, 1.5)).toBeCloseTo(duracao({ litros: 0 }) + 1.5, 1); });
  it('sem troca nem combustível libera logo', () => expect(duracao({ composto: null, litros: 0 })).toBeLessThan(0.6));
});
