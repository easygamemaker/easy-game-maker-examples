import { afterEach, describe, expect, it } from 'vitest';
import { abrirEdicao, conferir, elencoEditado, limpar, restaurar, salvarEdicao, trocarJogador, trocarTime, VAZIA } from '../dados/edicao.ts';
import { TIMES } from '../dados/times.ts';
import { clube, CLUBES, escalar, usarNomes } from '../jogo/clubes.ts';
import { chave } from '../campeonato/chave.ts';
import { criar, fechar, participantes, terminarSozinho } from '../campeonato/campeonato.ts';

const ID = 'brasil-rrn', T = TIMES.find((t) => t.id === ID)!;
afterEach(() => usarNomes(VAZIA));
describe('editor de nomes', () => {
  it('troca o time e a sigla em todo o jogo', () => { usarNomes(trocarTime(trocarTime(VAZIA, ID, 'nome', '  Meu   Time '), ID, 'sigla', 'mt-1x')); expect(clube(ID)).toMatchObject({ nome: 'Meu Time', sigla: 'MT1' }); expect(CLUBES.find((c) => c.id === ID)!.nome).toBe('Meu Time'); expect(CLUBES).toHaveLength(104); });
  it('troca o jogador e abrevia o novo nome', () => { usarNomes(trocarJogador(VAZIA, ID, 1, 'Roberto Carlos')); expect(escalar(clube(ID))[0]!.nome).toBe('R. Carlos'); });
  it('vazio ou igual ao original volta ao de fábrica, sem deixar resto salvo', () => { let e = trocarJogador(trocarTime(VAZIA, ID, 'nome', 'X'), ID, 9, 'Zeca Um'); expect(restaurar(e, ID)).toEqual(VAZIA); e = trocarTime(e, ID, 'nome', T.nome); e = trocarJogador(e, ID, 9, ' '); expect(e).toEqual(VAZIA); });
  it('marcação de página nunca passa', () => { expect(limpar('<img src=x onerror="a()">&\u0000\u202e', 40)).toBe('img src=x onerror=a()'); expect(limpar(3, 5)).toBe(''); expect(limpar("D'Ávila", 20)).toBe("D'Ávila"); expect([...limpar('😀'.repeat(50), 24)]).toHaveLength(24); });
  it('do que foi salvo, só entra o que existe', () => { const e = conferir({ v: 1, times: { [ID]: { nome: '<b>Oi</b>', sigla: 7 }, nada: { nome: 'x' }, __proto__: { nome: 'y' } }, jogadores: { [ID]: { 1: 'Zé', 99: 'Não', x: 'Não' }, nada: { 1: 'x' } } }); expect(e).toEqual({ v: 1, times: { [ID]: { nome: 'bOi/b' } }, jogadores: { [ID]: { 1: 'Zé' } } }); for (const x of [null, 3, [], { v: 2 }, { v: 1, times: 4, jogadores: [] }]) expect(conferir(x)).toEqual(VAZIA); });
  it('salva e abre de novo; armazenamento fechado não quebra', () => { let g = ''; const e = trocarTime(VAZIA, ID, 'nome', 'Meu Time'); expect(salvarEdicao(e, { setItem: (_, v) => { g = v; } })).toBe(true); expect(abrirEdicao({ getItem: () => g })).toEqual(e); expect(abrirEdicao({ getItem: () => '{' })).toEqual(VAZIA); expect(salvarEdicao(e, { setItem: () => { throw new Error('cheio'); } })).toBe(false); });
  it('time desconhecido não muda nada', () => { expect(trocarTime(VAZIA, 'x', 'nome', 'a')).toBe(VAZIA); expect(trocarJogador(VAZIA, 'x', 1, 'a')).toBe(VAZIA); expect(elencoEditado(T, VAZIA)).toHaveLength(26); });
});
describe('chave', () => {
  const novo = (liga: 'nacoes' | 'europa' | 'brasil') => criar({ liga, meu: participantes(liga)[0]!, semente: 11, nivel: 1, minutos: 3 });
  it('só aparece no mata-mata e já vem com as fases vazias', () => { let c = novo('nacoes'); expect(chave(c)).toEqual([]); for (let i = 0; i < 3; i++) c = fechar(c, null); const k = chave(c); expect(k.map((x) => x.jogos.length)).toEqual([16, 8, 4, 2, 1]); expect(k[0]!.jogos[0]!.gols).toBeNull(); expect(k[4]).toEqual({ nome: 'Final', jogos: [null] }); expect(chave(terminarSozinho(novo('brasil')))).toEqual([]); });
  it('quem passa aparece na coluna seguinte, até o campeão', () => { for (const liga of ['nacoes', 'europa'] as const) { const c = terminarSozinho(novo(liga)), k = chave(c); expect(k.map((x) => x.jogos.length)).toEqual(liga === 'nacoes' ? [16, 8, 4, 2, 1] : [8, 8, 4, 2, 1]); expect(k.at(-1)!.jogos[0]!.passou).toBe(c.campeao); for (let f = 0; f < k.length - 1; f++) for (const [i, j] of k[f]!.jogos.entries()) { const s = k[f + 1]!.jogos[k[f]!.nome === 'Repescagem' ? i : i >> 1]!; expect([s.a, s.b]).toContain(j!.passou); } } });
  it('entre a ida e a volta, mostra o placar da ida', () => { let c = novo('europa'); while (c.atual < 8) c = fechar(c, null); expect(chave(c)[0]!.jogos[0]!.gols).toBeNull(); c = fechar(c, null); const j = c.rodadas[8]!.jogos[0]!; expect(chave(c)[0]!.jogos[0]).toMatchObject({ a: j.fora, gols: [j.gols![1], j.gols![0]], passou: null }); });
});
