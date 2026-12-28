import { describe, expect, it } from 'vitest';
import {
  DANO, PASSO, POSTOS_CHEFE, VIDA_CHEFE, acertar, atingir, chao, enxerga, explodirInimigo, municiar, novaMissao, novoFuzil, novoInimigo, passarInimigo, passarMissao, sorteio, type Inimigo,
} from '../logica';
import { construirMorro } from '../morro';
import { TURNOS, alvosDe } from '../turnos';

const alto = (x: number, z: number): { x: number; y: number; z: number } => ({ x, y: chao(z), z });
const chefe = (): Inimigo => novoInimigo(1, alto(0, -45), alto(0, -45), { chefe: true });

describe('fases', () => {
  it('são três, cada uma com mais alvos que a primeira, e só a última tem o chefão', () => {
    expect(TURNOS.map((t) => t.nome)).toEqual(['Amanhecer', 'Meio-dia', 'Noite']);
    const [primeira = 0, ...outras] = TURNOS.map(alvosDe);
    for (const n of outras) expect(n).toBeGreaterThan(primeira);
    const chefes = TURNOS.map((t) => t.setores.flatMap((s) => s.chegadas).filter((c) => c.chefe).length);
    expect(chefes).toEqual([0, 0, 1]);
    expect(TURNOS.at(-1)?.setores.at(-1)?.chegadas.some((c) => c.chefe)).toBe(true);
  });
  it.each(TURNOS.map((t) => [t.nome, t] as const))('%s: envia todos e termina em vitória', (_, t) => {
    let m = novaMissao();
    let nascidos = 0;
    let fim = false;
    for (let q = 0; q < 60 * 90 && !fim; q++) {
      const p = passarMissao(m, -40, 0, PASSO, t.setores);
      m = p.missao;
      nascidos += p.nascem.length;
      fim = p.evento === 'venceu';
    }
    expect(fim).toBe(true);
    expect(nascidos + t.reforcos.flat().length).toBe(alvosDe(t));
  });
  it('nenhum posto fica dentro de um abrigo', () => {
    const { caixas } = construirMorro();
    const dentro = (x: number, z: number): boolean =>
      caixas.some((c) => c.min.y < chao(z) + 1 && c.max.y > chao(z) + 0.3 && x > c.min.x - 0.2 && x < c.max.x + 0.2 && z > c.min.z - 0.2 && z < c.max.z + 0.2);
    const postos = [...TURNOS.flatMap((t) => [...t.setores.flatMap((s) => s.chegadas), ...t.reforcos.flat()]).map((c) => c.posto), ...POSTOS_CHEFE];
    for (const [x, z] of postos) expect(dentro(x, z), `${x}, ${z}`).toBe(false);
  });
});

describe('chefão', () => {
  it('não para a cada tiro, muda de etapa e de lugar a cada terço, e cai no fim', () => {
    let i = atingir(chefe(), 'corpo');
    expect(i).toMatchObject({ estado: 'mirar', etapa: 0, vida: VIDA_CHEFE - DANO.corpo });
    const mudancas: number[] = [];
    let tiros = 1;
    for (; i.estado !== 'morto' && tiros < 200; tiros++) {
      const antes = i.etapa;
      i = atingir(i, 'corpo');
      if (i.etapa === antes) continue;
      mudancas.push(i.etapa);
      expect(i.estado).toBe('atingido');
      expect(i.rota.length).toBeGreaterThan(0);
    }
    expect(mudancas).toEqual([1, 2]);
    expect(tiros).toBe(Math.ceil(VIDA_CHEFE / DANO.corpo));
  });
  it('é um alvo maior e sente mais as explosões', () => {
    const lado = { x: 0.33, y: chao(-45) + 1.3, z: -40 };
    const reto = { x: 0, y: 0, z: -1 };
    expect(acertar(lado, reto, chefe())?.parte).toBe('corpo');
    expect(acertar(lado, reto, novoInimigo(2, alto(0, -45), alto(0, -45)))).toBeNull();
    expect(VIDA_CHEFE - explodirInimigo(chefe(), alto(0.5, -45)).vida).toBeGreaterThan(300);
  });
  it('atira em rajadas longas com pausa entre elas e troca de posto', () => {
    const acaso = sorteio(3);
    let i = chefe();
    let [tiros, lugares] = [0, new Set<string>()];
    for (let t = 0; t < 40; t += PASSO) {
      const p = passarInimigo(i, { ...alto(0, -36), y: chao(-36) + 1.6 }, [], acaso, PASSO);
      i = p.inimigo;
      tiros += p.atirou ? 1 : 0;
      if (i.estado === 'mirar') lugares.add(`${i.pos.x},${i.pos.z}`);
    }
    expect(tiros).toBeGreaterThan(60);
    expect(tiros).toBeLessThan(220);
    expect(lugares.size).toBeGreaterThan(1);
  });
});

describe('visão pelo morro', () => {
  const olho = { ...alto(0, -45), y: chao(-45) + 1.6 };
  it('a quina da escada esconde quem ficou lá embaixo', () => {
    expect(enxerga({ ...alto(0, -25.6), y: chao(-25.6) + 1.4 }, olho, [])).toBe(false);
    expect(enxerga({ ...alto(0, -36), y: chao(-36) + 1.4 }, olho, [])).toBe(true);
  });
  it('quem perde o jogador de vista vai atrás dele até enxergar', () => {
    let i = novoInimigo(1, alto(-1, -25.6), alto(-1, -25.6));
    let tiros = 0;
    for (let t = 0; t < 25; t += PASSO) {
      const p = passarInimigo(i, olho, [], sorteio(1), PASSO);
      i = p.inimigo;
      tiros += p.atirou ? 1 : 0;
      if (t < 8) expect(tiros).toBe(0);
    }
    expect(i.pos.z).toBeCloseTo(-37, 1);
    expect(tiros).toBeGreaterThan(0);
  });
});

describe('caça', () => {
  it('quem já está no lugar da caça espera mirando, sem correr parado', () => {
    const parede = [{ min: { x: -5, y: 0, z: -40.2 }, max: { x: 5, y: 20, z: -40 } }];
    let i = novoInimigo(1, alto(0, -48), alto(0, -48));
    for (let t = 0; t < 40; t += PASSO) {
      i = passarInimigo(i, { ...alto(0, -39), y: chao(-39) + 1.6 }, parede, sorteio(1), PASSO).inimigo;
      if (i.rota.length === 0) expect(i.estado).toBe('mirar');
    }
  });
});

describe('munição', () => {
  it('soma o que foi recolhido até o limite', () => {
    const f = novoFuzil();
    expect(municiar(f, 10).reserva).toBe(f.reserva + 10);
    expect(municiar(f, 9999).reserva).toBe(240);
  });
});
