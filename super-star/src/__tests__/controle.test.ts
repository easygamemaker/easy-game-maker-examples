import { describe, expect, it } from 'vitest';
import { passo, SEM_ENTRADA } from '../jogo/partida.ts';
import { jogar, sozinho } from './ajuda.ts';
const dist = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

describe('controle com a bola', () => {
  it('conduz para a frente sem perder a bola', () => {
    for (const corre of [false, true]) { const { m, p } = sozinho({ 9: [-30, 0] }); let longe = 0; jogar(m, 4, { mx: 1, corre }, () => { longe = Math.max(longe, dist(p, m.bola)); expect(m.dono).toBe(p); }); expect(p.vx).toBeGreaterThan(corre ? 6.5 : 5); expect(longe).toBeLessThan(corre ? 2 : 1.6); }
  });
  it('vira para qualquer lado e a bola acompanha', () => {
    const { m, p } = sozinho({ 9: [0, 0] }); jogar(m, 1, { mx: 1 });
    for (const [mx, mz] of [[0, 1], [-1, 0], [0.7, -0.7], [-0.7, -0.7], [1, 0]] as const) { jogar(m, 1, { mx, mz }); expect(m.dono).toBe(p); expect((p.vx * mx + p.vz * mz) / Math.hypot(p.vx, p.vz)).toBeGreaterThan(0.95); }
  });
  it('responde ao comando em até 0,1 s', () => { const { m, p } = sozinho({ 9: [0, 0] }); jogar(m, 0.1, { mx: 1 }); expect(p.vx).toBeGreaterThan(1); });
  it('para com a bola no pé', () => { const { m, p } = sozinho({ 9: [0, 0] }); jogar(m, 1.5, { mx: 1 }); jogar(m, 1.5); expect(Math.hypot(p.vx, p.vz)).toBeLessThan(0.1); expect(dist(p, m.bola)).toBeLessThan(0.8); expect(m.dono).toBe(p); });
  it('passe chega no companheiro apontado', () => {
    for (const [x, z] of [[12, 0], [8, 9], [-10, -4], [0, 22]] as const) { const { m } = sozinho({ 9: [0, 0], 7: [x, z] }); const l = Math.hypot(x, z); passo(m, { ...SEM_ENTRADA, mx: x / l, mz: z / l, pedido: { acao: 'passe', forca: 0.4 } }); let chegou = false; jogar(m, 3.5, {}, () => { if (m.dono?.id === 7) chegou = true; }); expect(chegou).toBe(true); }
  });
  it('o passe sai em até 0,25 s', () => { const { m } = sozinho({ 9: [0, 0], 7: [12, 0] }); passo(m, { ...SEM_ENTRADA, mx: 1, pedido: { acao: 'passe', forca: 0.4 } }); let t = 0; while (m.dono && t < 1) { passo(m); t += 1 / 60; } expect(t).toBeLessThan(0.25); });
  it('lançamento sobe e alcança o companheiro', () => { const { m } = sozinho({ 9: [-10, 0], 7: [22, 10] }); let alto = 0, chegou = false; passo(m, { ...SEM_ENTRADA, mx: 0.95, mz: 0.3, pedido: { acao: 'lancamento', forca: 0.6 } }); jogar(m, 5, {}, () => { alto = Math.max(alto, m.bola.y); if (m.dono?.id === 7) chegou = true; }); expect(alto).toBeGreaterThan(3); expect(chegou).toBe(true); });
  it('enfiada cai na frente de quem corre', () => { const { m } = sozinho({ 9: [0, 0], 10: [8, 8], 12: [20, 28] }); passo(m, { ...SEM_ENTRADA, mx: 0.8, mz: 0.6, pedido: { acao: 'enfiada', forca: 0.4 } }); let x = 0; jogar(m, 3.5, {}, () => { if (!x && m.dono?.id === 10) x = m.atletas[10]!.x; }); expect(x).toBeGreaterThan(13); });
  it('chute sem goleiro acerta o gol quase sempre', () => { let gols = 0; for (let k = 0; k < 20; k++) { const { m } = sozinho({ 9: [38, k - 10] }); for (let i = 0; i < k * 7; i++) m.sorte(); passo(m, { ...SEM_ENTRADA, mx: 1, mz: k % 2 ? 0.5 : -0.5, pedido: { acao: 'chute', forca: 0.5 } }); jogar(m, 1.6); if (m.placar[0]) gols++; } expect(gols).toBeGreaterThanOrEqual(15); });
  it('a chuteira está na bola no instante do contato', () => { for (const v of [0, 1]) { const { m, p } = sozinho({ 9: [20, 0], 7: [30, 0] }); jogar(m, 1.2, { mx: v }); passo(m, { ...SEM_ENTRADA, mx: 1, pedido: { acao: 'passe', forca: 0.4 } }); while (p.gesto && !p.gesto.feito) { const g = p.gesto; if (g.alvo && g.t > g.chave - 1 / 60) expect(dist(g.alvo, m.bola)).toBeLessThan(0.35); passo(m); } } });
});
