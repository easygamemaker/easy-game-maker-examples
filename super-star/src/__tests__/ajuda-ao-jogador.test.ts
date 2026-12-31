import { describe, expect, it } from 'vitest';
import { escolherAlvo } from '../jogo/chutes.ts';
import { jogar, nova, sozinho } from './ajuda.ts';
describe('ajuda a quem joga', () => {
  it('entre dois companheiros na mesma direção, o passe procura o que está livre', () => {
    const { m, p } = sozinho({ 9: [0, 0], 8: [14, 1], 7: [13, 5], 12: [6, -0.5], 13: [45, 20] }); m.humano.time = 0;
    expect(escolherAlvo(m, p, 1, 0, 0.2, 'passe')!.id).toBe(7);
  });
  it('sem marcador no caminho, vale a direção apontada', () => { const { m, p } = sozinho({ 9: [0, 0], 8: [14, 0], 7: [13, 6] }); expect(escolherAlvo(m, p, 1, 0, 0.2, 'passe')!.id).toBe(8); });
  it('quem recebe vai ao encontro da bola mesmo com a direção do passe ainda apertada', () => {
    const { m, p } = sozinho({ 9: [0, 0], 8: [14, 3] }); p.pedido = { acao: 'passe', forca: 0.2, mx: 1, mz: 0, vale: 1 };
    let dominou = false; jogar(m, 2, { mx: 1, mz: 0 }, () => { if (m.dono?.id === 8) dominou = true; }); expect(dominou).toBe(true);
  });
  it('o time aperta o portador quando quem joga está longe do lance', () => {
    const { m } = sozinho({ 9: [20, 20], 3: [-20, 6], 4: [-30, -6], 20: [-12, 0] }, 9); const o = m.atletas[20]!; m.dono = o; m.ultimo = o; Object.assign(m.bola, { x: o.x - 0.4, z: o.z }); m.humano.troca = 9; let perto = 9; jogar(m, 2.5, {}, () => { perto = Math.min(perto, Math.hypot(m.atletas[3]!.x - m.bola.x, m.atletas[3]!.z - m.bola.z)); m.humano.troca = 9; }); expect(perto).toBeLessThan(2.5);
  });
});
it('correr atrás do portador leva quem joga para o lado do próprio gol', () => {
  const { m, p } = sozinho({ 9: [-15, 6], 20: [-8, 0] }), o = m.atletas[20]!; m.dono = o; m.ultimo = o; Object.assign(m.bola, { x: -8.4, z: 0 }); p.vx = 0;
  m.humano.troca = 9; for (let i = 0; i < 50; i++) { o.x -= 5 / 60; o.vx = -5; o.pensa = 9; o.cmd = { mx: -0.6, mz: 0, corre: false, encara: false }; m.dono = o; Object.assign(m.bola, { x: o.x - 0.4, z: 0, vx: -5 }); const d = Math.hypot(m.bola.x - p.x, m.bola.z - p.z); m.humano.troca = 9; m.humano.sel = 9; jogar(m, 1 / 60, { mx: (m.bola.x - p.x) / d, mz: (m.bola.z - p.z) / d, corre: true }); }
  expect(p.x).toBeLessThan(m.bola.x + 0.2);
});
describe('marcador e bola rápida', () => {
  const passa = (z: number): boolean => { const { m } = sozinho({ 9: [0, 0], 8: [40, 30], 20: [3, z] }); const o = m.atletas[20]!; o.livre = 0; m.dono = null; m.receptor = -1; Object.assign(m.bola, { x: 1, z: 0, vx: 18, vz: 0 }); m.humano.time = 0; const antes = m.eventos.length; for (let i = 0; i < 12; i++) { o.x = 3; o.z = z; o.vx = o.vz = 0; jogar(m, 1 / 60); } return m.eventos.length === antes; };
  it('na frente da bola, bloqueia', () => { let n = 0; for (let i = 0; i < 6; i++) if (!passa(0)) n++; expect(n).toBe(6); });
  it('a sessenta centímetros do caminho, não alcança', () => { expect(passa(0.62)).toBe(true); });
  it('perto do próprio gol um companheiro sempre aperta o portador', () => {
    const { m } = sozinho({ 9: [-38, 14.5], 3: [-44, 8], 4: [-44, -6], 20: [-38, 16] }, 9); const o = m.atletas[20]!; m.dono = o; m.ultimo = o; Object.assign(m.bola, { x: o.x - 0.4, z: o.z }); let perto = 9; jogar(m, 2.4, {}, () => { m.humano.troca = 9; m.humano.sel = 9; perto = Math.min(perto, Math.hypot(m.atletas[3]!.x - m.bola.x, m.atletas[3]!.z - m.bola.z)); }); expect(perto).toBeLessThan(4);
  });
});
it('a dificuldade escolhida vale para o adversário, não para os companheiros', () => {
  const facil = nova({ humano: 0, dificuldade: 0 }), craque = nova({ humano: 0, dificuldade: 3 });
  expect(facil.dif[0]).toEqual(craque.dif[0]); expect(facil.dif[1].vel).toBeLessThan(craque.dif[1].vel); expect(nova({ dificuldade: 0 }).dif[0].nome).toBe('Fácil');
});
