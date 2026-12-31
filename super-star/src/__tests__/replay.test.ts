import { describe, expect, test } from 'vitest';
import { ANTES, DEPOIS, LENTO, Replay } from '../cena/replay.ts';
import { criarGesto } from '../jogo/gestos.ts';
import { distancia } from '../jogo/corpo.ts';
import { quemFesteja } from '../jogo/festa.ts';
import { criarParada } from '../jogo/regras.ts';
import { jogar, nova } from './ajuda.ts';

const REDE = { x: 53, y: 1, z: 0, vx: 20, vy: 0, vz: 0 };
/** Bola e atleta 9 andam um centímetro por passo; o gol sai no passo pedido. */
const gravado = (passos: number, gol: number): { r: Replay; m: ReturnType<typeof nova> } => {
  const r = new Replay(), m = nova(), p = m.atletas[9]!; p.gesto = criarGesto('chute');
  for (let i = 0; i < passos; i++) { m.bola.x = i / 100; p.x = i / 100; p.gesto.t = i / 60; r.gravar(m, i === gol, i === gol + 3 ? REDE : null); } return { r, m };
};
describe('replay', () => {
  test('só fica pronto um pouco depois do gol e para de gravar', () => { expect(gravado(200, 199).r.pronto).toBe(false); expect(gravado(200 + DEPOIS, 199).r.pronto).toBe(true); expect(gravado(600, 199).r.pronto).toBe(true); });
  test('começa antes do gol e dura o previsto, em câmera lenta', () => {
    const { r } = gravado(600, 300), b = { x: 0, set(x: number) { this.x = x; } }; r.comecar(); r.bola(b); expect(b.x).toBeCloseTo((300 - ANTES) / 100, 1);
    let s = 0; while (r.passar(1 / 60) && s < 20) s += 1 / 60; expect(s).toBeCloseTo((ANTES + DEPOIS) / 60 / LENTO, 0); r.bola(b); expect(b.x).toBeCloseTo((300 + DEPOIS) / 100, 1);
  });
  test('o gesto volta no tempo sem mexer no gesto da partida', () => { const { r, m } = gravado(400, 300), g = m.atletas[9]!.gesto!, fim = g.t; r.comecar(); const c = r.corpo(9); expect(c.gesto!.t).toBeCloseTo((300 - ANTES) / 60, 1); expect(c.gesto).not.toBe(g); expect(r.corpo(9).gesto).toBe(c.gesto); expect(g.t).toBe(fim); });
  test('a rede balança uma vez só', () => { const { r } = gravado(500, 300); r.comecar(); let n = 0; while (r.passar(1 / 60)) if (r.naRede()) n++; expect(n).toBe(1); });
  test('gol logo no começo mostra só o que houve', () => { const { r } = gravado(120, 30); r.comecar(); const b = { x: -1, set(x: number) { this.x = x; } }; r.bola(b); expect(b.x).toBe(0); expect(r.passar(1 / 60)).toBe(true); });
  test('pulado, não volta a abrir no mesmo gol', () => { const { r, m } = gravado(500, 300); r.comecar(); r.parar(); expect(r.rodando).toBe(false); r.gravar(m, false, null); expect(r.pronto).toBe(false); r.zerar(); for (let i = 0; i < 80; i++) r.gravar(m, i === 1, null); expect(r.pronto).toBe(true); });
});
describe('comemoração', () => {
  const golDe = (autor: number): ReturnType<typeof nova> => { const m = nova(); m.fase = 'gol'; m.faseT = 0; m.autor = autor; m.parada = criarParada('saida', 1, 0, 0); m.atletas.forEach((p, i) => { p.x = 20 + (i % 6) * 3; p.z = -8 + (i % 5) * 4; }); return m; };
  test('os companheiros chegam para o abraço, e os adversários não', () => {
    const m = golDe(9), q = m.atletas[9]!; jogar(m, 4.6); const perto = m.atletas.filter((p) => p !== q && distancia(p, q) < 5); expect(perto.filter((p) => p.time === 0).length).toBeGreaterThanOrEqual(3); expect(m.atletas.filter((p) => p.time === 1 && p.gesto?.nome.startsWith('festa'))).toHaveLength(0);
  });
  test('quem sofreu o gol se afasta da festa', () => { const m = golDe(9), q = m.atletas[9]!, z = m.atletas[15]!; z.x = q.x + 1; z.z = q.z + 1; jogar(m, 4.6); expect(distancia(z, q)).toBeGreaterThan(4); });
  test('gol contra: festeja o centroavante de quem ganhou o ponto', () => { expect(quemFesteja(golDe(14))?.id).toBe(9); expect(quemFesteja(golDe(9))?.id).toBe(9); });
  test('expulso não festeja', () => { const m = golDe(9); m.atletas[9]!.expulso = true; expect(quemFesteja(m)).toBeNull(); });
});
