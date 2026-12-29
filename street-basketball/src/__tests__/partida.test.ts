import { describe, expect, it } from 'vitest';
import { lancar, passarBola, type Batida } from '../jogo/bola.ts';
import { duracao, lugar, maoNaChave, novoGesto, quandoSolta, subida, tempoNaCaptura, tempoNoJogo } from '../jogo/gestos.ts';
import { novaCabeca, pensar } from '../jogo/ia.ts';
import { NADA, Partida, type Evento } from '../jogo/partida.ts';
import { ARO_X, ARO_Y, LADO, MEIO, PASSO } from '../jogo/quadra.ts';

const D = [['duda', 'tiao'], ['duda', 'tiao']] as const;

function jogar(semente: number, nivel: readonly [number, number], segundos = 120): { p: Partida; ev: Evento[]; quadros: number } {
  const p = new Partida({ duplas: D, semente, segundos }), c = p.atletas.map(novaCabeca), ev: Evento[] = [];
  let q = 0;
  for (; q < 60 * 400 && p.fase !== 'fim'; q++) {
    p.passar(p.atletas.map((a, i) => pensar(p, a, c[i]!, nivel[a.time], PASSO)));
    ev.push(...p.eventos);
    for (const a of p.atletas) { if (![a.x, a.z, a.rumo, a.vx].every(Number.isFinite)) throw new Error('posição inválida'); if (Math.abs(a.x) > MEIO + 1.01 || Math.abs(a.z) > LADO + 0.61) throw new Error('fora da quadra'); }
    if (!Number.isFinite(p.bola.y) || p.bola.y > 12) throw new Error('bola perdida');
  }
  return { p, ev, quadros: q };
}

describe('bola', () => {
  const bola = (x: number, y: number, z: number) => ({ x, y, z, vx: 0, vy: 0, vz: 0 });
  const rodar = (b: ReturnType<typeof bola>, s = 3): Batida[] => { const e: Batida[] = []; for (let i = 0; i < s * 60; i++) passarBola(b, PASSO, (x) => e.push(x)); return e; };
  it('arremesso no centro do aro cai limpo de qualquer distância', () => {
    for (const d of [2, 4, 6.5, 8]) for (const z of [-3, 0, 3]) { const b = bola(ARO_X - d, 2.4, z); lancar(b, ARO_X, ARO_Y, 0, 0.75 + d * 0.13); const e = rodar(b, 2); expect(e[0]?.tipo).toBe('cesta'); }
  });
  it('arremesso no ferro bate no aro e não atravessa', () => {
    const b = bola(ARO_X - 5, 2.4, 0); lancar(b, ARO_X, ARO_Y, 0.23, 1.2);
    expect(rodar(b, 2)[0]?.tipo).toBe('aro');
  });
  it('a tabela devolve a bola', () => {
    const b = { ...bola(ARO_X - 3, 3.4, 0.5), vx: 9, vy: 2 };
    expect(rodar(b, 1).some((e) => e.tipo === 'tabela')).toBe(true); expect(b.x).toBeLessThan(ARO_X + 0.4);
  });
  it('fica dentro da grade e para no chão', () => { const b = { ...bola(0, 2, 0), vx: 12, vz: 9 }; rodar(b, 12); expect(Math.abs(b.x)).toBeLessThan(MEIO + 1.6); expect(b.y).toBeLessThan(0.2); });
});

describe('gestos', () => {
  it('o tempo do jogo e o da captura são inversos, mesmo com o salto esticado', () => {
    const g = novoGesto('enterrada1', 'enterrada', { rumo: 0.4, de: { x: 5, z: 1 }, altura: 1.98, sobe: 0.8 });
    expect(g.esticar).toBeGreaterThan(1.2);
    for (const s of [0.2, 0.7, 0.917, 1.1, 1.6]) expect(tempoNaCaptura(g, tempoNoJogo(g, s))).toBeCloseTo(s, 6);
  });
  it.each(['enterrada1', 'enterrada2', 'ponte'])('%s põe a mão no aro na hora certa', (nome) => {
    const rumo = Math.atan2(ARO_X - 6, 0 - 1.5), perna = 1.98 * 0.47, m = maoNaChave(nome, perna, rumo);
    const g = novoGesto(nome, 'enterrada', { rumo, de: { x: 6, z: 1.5 }, altura: 1.98, alvo: { x: ARO_X - m.x, z: -m.z }, sobe: ARO_Y + 0.2 - m.y });
    g.t = quandoSolta(g); const p = lugar(g);
    expect(p.x + m.x).toBeCloseTo(ARO_X, 2); expect(p.z + m.z).toBeCloseTo(0, 2);
    expect(m.y + subida(g)).toBeGreaterThan(ARO_Y); expect(duracao(g)).toBeGreaterThan(g.t);
  });
});

describe('partida', () => {
  it('o relógio da posse estoura e a bola troca de time', () => {
    const p = new Partida({ duplas: D, semente: 3 }), ev: Evento[] = [];
    for (let i = 0; i < 60 * 20; i++) { p.passar(p.atletas.map(() => NADA)); ev.push(...p.eventos); }
    expect(ev.some((e) => e.tipo === 'estouro')).toBe(true);
  });
  it('soltar o botão no ponto certo acerta quase sempre quando livre', () => {
    let certas = 0;
    for (let s = 1; s <= 60; s++) {
      const p = new Partida({ duplas: [['duda'], []], semente: s, treino: true }), a = p.atletas[0]!; a.x = ARO_X - 5; a.z = 0;
      p.passar([NADA]); p.passar([{ ...NADA, arremessar: true }]);
      const solta = quandoSolta(a.gesto!) - 0.05;
      for (let i = 0; i < 200; i++) { p.passar([{ ...NADA, arremessar: !!a.gesto && a.gesto.t < solta }]); if (p.eventos.some((e) => e.tipo === 'cesta')) { certas++; break; } }
    }
    expect(certas).toBeGreaterThan(52);
  });
  it('três seguidas pegam fogo', () => {
    const p = new Partida({ duplas: [['duda'], []], treino: true }), a = p.atletas[0]!; a.seguidas = 2;
    Object.assign(p.bola, { modo: 'arremesso', dono: -1, ultimo: 0, jogada: 'arremesso', x: ARO_X, y: ARO_Y + 0.3, z: 0, vy: -1 });
    for (let i = 0; i < 30; i++) p.passar([NADA]);
    expect(a.quente).toBe(true);
  });
  it('cem partidas do computador terminam com placar de basquete e jogo variado', () => {
    const r = Array.from({ length: 100 }, (_, i) => jogar(i + 1, [0.5, 0.5]));
    const conta = (t: string, j?: string): number => r.reduce((s, x) => s + x.ev.filter((e) => e.tipo === t && (!j || (e.tipo === 'cesta' && e.jogada === j))).length, 0) / r.length;
    const pontos = r.map((x) => x.p.placar[0] + x.p.placar[1]), media = pontos.reduce((a, b) => a + b, 0) / r.length;
    const resumo = { media, min: Math.min(...pontos), max: Math.max(...pontos), enterradas: conta('cesta', 'enterrada'), bandejas: conta('cesta', 'bandeja'), arremessos: conta('cesta', 'arremesso'), tocos: conta('toco'), roubos: conta('roubo'), empurroes: conta('empurrao'), rebotes: conta('rebote'), passes: conta('passe'), estouros: conta('estouro'), irregular: conta('irregular'), tentativas: r.reduce((s, x) => s + x.p.atletas.reduce((q, a) => q + a.tentativas, 0), 0) / r.length };
    expect(r.every((x) => x.p.fase === 'fim' && x.p.placar[0] !== x.p.placar[1])).toBe(true);
    expect(media).toBeGreaterThan(16); expect(media).toBeLessThan(90);
    for (const k of ['enterradas', 'arremessos', 'tocos', 'roubos', 'rebotes', 'passes'] as const) expect(resumo[k], k).toBeGreaterThan(0.4);
  }, 60_000);
  it('o nível mais alto vence a maioria', () => {
    let v = 0; for (let s = 1; s <= 40; s++) { const { p } = jogar(s + 100, [0.95, 0.15]); if (p.placar[0] > p.placar[1]) v++; }
    expect(v).toBeGreaterThan(26);
  }, 60_000);
});

it('depois da cesta, a bola volta a jogo por trás da linha de fundo e ninguém a rouba lá', () => {
  let reposicoes = 0;
  for (let semente = 1; semente <= 4; semente++) {
    const p = new Partida({ duplas: D, segundos: 60, semente }), c = p.atletas.map(novaCabeca);
    let quem = -1, maisLonge = 0;
    for (let i = 0; i < 60 * 90 && p.fase !== 'fim'; i++) {
      p.passar(p.atletas.map((a, k) => pensar(p, a, c[k]!, 0.5, 1 / 60)));
      const r = p.reposicao;
      if (r) {
        quem = r.quem; maisLonge = Math.max(maisLonge, Math.abs(p.atletas[quem]!.x));
        expect(p.eventos.some((e) => e.tipo === 'roubo' || e.tipo === 'interceptou')).toBe(false);
      } else if (quem >= 0) { if (p.fase === 'jogo') { expect(maisLonge).toBeGreaterThan(11); reposicoes++; } quem = -1; maisLonge = 0; }
    }
  }
  expect(reposicoes).toBeGreaterThan(5);
});
