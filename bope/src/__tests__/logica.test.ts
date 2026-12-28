import { describe, expect, it } from 'vitest';
import { construirMorro } from '../morro';
import { BOTIJOES, RAIO_EXPLOSAO, acertarBotijao, danoDaExplosao, estourar, explodirInimigo, novosBotijoes } from '../logica';
import {
  CADENCIA, PASSO, PENTE, SETORES, TEMPO_RECARGA, VIDA, acertar, atingir, atirar, chanceDeAcerto, chao, enxerga, ferir,
  novaMissao, novoFuzil, novoInimigo, novoJogador, passarFuzil, passarInimigo, passarJogador, passarMissao, raioCaixa, raioEsfera,
  recarregar, sorteio, total, type Caixa, type Inimigo,
} from '../logica';

const olho = { x: 0, y: 1.6, z: 5 };
const muro: Caixa = { min: { x: -2, y: 0, z: 1 }, max: { x: 2, y: 3, z: 1.5 } };
const posto = { x: 0, y: 0, z: -5 };
const rodar = (i: Inimigo, segundos: number, caixas: readonly Caixa[] = []) => {
  const acaso = sorteio(1);
  let atual = i;
  let tiros = 0;
  for (let t = 0; t < segundos; t += PASSO) {
    const p = passarInimigo(atual, olho, caixas, acaso, PASSO);
    atual = p.inimigo;
    tiros += p.atirou ? 1 : 0;
  }
  return { atual, tiros };
};

describe('morro', () => {
  it('sobe sem saltos do pé ao alto', () => {
    expect(chao(8)).toBe(0);
    expect(chao(-20)).toBeCloseTo(2.88);
    expect(chao(-80)).toBeCloseTo(5.76);
    for (let z = 10; z > -58; z -= 0.1) expect(Math.abs(chao(z) - chao(z - 0.1))).toBeLessThan(0.05);
  });
});

describe('raios', () => {
  it('acha a face da caixa, erra ao lado e ignora o que ficou atrás', () => {
    expect(raioCaixa(olho, { x: 0, y: 0, z: -1 }, muro)).toBeCloseTo(3.5);
    expect(raioCaixa({ ...olho, x: 3 }, { x: 0, y: 0, z: -1 }, muro)).toBe(Infinity);
    expect(raioCaixa(olho, { x: 0, y: 0, z: 1 }, muro)).toBe(Infinity);
    expect(raioEsfera(olho, { x: 0, y: 0, z: -1 }, { x: 0, y: 1.6, z: 0 }, 1)).toBeCloseTo(4);
  });
  it('um muro no caminho tapa a visão', () => {
    expect(enxerga(olho, { x: 0, y: 1.6, z: -5 }, [])).toBe(true);
    expect(enxerga(olho, { x: 0, y: 1.6, z: -5 }, [muro])).toBe(false);
  });
});

describe('fuzil', () => {
  it('respeita a cadência e a recarga', () => {
    const f = atirar(novoFuzil());
    expect(f.pente).toBe(PENTE - 1);
    expect(atirar(f)).toBe(f);
    expect(atirar(passarFuzil(f, CADENCIA)).pente).toBe(PENTE - 2);
    const r = recarregar(f);
    expect(atirar(passarFuzil(r, 1)).pente).toBe(PENTE - 1);
    expect(passarFuzil(r, TEMPO_RECARGA)).toMatchObject({ pente: PENTE, reserva: 149, recarga: 0 });
  });
  it.each([30, 60, 144])('dispara no mesmo ritmo a %i quadros por segundo', (qps) => {
    let f = novoFuzil();
    let tiros = 0;
    for (let q = 0; q < qps * 2; q++) {
      f = passarFuzil(f, 1 / qps);
      const depois = atirar(f);
      if (depois !== f) tiros++;
      f = depois;
    }
    expect(tiros).toBeGreaterThanOrEqual(20);
    expect(tiros).toBeLessThanOrEqual(23);
  });
});

describe('jogador', () => {
  it('perde vida, não passa de zero e se recupera a salvo', () => {
    const ferido = ferir(novoJogador(), 40);
    expect(ferido.vida).toBe(VIDA - 40);
    expect(passarJogador(ferido, 1).vida).toBe(60);
    expect(passarJogador(passarJogador(ferido, 4.1), 1).vida).toBeGreaterThan(80);
    const morto = ferir(ferido, 500);
    expect(morto.vida).toBe(0);
    expect(passarJogador(morto, 60).vida).toBe(0);
  });
});

describe('inimigo', () => {
  it('cabeça derruba com um tiro e o corpo com três', () => {
    const i = novoInimigo(1, posto, posto);
    const reto = { x: 0, y: 0, z: -1 };
    expect(acertar({ x: 0, y: 1.62, z: 5 }, reto, i)?.parte).toBe('cabeca');
    expect(acertar({ x: 0, y: 1, z: 5 }, reto, i)?.parte).toBe('corpo');
    expect(acertar({ x: 1, y: 1, z: 5 }, reto, i)).toBeNull();
    expect(atingir(i, 'cabeca').estado).toBe('morto');
    const dois = atingir(atingir(i, 'corpo'), 'corpo');
    expect(dois.estado).toBe('atingido');
    expect(acertar(olho, reto, atingir(dois, 'corpo'))).toBeNull();
  });
  it('corre até o posto, atira quando vê e não atira através do muro', () => {
    const chegou = rodar(novoInimigo(1, { x: 4, y: 0, z: -9 }, posto), 6);
    expect(chegou.atual.pos.z).toBeCloseTo(posto.z);
    expect(chegou.tiros).toBeGreaterThan(3);
    expect(rodar(novoInimigo(1, posto, posto), 6, [muro]).tiros).toBe(0);
  });
  it('acerta menos de longe, correndo e agachado', () => {
    expect(chanceDeAcerto(30, false, false)).toBeLessThan(chanceDeAcerto(8, false, false));
    expect(chanceDeAcerto(8, true, true)).toBeLessThan(chanceDeAcerto(8, false, false) / 2);
  });
});

describe('missão', () => {
  it('envia todos, limpa cada setor e termina em vitória', () => {
    let m = novaMissao();
    let nascidos = 0;
    const eventos: string[] = [];
    for (let q = 0; q < 60 * 60 && !eventos.includes('venceu'); q++) {
      const p = passarMissao(m, -40, 0, PASSO);
      m = p.missao;
      nascidos += p.nascem.length;
      if (p.evento) eventos.push(p.evento);
    }
    expect(nascidos).toBe(total);
    expect(eventos).toEqual(['comecou', 'limpou', 'comecou', 'limpou', 'comecou', 'venceu']);
    expect(passarMissao(m, -40, 0, PASSO).evento).toBeNull();
  });
  it('não limpa com alguém de pé nem começa antes de o jogador chegar', () => {
    let m = passarMissao(novaMissao(), 5, 0, PASSO).missao;
    for (let q = 0; q < 1200; q++) m = passarMissao(m, 5, 1, PASSO).missao;
    expect(m).toMatchObject({ setor: 0, enviados: SETORES[0]?.chegadas.length });
    expect(passarMissao({ ...m, setor: 1, ativo: false }, 5, 0, PASSO).evento).toBeNull();
  });
});

describe('morro', () => {
  it('deixa livre o meio do caminho, por onde todos passam, e nenhum posto fica dentro de um abrigo', () => {
    const { caixas } = construirMorro();
    const dentro = (x: number, z: number, folga: number): boolean =>
      caixas.some((c) => c.min.y < chao(z) + 1 && c.max.y > chao(z) + 0.3 && x > c.min.x - folga && x < c.max.x + folga && z > c.min.z - folga && z < c.max.z + folga);
    for (let z = 10; z > -55; z -= 0.1) expect(dentro(0, z, 0.34), `z ${z.toFixed(1)}`).toBe(false);
    for (const s of SETORES) for (const { posto } of s.chegadas) expect(dentro(posto[0], posto[1], 0.2), String(posto)).toBe(false);
  });
});

describe('botijões', () => {
  const p = (x: number, z = 0): { x: number; y: number; z: number } => ({ x, y: 0, z });
  it('matam de perto, ferem no meio e não alcançam além do raio', () => {
    expect(danoDaExplosao(p(0), p(1))).toBeGreaterThanOrEqual(100);
    const meio = danoDaExplosao(p(0), p(4));
    expect(meio).toBeGreaterThan(0);
    expect(meio).toBeLessThan(100);
    expect(danoDaExplosao(p(0), p(RAIO_EXPLOSAO))).toBe(0);
    const i = novoInimigo(1, p(0), p(0));
    expect(explodirInimigo(i, p(1)).estado).toBe('morto');
    expect(explodirInimigo(i, p(4))).toMatchObject({ estado: 'atingido' });
    expect(explodirInimigo(i, p(9))).toBe(i);
  });
  it('estouram em cadeia só os vizinhos, e um já estourado não recebe tiro', () => {
    const b = [0, 2, 20].map((x) => ({ pos: p(x), inteiro: true }));
    const { botijoes, centros } = estourar(b, 0);
    expect(centros).toHaveLength(2);
    expect(botijoes.map((x) => x.inteiro)).toEqual([false, false, true]);
    expect(estourar(botijoes, 0).centros).toHaveLength(0);
    const tiro = (x: (typeof b)[number]): number => acertarBotijao({ x: 0, y: 0.25, z: 5 }, { x: 0, y: 0, z: -1 }, x);
    expect(b[0] && tiro(b[0])).toBeCloseTo(4.81);
    expect(botijoes[0] && tiro(botijoes[0])).toBe(Infinity);
  });
  it('ficam cada um ao alcance de um posto inimigo', () => {
    const postos = SETORES.flatMap((s) => s.chegadas.map((c) => c.posto));
    expect(novosBotijoes()).toHaveLength(BOTIJOES.length);
    for (const [x, z] of BOTIJOES) expect(Math.min(...postos.map(([a, b]) => Math.hypot(a - x, b - z)))).toBeLessThan(2.6);
  });
});
