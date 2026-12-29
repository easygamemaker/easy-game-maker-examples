import { describe, expect, test } from 'vitest';
import { abrir, confronto, guardar, novoCampeonato, registrar, type Guarda } from '../jogo/campeonato.ts';
import { DUPLAS } from '../jogo/equipes.ts';
import { novaCabeca, pensar } from '../jogo/ia.ts';
import { Partida } from '../jogo/partida.ts';

const memoria = (inicio: Record<string, string> = {}): Guarda & { dados: Record<string, string> } => {
  const dados = { ...inicio };
  return { dados, getItem: (k) => dados[k] ?? null, setItem: (k, v) => { dados[k] = v; }, removeItem: (k) => { delete dados[k]; } };
};
const robo = (p: Partida, segundos: number): string[] => {
  const c = p.atletas.map(novaCabeca), ev: string[] = [];
  for (let i = 0; i < segundos * 60; i++) { p.passar(p.atletas.map((a, k) => pensar(p, a, c[k]!, 0.6, 1 / 60))); ev.push(...p.eventos.map((e) => e.tipo)); }
  return ev;
};

describe('campeonato', () => {
  test('passa pelas três quadras com adversários diferentes e cada vez mais fortes', () => {
    for (const d of DUPLAS) {
      let c = novoCampeonato(d.id, 0.5);
      const vistos = [0, 1, 2].map(() => { const j = confronto(c)!; c = registrar(c, [21, 10]); return j; });
      expect(vistos.map((j) => j.quadra)).toEqual(['morro', 'orla', 'viaduto']);
      expect(new Set(vistos.map((j) => j.deles)).size).toBe(3);
      expect(vistos[0]!.nivel).toBeLessThan(vistos[1]!.nivel); expect(vistos[1]!.nivel).toBeLessThan(vistos[2]!.nivel);
      expect(c.campeao).toBe(true); expect(confronto(c)).toBeNull();
    }
  });
  test('derrota repete a mesma partida e conta a tentativa', () => {
    const c = registrar(registrar(novoCampeonato('mare', 0.5), [12, 8]), [5, 9]);
    expect(confronto(c)!.quadra).toBe('orla'); expect(c.derrotas).toBe(1); expect(c.placares).toEqual([[12, 8]]);
  });
  test('registrar não altera o campeonato recebido', () => {
    const c = novoCampeonato('vila', 0.5); registrar(c, [9, 3]);
    expect(c.placares).toEqual([]);
  });
  test('o progresso volta igual depois de fechar a página', () => {
    const m = memoria(), c = registrar(novoCampeonato('trilho', 0.9), [18, 11]);
    guardar(m, c);
    expect(abrir(m)).toEqual(c);
    guardar(m, null); expect(abrir(m)).toBeNull();
  });
  test('progresso estragado ou de outra versão é ignorado', () => {
    for (const texto of ['{', 'null', '{"dupla":"lakers"}', '{"versao":1,"dupla":"vila","base":"x","placares":[],"derrotas":0}', '{"versao":1,"dupla":"vila","base":0.5,"placares":[[1]],"derrotas":0}', '{"versao":1,"dupla":"vila","base":0.5,"placares":[[3,9]],"derrotas":0}']) expect(abrir(memoria({ 'street-campeonato': texto })), texto).toBeNull();
  });
  test('sem armazenamento o jogo segue sem progresso', () => {
    const quebrada: Guarda = { getItem: () => { throw new Error('bloqueado'); }, setItem: () => { throw new Error('bloqueado'); }, removeItem: () => { throw new Error('bloqueado'); } };
    expect(abrir(quebrada)).toBeNull(); expect(guardar(quebrada, novoCampeonato('vila', 0.5))).toBe(false);
  });
});

describe('treino', () => {
  test('sem relógio não acaba nem estoura a posse', () => {
    const p = new Partida({ duplas: [['duda', 'tiao'], ['iris', 'caju']], treino: true, semente: 2 }), ev = robo(p, 60);
    expect(p.fase).toBe('jogo'); expect(p.relogio).toBe(120); expect(ev).not.toContain('estouro');
  });
  test('com relógio e sem adversários termina no tempo, mesmo em zero a zero', () => {
    const p = new Partida({ duplas: [['duda', 'tiao'], []], treino: true, contaTempo: true, segundos: 3, semente: 2 });
    for (let i = 0; i < 60 * 4; i++) p.passar([]);
    expect(p.fase).toBe('fim'); expect(p.placar).toEqual([0, 0]);
  });
});

test('depois da buzina os vencedores comemoram e o placar não muda', () => {
  const p = new Partida({ duplas: [['duda', 'tiao'], ['iris', 'caju']], segundos: 1, semente: 3 });
  p.placar[0] = 7; p.placar[1] = 2;
  for (let i = 0; i < 60 * 12 && p.fase !== 'fim'; i++) p.passar([]);
  const placar = [...p.placar], festas = new Set<number>();
  for (let i = 0; i < 60 * 3; i++) { p.passar([]); for (const a of p.atletas) if (a.gesto?.tipo === 'festa') festas.add(a.id); }
  expect([...festas].sort()).toEqual([0, 1]); expect(p.placar).toEqual(placar);
});

test('bola de três rende um soco no ar que não tira o controle de quem joga', () => {
  const p = new Partida({ duplas: [['duda', 'tiao'], ['iris', 'caju']], treino: true, semente: 5 }), c = p.atletas.map(novaCabeca);
  let festa = null as null | (typeof p.atletas)[number];
  for (let i = 0; i < 60 * 240 && !festa; i++) { p.passar(p.atletas.map((a, k) => pensar(p, a, c[k]!, 0.6, 1 / 60))); festa = p.atletas.find((a) => a.gesto?.tipo === 'festa') ?? null; }
  expect(festa).not.toBeNull();
  const botao = { mx: 0, mz: 0, arrancar: false, arremessar: false, passar: false, roubar: true };
  p.passar(p.atletas.map((a) => (a === festa ? botao : { ...botao, roubar: false })));
  expect(festa!.gesto?.tipo).not.toBe('festa');
});

test('correr não corta o soco no ar', () => {
  const p = new Partida({ duplas: [['duda', 'tiao'], ['iris', 'caju']], treino: true, semente: 5 }), c = p.atletas.map(novaCabeca);
  const corre = { mx: 1, mz: 0, arrancar: false, arremessar: false, passar: false, roubar: false };
  let festa = null as null | (typeof p.atletas)[number];
  for (let i = 0; i < 60 * 240 && !festa; i++) { p.passar(p.atletas.map((a, k) => pensar(p, a, c[k]!, 0.6, 1 / 60))); festa = p.atletas.find((a) => a.gesto?.tipo === 'festa') ?? null; }
  for (let i = 0; i < 45; i++) p.passar(p.atletas.map((a) => (a === festa ? corre : { ...corre, mx: 0 })));
  expect(festa!.gesto?.tipo).toBe('festa');
});
