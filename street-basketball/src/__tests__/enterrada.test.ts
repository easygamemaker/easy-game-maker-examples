import { describe, expect, it } from 'vitest';
import { FUNDO, Rede, type Esfera } from '../cena/rede.ts';
import { PENDURA_MAX, PENDURA_MIN, balanco, duracao, lugar, noAr, quandoSolta, subida } from '../jogo/gestos.ts';
import { passarBola } from '../jogo/bola.ts';
import { NADA, Partida } from '../jogo/partida.ts';
import { ARO_R, ARO_X, ARO_Y, BOLA_R, PASSO } from '../jogo/quadra.ts';

const LONGE: Esfera = { x: 0, y: 5, z: 0, r: BOLA_R };
/** Altura média da barra da rede: os doze nós de baixo. */
const barra = (r: Rede): number => { let s = 0; for (let i = 72; i < 84; i++) s += r.nos[i * 3 + 1]!; return s / 12; };
/** Solta a bola a partir do aro e acompanha a rede por `seg` segundos. */
function cair(vy: number, seg = 3): { r: Rede; alturas: number[]; saiu: number } {
  const r = new Rede(), b = { x: ARO_X, y: ARO_Y + 0.05, z: 0, vx: 0, vy, vz: 0 }, alturas: number[] = []; let saiu = -1;
  for (let i = 0; i < seg * 60; i++) {
    passarBola(b, PASSO, () => undefined);
    r.passar(PASSO, { x: b.x - ARO_X, y: b.y - ARO_Y, z: b.z, r: BOLA_R }, [], 0, 0.38); alturas.push(barra(r));
    if (saiu < 0 && b.y - ARO_Y < FUNDO - 0.1) saiu = i;
  }
  return { r, alturas, saiu };
}

describe('rede', () => {
  it('parada, não se mexe e fica no comprimento certo', () => {
    const r = new Rede(), antes = barra(r);
    for (let i = 0; i < 300; i++) r.passar(PASSO, LONGE, [], 0, 0.38);
    expect(Math.abs(barra(r) - antes)).toBeLessThan(0.005); expect(antes).toBeLessThan(-0.38); expect(antes).toBeGreaterThan(-0.5);
  });
  it('recolhe quando a bola sai e a enterrada recolhe mais que o arremesso', () => {
    const calmo = cair(-4), forte = cair(-7);
    const pico = (c: typeof calmo): number => Math.max(...c.alturas.slice(c.saiu));
    expect(pico(calmo)).toBeGreaterThan(-0.3); expect(pico(forte)).toBeGreaterThan(pico(calmo) + 0.05);
  });
  it('volta ao repouso em até dois segundos e meio, sem esticar nem explodir', () => {
    for (const v of [-4, -7]) {
      const novo = barra(new Rede()), { r, alturas, saiu } = cair(v, 3.5);
      for (const y of alturas.slice(saiu + 150)) expect(Math.abs(y - novo)).toBeLessThan(0.04);
      for (const n of r.nos) expect(Math.abs(n)).toBeLessThan(0.7);
    }
  });
  it('a bola nunca atravessa a malha', () => {
    const r = new Rede();
    for (let i = 0; i < 40; i++) {
      const b = { x: 0.02, y: 0.1 - i * 0.02, z: 0.01, r: BOLA_R }; r.passar(PASSO, b, [], 0, 0.38);
      for (let k = 12 * 3; k < r.nos.length; k += 3) expect(Math.hypot(r.nos[k]! - b.x, r.nos[k + 1]! - b.y, r.nos[k + 2]! - b.z)).toBeGreaterThan(BOLA_R * 0.9);
    }
  });
});

/** Enterrada de verdade pelas regras; `segura`: segundos com o botão apertado depois de cravar. */
function enterrar(semente: number, segura: number): { solta: number; passos: Array<{ t: number; x: number; z: number; y: number }>; cesta: boolean; pendurou: number; chegou: boolean } {
  const p = new Partida({ duplas: [['tiao'], []], semente, treino: true }), a = p.atletas[0]!; a.x = ARO_X - 3; a.z = 0.4;
  p.passar([NADA]); const anda = { ...NADA, mx: 1, arrancar: true };
  for (let i = 0; i < 12; i++) p.passar([anda]);
  p.passar([{ ...anda, arremessar: true }]);
  const g = a.gesto!, solta = quandoSolta(g), passos: Array<{ t: number; x: number; z: number; y: number }> = []; let cesta = false;
  expect(g.tipo).toBe('enterrada');
  for (let i = 0; i < 300 && a.gesto === g; i++) {
    p.passar([{ ...NADA, arremessar: g.t < solta + segura }]); if (a.gesto !== g) break;
    const l = lugar(g); passos.push({ t: g.t - solta, x: l.x, z: l.z, y: subida(g) }); if (p.eventos.some((e) => e.tipo === 'cesta')) cesta = true;
  }
  return { solta, passos, cesta, pendurou: g.pendura?.solta ?? 0, chegou: g.t < duracao(g) + 0.1 && !noAr(g) };
}

describe('enterrada', () => {
  it('crava, pendura pelo menos o mínimo e volta ao chão', () => {
    for (let s = 1; s <= 12; s++) { const e = enterrar(s, 0); if (!e.cesta) continue; expect(e.pendurou).toBeGreaterThanOrEqual(PENDURA_MIN - 0.02); expect(e.pendurou).toBeLessThan(PENDURA_MIN + 0.05); expect(e.passos.at(-1)!.y).toBeLessThan(0.02); expect(e.chegou).toBe(true); }
  });
  it('segurar o botão prolonga até o limite', () => {
    const e = enterrar(2, 5); expect(e.cesta).toBe(true); expect(e.pendurou).toBeGreaterThan(PENDURA_MAX - 0.05); expect(e.pendurou).toBeLessThan(PENDURA_MAX + 0.05);
  });
  it('o corpo não salta de lugar entre um passo e outro', () => {
    for (let s = 1; s <= 12; s++) for (const segura of [0, 0.6]) {
      const { passos } = enterrar(s, segura);
      for (let i = 1; i < passos.length; i++) {
        const a = passos[i - 1]!, b = passos[i]!;
        expect(Math.hypot(b.x - a.x, b.z - a.z), `semente ${s} t ${b.t.toFixed(2)}`).toBeLessThan(0.16);
        expect(Math.abs(b.y - a.y), `altura, semente ${s} t ${b.t.toFixed(2)}`).toBeLessThan(0.16);
      }
    }
  });
  it('pendurado, o quadril fica ao alcance do aro', () => {
    const p = new Partida({ duplas: [['tiao'], []], semente: 2, treino: true }), a = p.atletas[0]!; a.x = ARO_X - 2.6; a.z = 0;
    p.passar([NADA]); p.passar([{ ...NADA, mx: 1, arrancar: true, arremessar: true }]);
    const g = a.gesto!;
    for (let i = 0; i < 200 && (!g.pendura || g.t < quandoSolta(g) + 0.4); i++) p.passar([{ ...NADA, arremessar: true }]);
    expect(Math.abs(balanco(g))).toBeLessThan(0.9); expect(Math.abs(lugar(g).x - (ARO_X - ARO_R))).toBeLessThan(0.8);
  });
});
