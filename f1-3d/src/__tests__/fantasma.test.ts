import { describe, expect, it } from 'vitest';
import { FACIL } from '../regras/carro.ts';
import { Corrida, type Opcoes } from '../regras/corrida.ts';
import { Gravador, INTERVALO, ler, onde, type Fantasma } from '../regras/fantasma.ts';
import { Pista } from '../regras/pista.ts';
import { Tracado } from '../regras/tracado.ts';
import { circuito } from '../regras/circuitos.ts';

const PASSO = 1 / 120, pista = new Pista(circuito('serra')), geo = { pista, tracado: new Tracado(pista) };
const opcoes: Opcoes = { circuito: 'serra', voltas: 5, nivel: 0.5, semente: 3, ajudas: FACIL, rivais: false, equipe: 'solaris', piloto: 0, reabastece: false, robo: true, treino: true };
const reta = (tempo: number): Fantasma => { const g = new Gravador(); for (let t = 0; t <= tempo + 1e-6; t += PASSO) g.passar(t, t * 50, 0, 0); return g.fechar('serra', tempo); };

describe('fantasma', () => {
  it('repete o caminho gravado entre uma amostra e outra', () => {
    const f = reta(30); for (const t of [0, 0.03, 7.77, 29.5]) expect(onde(f, t)!.x).toBeCloseTo(t * 50, 0);
  });
  it('some depois do fim da volta', () => { expect(onde(reta(30), 30 + INTERVALO * 2)).toBeNull(); });
  it('gira pelo caminho mais curto', () => {
    const g = new Gravador(); g.passar(0, 0, 0, 3.1); g.passar(INTERVALO, 0, 0, -3.1); const r = onde(g.fechar('serra', INTERVALO), INTERVALO / 2)!.rumo; expect(Math.abs(Math.cos(r) + 1)).toBeLessThan(0.01);
  });
  it('volta igual do texto guardado, e o texto é pequeno', () => {
    const f = reta(80), texto = JSON.stringify(f); expect(ler(texto, 'serra')).toEqual(f); expect(texto.length).toBeLessThan(25000);
  });
  it('recusa texto estragado, de outro circuito ou com pontos faltando', () => {
    const f = reta(20); for (const t of [null, '', '{', '[]', 'null', JSON.stringify({ ...f, circuito: 'cidade' }), JSON.stringify({ ...f, tempo: -1 }), JSON.stringify({ ...f, pontos: [1, 2] }), JSON.stringify({ ...f, pontos: ['a', 0, 0] })]) expect(ler(t, 'serra')).toBeNull();
  });
});
describe('contra o relógio', () => {
  it('não acaba, não gasta combustível nem pneu e guarda a melhor volta', () => {
    const c = new Corrida(opcoes, geo), litros = c.eu.carro.litros; let voltas = 0;
    for (let i = 0; i < 120 * 60 * 9 && voltas < 6; i++) { c.passar(c.eu.mente, PASSO); voltas += c.eventos.filter((e) => e.tipo === 'volta').length; }
    expect(voltas).toBe(6); expect(c.fase).toBe('correndo'); expect(c.eu.carro.litros).toBe(litros); expect(Math.max(...c.eu.pneus.gasto)).toBeLessThan(0.05); expect(c.eu.melhor).toBeGreaterThan(50);
  });
  it('sair da pista anula a volta em vez de punir', () => {
    const c = new Corrida({ ...opcoes, robo: false }, geo), nada = { virar: 0, acelerar: 0, frear: 0, impulso: false, marcha: 0 as const }; while (c.fase === 'luzes') c.passar(nada, PASSO);
    expect(c.eu.anulada).toBe(false);
    for (let k = 0; k < 4; k++) { c.por(c.eu, 200, -10, 5); c.passar(nada, PASSO); c.por(c.eu, 200, 0, 5); c.passar(nada, PASSO); }
    expect(c.eu.anulada).toBe(true); expect(c.eu.punicao).toBe(0);
  });
  it('a volta anulada não vale como melhor, e a seguinte vale', () => {
    const c = new Corrida(opcoes, geo); const tempos: number[] = []; let marcou = false;
    for (let i = 0; i < 120 * 60 * 6 && tempos.length < 3; i++) { c.passar(c.eu.mente, PASSO); if (tempos.length === 1 && !marcou) { c.eu.anulada = true; marcou = true; } if (c.eventos.some((e) => e.tipo === 'volta')) { tempos.push(c.eu.ultima!); if (tempos.length === 2) expect(c.eu.melhor).toBe(tempos[0]); } }
    expect(c.eu.melhor).toBe(Math.min(tempos[0]!, tempos[2]!)); expect(c.eu.anulada).toBe(false);
  });
});
