import { describe, expect, it } from 'vitest';
import { CAMPO, criarSorte } from '../jogo/campo.ts';
import { cometer, mostrar } from '../jogo/faltas.ts';
import { minuto, passo, segundoTempo, SEM_ENTRADA } from '../jogo/partida.ts';
import { criarParada, impedidosAgora, paradaDaFalta } from '../jogo/regras.ts';
import { preparar } from '../jogo/paradas.ts';
import { jogar, nova, sozinho } from './ajuda.ts';
import type { Partida, TipoParada } from '../jogo/tipos.ts';

const teve = (m: Partida, n: string): boolean => m.eventos.some((e) => e.nome === n);
const bola = (m: Partida, x: number, z: number, vx: number, vz: number, ultimo: number): void => { m.dono = null; m.ultimo = m.atletas[ultimo]!; Object.assign(m.bola, { x, z, vx, vz, y: 0.11, vy: 0 }); m.prevT = 0; };

describe('bola fora', () => {
  it('lateral é de quem não tocou por último', () => { const { m } = sozinho({ 9: [0, 0], 12: [30, 0] }); bola(m, 10, 33, 0, 12, 9); jogar(m, 0.5); expect(m.parada).toMatchObject({ tipo: 'lateral', time: 1 }); });
  it('escanteio quando a defesa toca por último', () => { const { m } = sozinho({ 9: [0, 0], 12: [30, 0] }); bola(m, 51, 12, 14, 0, 12); jogar(m, 0.4); expect(m.parada).toMatchObject({ tipo: 'escanteio', time: 0 }); expect(m.numeros[0].escanteios).toBe(1); });
  it('tiro de meta quando o ataque toca por último', () => { const { m } = sozinho({ 9: [0, 0], 12: [30, 0] }); bola(m, 51, 12, 14, 0, 9); jogar(m, 0.4); expect(m.parada).toMatchObject({ tipo: 'tiroMeta', time: 1 }); });
  it('gol conta, e quem levou dá a saída', () => { const { m } = sozinho({ 9: [0, 0], 7: [-20, 0], 12: [-5, 20], 13: [-8, -20] }); bola(m, 50, 0, 20, 0, 9); jogar(m, 0.4); expect(m.placar).toEqual([1, 0]); expect(m.fase).toBe('gol'); expect(m.parada!.time).toBe(1); });
});

describe('impedimento', () => {
  it('marca quem está além do penúltimo adversário e da bola', () => { const { m, p } = sozinho({ 9: [10, 0], 10: [40, 5], 8: [20, -5], 11: [51, 0], 12: [30, 0] }); expect(impedidosAgora(m, p)).toEqual([10]); });
  it('não existe no próprio campo', () => { const { m, p } = sozinho({ 9: [-30, 0], 10: [-10, 5], 11: [51, 0], 12: [-25, 0] }); expect(impedidosAgora(m, p)).toEqual([]); });
  it('apita quando o impedido toca na bola', () => { const { m } = sozinho({ 9: [20, 0], 10: [36, 0], 11: [51, 0], 12: [30, 25] }); passo(m, { ...SEM_ENTRADA, mx: 1, pedido: { acao: 'passe', forca: 0.4 } }); jogar(m, 2.5); expect(teve(m, 'impedimento')).toBe(true); expect(m.numeros[0].impedimentos).toBe(1); });
});

describe('faltas', () => {
  it('falta na área vira pênalti para o outro time', () => { const m = nova(); expect(paradaDaFalta(m, 1, 45, 5)).toMatchObject({ tipo: 'penalti', time: 0, x: CAMPO.meioX - CAMPO.marca }); expect(paradaDaFalta(m, 1, 20, 5)).toMatchObject({ tipo: 'falta', time: 0 }); });
  it('dois amarelos expulsam', () => { const m = nova(), p = m.atletas[14]!; mostrar(m, p, false); expect(p.expulso).toBe(false); mostrar(m, p, false); expect(p.expulso).toBe(true); expect(teve(m, 'vermelho')).toBe(true); });
  it('entrada muito dura dá vermelho direto', () => { const { m, p } = sozinho({ 9: [0, 0], 14: [-1, 0] }); cometer(m, m.atletas[14]!, p, 2); expect(m.atletas[14]!.expulso).toBe(true); expect(m.fase).toBe('parando'); });
  it('vantagem deixa o jogo seguir e volta se a posse se perder', () => { const { m, p } = sozinho({ 9: [0, 0], 7: [8, 0], 14: [-1, 0] }); m.sorte = () => 0.5; m.dono = m.atletas[7]!; cometer(m, m.atletas[14]!, p, 0.1); expect(m.fase).toBe('jogo'); expect(m.vantagem).not.toBeNull(); m.dono = m.atletas[14]!; m.atletas[14]!.x = 8; m.bola.x = 8.3; passo(m); expect(m.fase).toBe('parando'); expect(m.parada!.time).toBe(0); });
  it('carrinho por trás no portador derruba', () => { const { m, p } = sozinho({ 9: [0, 0], 14: [-3, 0.1] }); jogar(m, 0.8, { mx: 1 }); const q = m.atletas[14]!; q.x = p.x - 2; q.z = p.z; q.vx = 8; q.pedido = { acao: 'tesoura', forca: 0, mx: 1, mz: 0, vale: 1 }; let caiu = false; jogar(m, 1.2, { mx: 0.4 }, () => { if (p.gesto && ['atropelado', 'derrubado'].includes(p.gesto.nome)) caiu = true; }); expect(caiu).toBe(true); });
  it('simular longe de todos dá amarelo na maioria das vezes', () => { let n = 0; for (let k = 0; k < 40; k++) { const { m, p } = sozinho({ 9: [0, 0], 7: [-20, 0] }); m.sorte = criarSorte(k * 77 + 5); passo(m, { ...SEM_ENTRADA, pedido: { acao: 'simula', forca: 0 } }); if (p.amarelos) n++; } expect(n).toBeGreaterThan(24); });
});

describe('bola parada', () => {
  for (const [tipo, x, z] of [['saida', 0, 0], ['lateral', 10, 34], ['escanteio', 52.2, 33.7], ['tiroMeta', 47, 5], ['falta', 25, 8], ['penalti', 41.5, 0]] as [TipoParada, number, number][]) for (const time of [0, 1] as const) it(`${tipo} do time ${time} sai e o jogo continua`, () => {
    const m = nova({ semente: 9 }), s = tipo === 'tiroMeta' ? -m.sentido[time] : m.sentido[time]; m.parada = criarParada(tipo, time, x * s, z); preparar(m);
    for (const p of m.atletas) if (p.time !== time && !p.goleiro && tipo !== 'lateral' && tipo !== 'escanteio') expect(Math.hypot(p.x - x * s, p.z - z)).toBeGreaterThan(8.9);
    let saiu = false; jogar(m, 4.5, {}, () => { if (m.fase === 'jogo') saiu = true; }); expect(saiu).toBe(true);
  });
  it('quem joga cobra falta quando quiser', () => { const m = nova({ humano: 0 }); m.parada = criarParada('falta', 0, 25, 0); preparar(m); jogar(m, 5); expect(m.fase).toBe('cobranca'); passo(m, { ...SEM_ENTRADA, mx: 1, mz: 0.6, pedido: { acao: 'chute', forca: 0.7 } }); jogar(m, 1.2); expect(teve(m, 'chute')).toBe(true); });
});

describe('partida', () => {
  it('a mesma semente repete a partida', () => { const roda = (): string => { const m = nova({ semente: 21 }); jogar(m, 25); return [m.bola.x, m.atletas[8]!.x, m.placar].join(); }; expect(roda()).toBe(roda()); });
  it('vai até o fim, vira de lado no intervalo e nunca trava', () => {
    const m = nova({ semente: 4, duracao: 60 }); let parado = 0;
    for (let i = 0; i < 60 * 320 && m.fase !== 'fim'; i++) { passo(m); parado = m.fase === 'jogo' || m.fase === 'intervalo' ? 0 : parado + 1; expect(parado).toBeLessThan(60 * 11); if (m.fase === 'intervalo') { expect(m.sentido).toEqual([1, -1]); segundoTempo(m); expect(m.sentido).toEqual([-1, 1]); } expect(Number.isFinite(m.bola.x + m.bola.y)).toBe(true); }
    expect(m.fase).toBe('fim'); expect(minuto(m)).toBeGreaterThanOrEqual(90);
  });
  it('troca para o jogador mais perto na defesa', () => { const { m } = sozinho({ 9: [-30, 0], 5: [10, 0], 14: [12, 0] }); m.dono = m.atletas[14]!; m.ultimo = m.dono; Object.assign(m.bola, { x: 11.6, z: 0 }); m.humano.troca = 9; passo(m, { ...SEM_ENTRADA, troca: true }); expect(m.humano.sel).toBe(5); });
});
