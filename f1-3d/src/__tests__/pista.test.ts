import { describe, expect, it } from 'vitest';
import { CIRCUITOS } from '../regras/circuitos.ts';
import { Pista } from '../regras/pista.ts';
import { Tracado } from '../regras/tracado.ts';

describe.each(CIRCUITOS)('circuito $nome', (c) => {
  const p = new Pista(c), t = new Tracado(p);
  it('tem de 4 a 5 km e nenhuma curva impossível', () => {
    expect(p.comprimento).toBeGreaterThan(4000);
    expect(p.comprimento).toBeLessThan(5100);
    expect(Math.max(...p.curva.map(Math.abs))).toBeLessThan(1 / 14);
  });
  it('não cruza a si mesmo', () => {
    let menor = Infinity;
    for (let i = 0; i < p.n; i += 3) for (let j = i + 3; j < p.n; j += 3) {
      const arco = Math.min(j - i, p.n - (j - i)) * p.passo;
      if (arco > 160) menor = Math.min(menor, Math.hypot(p.x[i]! - p.x[j]!, p.z[i]! - p.z[j]!));
    }
    expect(menor).toBeGreaterThan(45);
  });
  it('é reto e plano na largada e nos boxes', () => {
    for (let d = -470; d <= 370; d += 10) { const e = p.em(d); expect(Math.abs(e.curva)).toBeLessThan(0.0015); expect(Math.abs(e.y)).toBeLessThan(1); }
  });
  it('acha a posição de volta a partir do ponto no mundo', () => {
    for (const s of [0, 777, 2500, p.comprimento - 5]) {
      const m = p.mundo(s, 3.5), r = p.projetar(m.x, m.z);
      expect(Math.abs(p.diferenca(r.s, s))).toBeLessThan(0.6);
      expect(r.lado).toBeCloseTo(3.5, 0);
    }
  });
  it('a linha ideal fica dentro da pista e a volta dura de 60 a 110 segundos', () => {
    for (let s = 0; s < p.comprimento; s += 11) expect(Math.abs(t.lado(s))).toBeLessThanOrEqual(p.largura / 2 - 1.2);
    expect(t.tempoDeVolta).toBeGreaterThan(60);
    expect(t.tempoDeVolta).toBeLessThan(110);
  });
});

describe('via dos boxes', () => {
  const p = new Pista(CIRCUITOS[0]!);
  it('começa e termina na pista e corre separada no meio', () => {
    expect(p.box.desvio(p.box.ini)).toBeCloseTo(0);
    expect(p.box.desvio(p.box.fim)).toBeCloseTo(0);
    expect(Math.abs(p.box.desvio(0))).toBeGreaterThan(p.largura / 2 + 8);
  });
  it('dá uma vaga por equipe, sem sobrepor', () => {
    const v = [0, 1, 2, 3, 4, 5].map((k) => p.box.vaga(k));
    v.slice(1).forEach((d, i) => expect(Math.abs(d - v[i]!)).toBeGreaterThan(15));
  });
});
