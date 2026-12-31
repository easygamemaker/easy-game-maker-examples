import { describe, expect, it } from 'vitest';
import { criar, fechar, participantes, proximo, simular, tabela, tabelasDosGrupos, terminarSozinho, vencedor, vivo } from '../campeonato/campeonato.ts';
import { abrir, salvar, valido } from '../campeonato/guardar.ts';
import { cruzar } from '../campeonato/sorteio.ts';
import { classificar } from '../campeonato/tabela.ts';
import type { Ajustes, Campeonato, Jogo } from '../campeonato/tipos.ts';
import { criarSorte } from '../jogo/campo.ts';

const novo = (liga: Ajustes['liga'], o: Partial<Ajustes> = {}): Campeonato => criar({ liga, meu: participantes(liga)[0]!, semente: 11, nivel: 1, minutos: 3, ...o });
const deTime = (c: Campeonato, id: string): Jogo[] => c.rodadas.flatMap((r) => r.jogos).filter((j) => j.casa === id || j.fora === id);
const jogo = (casa: string, fora: string, a: number, b: number): Jogo => ({ casa, fora, gols: [a, b] });

describe('classificação', () => {
  it('Brasil desempata por vitórias antes do saldo', () => expect(classificar('brasil', ['a', 'b', 'c', 'd'], [jogo('a', 'c', 1, 0), jogo('c', 'a', 1, 0), jogo('d', 'a', 1, 0), jogo('b', 'c', 5, 5), jogo('b', 'd', 2, 2), jogo('d', 'b', 0, 0)], 1).filter((l) => 'ab'.includes(l.id)).map((l) => [l.id, l.pts])).toEqual([['a', 3], ['b', 3]]));
  it('Europa desempata por saldo', () => expect(classificar('europa', ['a', 'b', 'c', 'd'], [jogo('a', 'c', 1, 0), jogo('b', 'd', 4, 0)], 1).map((l) => l.id).slice(0, 2)).toEqual(['b', 'a']));
  it('na copa, o confronto direto vale mais que o saldo', () => expect(classificar('nacoes', ['a', 'b', 'c', 'd'], [jogo('a', 'b', 1, 0), jogo('b', 'c', 6, 0), jogo('c', 'a', 1, 0), jogo('b', 'd', 0, 0), jogo('a', 'd', 0, 0), jogo('c', 'd', 0, 3)], 1).slice(1, 3).map((l) => l.id)).toEqual(['a', 'b']));
  it('empate total sai por sorteio repetível', () => { const f = (): string[] => classificar('europa', ['a', 'b', 'c'], [], 7).map((l) => l.id); expect(f()).toEqual(f()); });
});
describe('Liga Brasil', () => {
  it('38 rodadas de dez jogos, 19 em casa, todos contra todos duas vezes', () => { const c = novo('brasil'); expect(c.rodadas).toHaveLength(38); for (const id of participantes('brasil')) { const j = deTime(c, id); expect(j).toHaveLength(38); expect(j.filter((x) => x.casa === id)).toHaveLength(19); expect(new Set(j.map((x) => `${x.casa}${x.fora}`)).size).toBe(38); } for (const r of c.rodadas) expect(new Set(r.jogos.flatMap((j) => [j.casa, j.fora])).size).toBe(20); });
  it('temporada curta tem 19, com mando equilibrado', () => { const c = novo('brasil', { curta: true }); expect(c.rodadas).toHaveLength(19); for (const id of participantes('brasil')) { const n = deTime(c, id).filter((j) => j.casa === id).length; expect(n).toBeGreaterThanOrEqual(9); expect(n).toBeLessThanOrEqual(10); } });
  it('o campeão é o líder da tabela', () => { const c = terminarSozinho(novo('brasil', { curta: true })); expect(c.campeao).toBe(tabela(c)[0]!.id); expect(fechar(c, null)).toBe(c); expect(proximo(c)).toBeNull(); });
});
describe('Taça Continental', () => {
  it('oito jogos por time, quatro em casa, sem repetir adversário, dois por pote', () => { for (let semente = 1; semente <= 40; semente++) { const c = novo('europa', { semente }), ids = participantes('europa'); expect(c.rodadas).toHaveLength(8); for (const r of c.rodadas) expect(new Set(r.jogos.flatMap((j) => [j.casa, j.fora])).size).toBe(36); for (const id of ids) { const j = deTime(c, id), contra = j.map((x) => (x.casa === id ? x.fora : x.casa)); expect(j.filter((x) => x.casa === id)).toHaveLength(4); expect(new Set(contra).size).toBe(8); for (let p = 0; p < 4; p++) expect(contra.filter((o) => Math.floor(ids.indexOf(o) / 9) === p)).toHaveLength(2); } } });
  it('chave: repescagem do 9º ao 24º, oitavas com os oito primeiros, final única', () => {
    let c = novo('europa'); while (c.rodadas.length === 8) c = fechar(c, null); const t = tabela(c).map((l) => l.id), rep = c.rodadas[9]!;
    expect(rep.jogos.map((j) => j.casa).sort()).toEqual(t.slice(8, 16).sort()); expect(rep.jogos.map((j) => j.fora).sort()).toEqual(t.slice(16, 24).sort());
    c = fechar(fechar(c, null), null); expect(c.rodadas[11]!.jogos.map((j) => j.casa).sort()).toEqual(t.slice(0, 8).sort());
    c = terminarSozinho(c); expect(c.rodadas).toHaveLength(17); expect(c.rodadas.at(-1)).toMatchObject({ nome: 'Final', fase: 'mata' }); expect(c.rodadas.at(-1)!.jogos).toHaveLength(1);
  });
  it('quem está entre os oito primeiros folga na repescagem e continua vivo', () => { let c = novo('europa'); while (c.atual < 8) { const p = proximo(c)!; expect(p.decide).toBe(false); c = fechar(c, { gols: [5, 0] }); } expect(tabela(c)[0]!.id).toBe(c.meu); expect(proximo(c)).toBeNull(); expect(vivo(c)).toBe(true); c = fechar(fechar(c, null), null); expect(proximo(c)).not.toBeNull(); });
  it('a soma dos dois jogos decide', () => { let c = novo('europa'); while (c.atual < 8) c = fechar(c, { gols: [5, 0] }); c = fechar(fechar(c, null), null); c = fechar(c, { gols: [0, 2] }); const p = proximo(c)!; expect(p).toMatchObject({ decide: true, casa: true, ida: [0, 2] }); expect(() => fechar(c, { gols: [2, 0] })).toThrow('sem vencedor'); expect(vivo(fechar(c, { gols: [2, 0], pen: [4, 3] }))).toBe(true); expect(vivo(fechar(c, { gols: [1, 0] }))).toBe(false); });
});
describe('Copa das Nações', () => {
  it('doze grupos de quatro com um time de cada pote', () => { const c = novo('nacoes'), ids = participantes('nacoes'), g = tabelasDosGrupos(c); expect(g).toHaveLength(12); for (const l of g) expect(l.map((x) => Math.floor(ids.indexOf(x.id) / 12)).sort()).toEqual([0, 1, 2, 3]); expect(c.rodadas.every((r) => r.jogos.length === 24)).toBe(true); });
  it('passam os dois primeiros e os oito melhores terceiros, sem reencontro na primeira fase', () => { for (let semente = 1; semente <= 60; semente++) { let c = novo('nacoes', { semente }); for (let i = 0; i < 3; i++) c = fechar(c, null); const g = tabelasDosGrupos(c), de = new Map(g.flatMap((l, i) => l.map((x) => [x.id, i]))), r = c.rodadas[3]!, vai = r.jogos.flatMap((j) => [j.casa, j.fora]); expect(new Set(vai).size).toBe(32); for (const l of g) { expect(vai).toContain(l[0]!.id); expect(vai).toContain(l[1]!.id); expect(vai).not.toContain(l[3]!.id); } for (const j of r.jogos) expect(de.get(j.casa)).not.toBe(de.get(j.fora)); } });
  it('o título exige oito jogos', () => { let c = novo('nacoes'), n = 0; while (!c.campeao) { c = fechar(c, proximo(c) ? { gols: [2, 0] } : null); n++; } expect(n).toBe(8); expect(c.campeao).toBe(c.meu); expect(vivo(c)).toBe(true); expect(c.rodadas.map((r) => r.jogos.length)).toEqual([24, 24, 24, 16, 8, 4, 2, 1]); });
  it('perder no mata-mata elimina, e o resto segue sem mim', () => { let c = novo('nacoes'); for (let i = 0; i < 3; i++) c = fechar(c, { gols: [3, 0] }); c = fechar(c, { gols: [1, 1], pen: [3, 4] }); expect(vivo(c)).toBe(false); expect(proximo(c)).toBeNull(); const f = terminarSozinho(c); expect(f.campeao).not.toBe(c.meu); });
  it('chave impossível avisa', () => expect(() => cruzar(['a'], ['b'], new Map([['a', 1], ['b', 1]]))).toThrow('impossível'));
});
describe('simulação', () => {
  it('o mais forte ganha mais, mas não sempre, e a média de gols é de futebol', () => { const r = criarSorte(4), n = 4000; let v = 0, d = 0, gols = 0; for (let i = 0; i < n; i++) { const [a, b] = simular('nacoes-bra', 'nacoes-uzb', r, true); gols += a + b; if (a > b) v++; else if (b > a) d++; } expect(v / n).toBeGreaterThan(0.55); expect(d / n).toBeGreaterThan(0.08); expect(gols / n).toBeGreaterThan(2.3); expect(gols / n).toBeLessThan(3.4); });
  it('a mesma semente repete o campeonato, e outra muda', () => { const f = (semente: number): string => JSON.stringify(terminarSozinho(novo('nacoes', { semente }))); expect(f(5)).toBe(f(5)); expect(f(5)).not.toBe(f(6)); });
  it('o visitante registra os próprios gols primeiro', () => { let c = novo('brasil'); while (proximo(c)!.casa) c = fechar(c, null); const f = fechar(c, { gols: [3, 1] }), j = f.rodadas[c.atual]!.jogos.find((x) => x.fora === c.meu)!; expect(j.gols).toEqual([1, 3]); });
  it('todo confronto eliminatório tem vencedor', () => { for (const liga of ['nacoes', 'europa'] as const) for (let semente = 1; semente < 12; semente++) { const c = terminarSozinho(novo(liga, { semente })); for (const r of c.rodadas) if (r.fase === 'mata') for (const j of r.jogos) expect([j.casa, j.fora]).toContain(vencedor(c, r, j)); } });
  it('recusa time de outra competição', () => expect(() => novo('brasil', { meu: 'nacoes-bra' })).toThrow('não disputa'));
});
describe('salvar', () => {
  const caixa = (): Storage => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as unknown as Storage; };
  it('volta igual ao que foi salvo, um por competição', () => { const s = caixa(); for (const l of ['brasil', 'europa', 'nacoes'] as const) { const c = fechar(novo(l), null); expect(salvar(c, s)).toBe(true); expect(abrir(l, s)).toEqual(c); const f = terminarSozinho(c); salvar(f, s); expect(abrir(l, s)).toEqual(f); } });
  it('dado estragado é ignorado', () => { const c = novo('brasil'), ruins: unknown[] = [null, 3, {}, { ...c, v: 2 }, { ...c, liga: 'europa' }, { ...c, meu: 'x' }, { ...c, atual: 99 }, { ...c, atual: 1 }, { ...c, atual: 38 }, { ...c, rodadas: [] }, { ...c, rodadas: [{ nome: 'x', fase: 'liga', jogos: [null] }] }, { ...c, rodadas: [{ nome: 'x', fase: 'liga', jogos: [{ casa: '<b>', fora: c.meu }] }] }]; for (const x of ruins) expect(valido(x, 'brasil')).toBe(false); expect(abrir('brasil', { getItem: () => '{' })).toBeNull(); expect(salvar(c, { setItem: () => { throw new Error('cheio'); } })).toBe(false); });
});
