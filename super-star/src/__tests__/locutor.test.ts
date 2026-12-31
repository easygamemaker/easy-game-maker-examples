import { describe, expect, test } from 'vitest';
import type { Evento, NomeEvento, Partida } from '../jogo/tipos.ts';
import { FALAS, golDo, TODAS } from '../som/falas.ts';
import { Locutor } from '../som/locutor.ts';
import { jogar, nova } from './ajuda.ts';

const DURA = Object.fromEntries(TODAS.map((f) => [f.id, 1.5]));
const evento = (nome: NomeEvento, time: 0 | 1 = 0, forca = 0.5): Evento => ({ nome, time, quem: 9, forca, t: 0 });
const correr = (l: Locutor, m: Partida, s: number): string[] => { const ditas: string[] = []; for (let t = 0; t < s; t += 1 / 60) { const f = l.passar(1 / 60, m); if (f) ditas.push(f.id.replace(/-\d+$/, '')); } return ditas; };
const cena = (): { l: Locutor; m: Partida } => { const m = nova(); m.fase = 'parando'; return { l: new Locutor(DURA, () => 0), m }; };
const marcar = (m: Partida, l: Locutor, time: 0 | 1): string[] => { m.placar[time]++; m.autor = time * 11 + 9; l.ouvir(evento('gol', time), m); return correr(l, m, 9); };

describe('locutor', () => {
  test('cada fala tem nome próprio e texto curto', () => { expect(new Set(TODAS.map((f) => f.id)).size).toBe(TODAS.length); for (const f of TODAS) expect(f.texto.length).toBeLessThan(90); });
  test('conta a história do placar: abre, empata e vira', () => {
    const { l, m } = cena(); expect(marcar(m, l, 0)).toEqual(['gol', 'camisa', 'abre']); expect(marcar(m, l, 1)).toEqual(['gol', 'camisa', 'empata']);
    expect(marcar(m, l, 1)).toEqual(['gol', 'camisa', 'vira']); expect(marcar(m, l, 1)).toEqual(['gol', 'camisa', 'amplia']); expect(marcar(m, l, 0)).toEqual(['gol', 'camisa', 'desconta']);
  });
  test('diz o número de quem marcou', () => { const { l, m } = cena(); m.placar[0] = 1; m.autor = 9; l.ouvir(evento('gol'), m); const ids: string[] = []; for (let t = 0; t < 5; t += 1 / 60) { const f = l.passar(1 / 60, m); if (f) ids.push(f.id); } expect(ids).toContain(`camisa-${m.atletas[9]!.num}`); });
  test('diz o time que marcou, com o artigo certo, e se cala quando o nome foi trocado', () => {
    const { l, m } = cena(); l.comecar('dia', ['nacoes-bra', '']); correr(l, m, 5); expect(marcar(m, l, 0)).toEqual(['gol', 'time-nacoes-bra', 'camisa', 'abre']); expect(marcar(m, l, 1)).toEqual(['gol', 'camisa', 'empata']);
    expect(['Argentina', 'Brasil', 'Portugal', 'Estados Unidos', 'RD do Congo', 'Rio Rubro-Negro'].map(golDo)).toEqual(['da Argentina', 'do Brasil', 'de Portugal', 'dos Estados Unidos', 'do Congo', 'do Rio Rubro Negro']);
  });
  test('golaço de falta ganha comentário', () => { const { l, m } = cena(); m.parada = { ...m.parada!, tipo: 'falta' }; l.ouvir(evento('corte'), m); m.placar[0] = 1; m.autor = 9; l.ouvir(evento('gol'), m); expect(correr(l, m, 9)).toContain('golFalta'); });
  test('o assunto do placar não se repete a toda hora', () => { const { l, m } = cena(); m.fase = 'jogo'; m.dono = null; m.relogio = 40; m.duracao = 9000; m.tempo = 100; const ditas = correr(l, m, 40); expect(ditas.filter((d) => d === 'zero')).toHaveLength(1); expect(ditas.filter((d) => d === 'papo').length).toBeGreaterThan(2); });
  test('gol contra não festeja o autor', () => { const { l, m } = cena(); m.placar[1] = 1; m.autor = 3; l.ouvir(evento('gol', 1), m); expect(correr(l, m, 6)).toEqual(['gol', 'contraGol', 'abre']); });
  test('o gol corta a fala do chute, e o lance comum não corta nada', () => {
    const { l, m } = cena(); l.ouvir(evento('chute'), m); expect(l.passar(1 / 60, m)).toEqual({ id: 'chute-1', corta: false }); l.ouvir(evento('escanteio'), m); expect(correr(l, m, 0.4)).toEqual([]);
    m.placar[0] = 1; l.ouvir(evento('gol'), m); const f = [1, 2, 3, 4, 5, 6, 7, 8].map(() => l.passar(1 / 60, m)).find(Boolean); expect(f?.corta).toBe(true);
  });
  test('não repete a fala enquanto houver outra', () => { const { l, m } = cena(), ids: string[] = []; for (let i = 0; i < FALAS.defesa.length; i++) { l.ouvir(evento('defesa'), m); for (let t = 0; t < 3; t += 1 / 60) { const f = l.passar(1 / 60, m); if (f) ids.push(f.id); } } expect(new Set(ids).size).toBe(FALAS.defesa.length); });
  test('fala que ficou velha não é dita', () => { const { l, m } = cena(); m.placar[0] = 1; l.ouvir(evento('gol'), m); correr(l, m, 0.3); l.ouvir(evento('lateral'), m); expect(correr(l, m, 9)).not.toContain('lateral'); });
  test('sem gravação, fica calado', () => { const { m } = cena(), l = new Locutor({}, () => 0); l.ouvir(evento('defesa'), m); expect(correr(l, m, 3)).toEqual([]); });
  test('na disputa, quem perde e quem converte têm fala própria', () => { const { l, m } = cena(); m.disputa = { feitos: [[], []], vez: 0, valeu: false, vencedor: null }; l.ouvir(evento('defesa', 1), m); expect(correr(l, m, 3)).toEqual(['perdeu']); l.ouvir(evento('gol'), m); expect(correr(l, m, 3)).toEqual(['converte']); });
  test('o fim combina com o placar', () => { for (const [a, b, fala] of [[1, 1, 'fimIgual'], [2, 1, 'fim'], [4, 0, 'goleada']] as const) { const { l, m } = cena(); m.placar = [a, b]; l.ouvir(evento('fim'), m); expect(correr(l, m, 3)).toEqual([fala]); } });
  test('numa partida inteira fala bastante, sem falar o tempo todo', () => {
    const m = nova({ duracao: 90, semente: 11 }), l = new Locutor(DURA, () => 0.4), assuntos = new Map<string, number>(); let falas = 0; l.comecar('chuva');
    jogar(m, 100, {}, () => { for (const e of m.eventos) if (e.t === m.tempo) l.ouvir(e, m); const f = l.passar(1 / 60, m); if (f) { falas++; const a = f.id.replace(/-\d+$/, ''); assuntos.set(a, (assuntos.get(a) ?? 0) + 1); } });
    expect(falas).toBeGreaterThan(14); expect(falas).toBeLessThan(45); expect(assuntos.size).toBeGreaterThan(7);
  }, 20_000);
});
