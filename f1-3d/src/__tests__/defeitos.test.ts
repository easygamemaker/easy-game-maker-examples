import { describe, expect, it } from 'vitest';
import { FACIL, REAL, type Comando } from '../regras/carro.ts';
import { PASSO } from '../regras/comum.ts';
import { Corrida, type Opcoes } from '../regras/corrida.ts';

const gas: Comando = { virar: 0, acelerar: 1, frear: 0, impulso: false, marcha: 0 }, nada = { ...gas, acelerar: 0 };
const nova = (o: Partial<Opcoes> = {}): Corrida => { const c = new Corrida({ circuito: 'serra', voltas: 5, nivel: 0.5, semente: 7, ajudas: FACIL, rivais: false, equipe: 'solaris', piloto: 0, reabastece: true, robo: false, ...o }); while (c.fase === 'luzes') c.passar(nada, PASSO); return c; };
const correr = (c: Corrida, seg: number, cmd: Comando): string[] => { const r: string[] = []; for (let i = 0; i < seg / PASSO && c.fase !== 'fim'; i++) { c.passar(cmd, PASSO); r.push(...c.eventos.map((e) => e.tipo)); } return r; };
const pneu = { composto: 'duro', litros: 20, asa: false } as const;

describe('defeitos achados na revisão', () => {
  it.each([-300, -200, -120, -8, 100])('pedir box tarde, em %d m, não prende o carro na pista e vale para a volta seguinte', (d) => {
    const c = nova(); c.por(c.eu, d, 0, 40); c.pedirBox(pneu); correr(c, 3, gas);
    expect(c.guiado(c.eu)).toBe(false); expect(c.eu.carro.vx).toBeGreaterThan(30); expect(c.eu.pedido).not.toBeNull();
  });
  it.each([['serra', 1], ['serra', 2], ['litoral', 1], ['litoral', 2], ['cidade', 1], ['cidade', 2]] as const)('nenhum carro do computador fica preso na via dos boxes: %s, sorteio %d', (circuito, semente) => {
      const c = nova({ circuito, semente, voltas: 3, rivais: true, robo: true }), naVia = new Map<number, number>(); let pior = 0;
      while (c.fase !== 'fim' && c.tempo < 500) { c.passar(nada, PASSO); for (const q of c.carros) { const t = c.naVia(q) ? (naVia.get(q.id) ?? 0) + PASSO : 0; naVia.set(q.id, t); pior = Math.max(pior, t); } }
      expect(c.fase).toBe('fim'); expect(pior).toBeLessThan(60);
  });
  it('quem levou uma volta fica atrás de quem completou todas', () => {
    const c = nova({ rivais: true }), [a, b, d] = [c.eu, c.carros[2]!, c.carros[3]!];
    Object.assign(a, { total: 400, completou: 5 }); Object.assign(b, { total: 405, completou: 4 }); Object.assign(d, { total: 410, completou: 5 });
    const r = c.classificacao().map((x) => x.id); expect(r.indexOf(d.id)).toBeLessThan(r.indexOf(b.id));
  });
  it('chegar seco ao box salva a corrida', () => {
    const c = nova(); c.por(c.eu, c.pista.box.ini - 30, 0, 40); c.pedirBox(pneu); c.eu.carro.litros = 0.02;
    const e = correr(c, 60, gas); expect(e).not.toContain('seco'); expect(e).toContain('liberado');
  });
  it('não dá para usar o resgate para sair da via dos boxes', () => { const c = nova({ ajudas: REAL }); c.por(c.eu, -200, c.pista.box.afastado, 10); c.resgatar(c.eu); expect(c.naVia(c.eu)).toBe(true); });
});
