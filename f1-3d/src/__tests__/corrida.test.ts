import { describe, expect, it } from 'vitest';
import { FACIL, REAL } from '../regras/carro.ts';
import { PASSO } from '../regras/comum.ts';
import { Corrida, type Opcoes } from '../regras/corrida.ts';
import type { Comando } from '../regras/carro.ts';

const nada: Comando = { virar: 0, acelerar: 0, frear: 0, impulso: false, marcha: 0 };
const nova = (o: Partial<Opcoes> = {}) => new Corrida({ circuito: 'serra', voltas: 3, nivel: 0.5, semente: 7, ajudas: FACIL, rivais: true, equipe: 'solaris', piloto: 0, reabastece: true, robo: false, ...o });
const correr = (c: Corrida, seg: number, cmd: Comando = nada) => { const eventos: string[] = []; for (let i = 0; i < seg / PASSO && c.fase !== 'fim'; i++) { c.passar(cmd, PASSO); eventos.push(...c.eventos.map((e) => e.tipo)); } return eventos; };

describe('largada', () => {
  it('acende cinco luzes e só então libera', () => {
    const c = nova(); expect(c.fase).toBe('luzes'); correr(c, 4.9, { ...nada, acelerar: 1 });
    expect(c.luzes).toBe(4); expect(c.eu.carro.vx).toBe(0);
    const e = correr(c, 5, { ...nada, acelerar: 1 }); expect(e).toContain('largou'); expect(c.eu.carro.vx).toBeGreaterThan(10);
  });
  it('sem ajudas, queimar a largada custa 5 segundos', () => {
    const c = nova({ ajudas: REAL }); expect(correr(c, 4, { ...nada, acelerar: 1 })).toContain('queimou'); expect(c.eu.punicao).toBe(5);
  });
  it('doze carros em posições diferentes', () => { const c = nova(); expect(c.carros).toHaveLength(12); expect(new Set(c.carros.map((x) => x.posicao)).size).toBe(12); });
});

describe('corrida inteira do computador', () => {
  const c = nova({ robo: true }), eventos = correr(c, 700);
  it('termina com todos classificados e volta em tempo plausível', () => {
    expect(c.fase).toBe('fim');
    expect(c.classificacao().filter((r) => r.total !== null).length).toBeGreaterThanOrEqual(11);
    const melhor = Math.min(...c.carros.map((x) => x.melhor ?? 999)); expect(melhor).toBeGreaterThan(60); expect(melhor).toBeLessThan(125);
  });
  it('quase todos param nos boxes e ninguém fica sem combustível', () => {
    expect(c.carros.filter((x) => x.paradas > 0).length).toBeGreaterThanOrEqual(10);
    expect(eventos).not.toContain('seco');
  });
  it('a ordem final segue o tempo total com punições', () => {
    const t = c.classificacao().map((r) => r.total).filter((x): x is number => x !== null); expect([...t].sort((a, b) => a - b)).toEqual(t);
  });
});

describe('regras', () => {
  const livre = (o: Partial<Opcoes> = {}) => { const c = nova({ rivais: false, ...o }); correr(c, 9); return c; };
  it('sair com as quatro rodas avisa e, na terceira vez, pune', () => {
    const c = livre({ ajudas: REAL }); const e: string[] = [];
    for (let k = 0; k < 3; k++) { c.por(c.eu, 1200 + k * 60, 9.5, 30); e.push(...correr(c, 0.6)); c.por(c.eu, 1230 + k * 60, 0, 30); e.push(...correr(c, 0.3)); }
    expect(e.filter((x) => x === 'limite')).toHaveLength(3); expect(c.eu.punicao).toBe(5);
  });
  it('cortar caminho não conta volta', () => { const c = livre(); c.por(c.eu, c.pista.comprimento - 20, 0, 60); correr(c, 1, { ...nada, acelerar: 1 }); expect(c.eu.volta).toBe(0); });
  it('bater no muro para o carro, gasta a asa e não atravessa', () => {
    const c = livre({ ajudas: REAL }); c.por(c.eu, 1500, 0, 50, 1.2); const e = correr(c, 2);
    expect(e).toContain('batida'); expect(c.eu.carro.dano).toBeGreaterThan(0); expect(Math.abs(c.eu.lado)).toBeLessThanOrEqual(c.pista.muro + 0.1);
  });
  it('dois carros no mesmo lugar se separam', () => {
    const c = nova(); correr(c, 10); const [a, b] = [c.carros[3]!, c.carros[4]!]; c.por(a, 1500, 0, 30); c.por(b, 1501, 0.3, 30); correr(c, 1);
    expect(Math.hypot(a.carro.x - b.carro.x, a.carro.z - b.carro.z)).toBeGreaterThan(1.7);
  });
  it('sem combustível a corrida acaba', () => { const c = livre(); c.eu.carro.litros = 0; const e = correr(c, 60); expect(e).toContain('seco'); expect(c.fase).toBe('fim'); expect(c.classificacao().find((r) => r.id === c.eu.id)!.total).toBeNull(); });
  it('com ajuda, o pedido leva ao box, troca o pneu, abastece e devolve à pista', () => {
    const c = livre({ voltas: 5 }); c.pedirBox({ composto: 'duro', litros: 40, asa: false }); c.eu.carro.litros = 20;
    c.por(c.eu, c.pista.comprimento + c.pista.box.ini - 60, 0, 55); const e = correr(c, 45, { ...nada, acelerar: 1 });
    expect(e).toContain('parou'); expect(e).toContain('liberado'); expect(e).toContain('voltou');
    expect(c.eu.pneus.composto).toBe('duro'); expect(c.eu.carro.litros).toBeGreaterThan(50); expect(c.eu.paradas).toBe(1); expect(c.eu.volta).toBe(0);
  });
  it('acima do limite na via dos boxes há punição sem ajuda', () => {
    const c = livre({ ajudas: REAL }); c.pedirBox({ composto: 'duro', litros: 0, asa: false }); c.por(c.eu, c.pista.comprimento - 250, c.pista.box.desvio(-250), 45);
    expect(correr(c, 1, { ...nada, acelerar: 1 })).toContain('excesso'); expect(c.eu.punicao).toBe(5);
  });
  it('a mesma semente repete a mesma corrida', () => {
    const f = () => { const c = nova({ robo: true, semente: 21 }); correr(c, 25); return c.carros.map((x) => [x.carro.x, x.carro.z]); }; expect(f()).toEqual(f());
  });
});
