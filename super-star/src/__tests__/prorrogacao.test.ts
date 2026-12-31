import { describe, expect, it } from 'vitest';
import { convertidos, decidida } from '../jogo/disputa.ts';
import { minuto, passo, segundoTempo, SEM_ENTRADA } from '../jogo/partida.ts';
import type { Partida } from '../jogo/tipos.ts';
import { nova } from './ajuda.ts';

const S = true, N = false;
const ate = (m: Partida, fases: Partida['fase'][], s = 400, cada?: () => void): void => { for (let i = 0; i < s * 60 && !fases.includes(m.fase); i++) { passo(m); cada?.(); } expect(fases).toContain(m.fase); };
/** Pula para o fim do tempo em curso. */
const acabar = (m: Partida): void => { m.relogio = 9999; m.bola.x = 0; m.tiro = null; if (m.fase !== 'jogo') m.fase = 'jogo'; m.parada = null; passo(m); };

describe('quando o jogo não pode empatar', () => {
  it('empate normal acaba em 90 minutos', () => { const m = nova(); acabar(m); expect(m.fase).toBe('intervalo'); segundoTempo(m); acabar(m); expect(m.fase).toBe('fim'); });
  it('empate que decide vai para a prorrogação de 15 em 15', () => { const m = nova({ decide: [0, 0], duracao: 90 }); acabar(m); segundoTempo(m); acabar(m); expect(m.fase).toBe('intervalo'); segundoTempo(m); expect(m.metade).toBe(3); expect(minuto(m)).toBe(90); m.relogio = 30; expect(minuto(m)).toBe(105); acabar(m); expect(m.fase).toBe('intervalo'); segundoTempo(m); expect(minuto(m)).toBe(105); m.placar = [1, 0]; acabar(m); expect(m.fase).toBe('fim'); });
  it('a ida conta: ganhar por 1 a 0 depois de perder por 1 a 0 também leva à prorrogação', () => { const m = nova({ decide: [0, 1] }); acabar(m); segundoTempo(m); m.placar = [1, 0]; acabar(m); expect(m.fase).toBe('intervalo'); const n = nova({ decide: [0, 1] }); acabar(n); segundoTempo(n); acabar(n); expect(n.fase).toBe('fim'); });
});
describe('pênaltis', () => {
  it('acaba quando não dá mais para alcançar', () => { expect(decidida([[S, S, S], [N, N, N]])).toBe(0); expect(decidida([[S, S, S], [N, N]])).toBe(null); expect(decidida([[S, S, S, S, S], [S, S, S, S]])).toBe(null); expect(decidida([[S, S, S, S, S], [S, S, S, S, N]])).toBe(0); expect(decidida([[S, S, S, S, S], [S, S, S, S, S]])).toBe(null); expect(decidida([[S, S, S, S, S, N], [S, S, S, S, S, S]])).toBe(1); expect(decidida([[N, N, N], [S, S, S]])).toBe(1); });
  it('os robôs disputam até sair um vencedor, sem mexer no placar', () => {
    let feitos = 0, total = 0;
    for (let semente = 1; semente <= 10; semente++) {
      const m = nova({ decide: [0, 0], semente }); m.metade = 4; m.placar = [1, 1]; segundoTempo(m); const cobradores = new Set<number>(); ate(m, ['fim'], 400, () => { if (m.parada) cobradores.add(m.parada.cobrador); });
      const d = m.disputa!; expect(m.placar).toEqual([1, 1]); expect(d.vencedor).toBe(convertidos(d.feitos[0]) > convertidos(d.feitos[1]) ? 0 : 1); expect(Math.abs(d.feitos[0].length - d.feitos[1].length)).toBeLessThanOrEqual(1); expect(cobradores.size).toBeGreaterThanOrEqual(6);
      for (const f of d.feitos) { feitos += convertidos(f); total += f.length; }
    }
    expect(feitos / total).toBeGreaterThan(0.55); expect(feitos / total).toBeLessThan(0.95);
  }, 20_000);
  it('quem joga só comanda a própria cobrança', () => {
    const m = nova({ decide: [0, 0], humano: 0, semente: 4 }); m.metade = 4; segundoTempo(m); let minhas = 0, paradas = 0;
    for (let i = 0; i < 60 * 300 && m.fase !== 'fim'; i++) { const minha = m.fase === 'cobranca' && m.disputa!.vez === 0, antes = m.atletas[m.humano.sel]!.x; passo(m, minha && m.faseT > 0.6 ? { ...SEM_ENTRADA, mx: 1, mz: 1, pedido: { acao: 'chute', forca: 0.5 } } : { ...SEM_ENTRADA, mx: -1 }); if (minha) minhas++; else if (m.fase === 'cobranca' && m.disputa!.vez === 1 && m.atletas[m.humano.sel]!.x === antes) paradas++; }
    expect(m.fase).toBe('fim'); expect(minhas).toBeGreaterThan(0); expect(paradas).toBeGreaterThan(30); expect(m.disputa!.feitos[0].length).toBeGreaterThanOrEqual(3);
  });
});
