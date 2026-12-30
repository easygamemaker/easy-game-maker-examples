import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Corpo } from '../cena/corpo.ts';
import { POSTOS, descansar, trabalhar } from '../regras/coreografia.ts';

const R = [[0,0.999,-0.024],[0,1.12,-0.026],[0,1.24,-0.028],[0,1.364,-0.029],[0,1.448,-0.03],[0,1.52,-0.031],[0.041,1.397,-0.029],[0.206,1.397,-0.049],[0.322,1.199,-0.057],[0.489,1.048,-0.011],[0.569,0.975,0.011],[-0.041,1.393,-0.03],[-0.206,1.393,-0.048],[-0.334,1.199,-0.061],[-0.489,1.048,-0.01],[-0.567,0.972,0.015],[0.099,0.907,-0.024],[0.144,0.535,0.037],[0.175,0.166,-0.048],[0.203,0.039,0.056],[-0.104,0.905,-0.024],[-0.151,0.527,0.037],[-0.179,0.158,-0.054],[-0.205,0.04,0.053]].map((v) => new Vector3(...(v as [number, number, number])));
const sit = (u: number) => ({ u, garagem: 1 as const, troca: true, encaixe: 1, livre: false, parou: true, recua: 0, afasta: 0, t: u * 0.4 });
const firmar = (c: Corpo, o: Parameters<Corpo['passar']>[1]): void => { for (let k = 0; k < 240; k++) c.passar(1 / 60, o); };

describe('corpo do mecânico', () => {
  it('em todos os postos e momentos os punhos chegam à ferramenta', () => {
    for (const p of POSTOS) for (const u of [0, 1, 2.3, 2.8, 3.4, 3.8, 4.6, 5.9]) { const c = new Corpo(R), o = trabalhar(p, sit(u)); firmar(c, o); for (const [k, m] of [[0, 'LeftHand'], [1, 'RightHand']] as const) expect(c.onde(m).distanceTo(new Vector3(...o.maos[k])), `${p.papel} ${p.roda} em ${u} ${m}`).toBeLessThan(0.17); }
  });
  it('os ossos não esticam', () => {
    const c = new Corpo(R); firmar(c, trabalhar(POSTOS[0]!, sit(1.5)));
    for (const [a, b, l] of [['LeftArm', 'LeftForeArm', R[7]!.distanceTo(R[8]!)], ['RightForeArm', 'RightHand', R[13]!.distanceTo(R[14]!)], ['LeftUpLeg', 'LeftLeg', R[16]!.distanceTo(R[17]!)], ['RightLeg', 'RightFoot', R[21]!.distanceTo(R[22]!)]] as const) expect(c.onde(a).distanceTo(c.onde(b))).toBeCloseTo(l, 2);
  });
  it('andando, o pé de apoio não desliza e os dois se revezam', () => {
    const c = new Corpo(R); firmar(c, descansar(0, 0, 0)); const pés = { LeftFoot: 0, RightFoot: 0 }; let antes = { LeftFoot: c.onde('LeftFoot').clone(), RightFoot: c.onde('RightFoot').clone() }, juntos = 0;
    for (let k = 1; k <= 120; k++) { c.passar(1 / 60, descansar(0, k * 0.03, 0)); let parados = 0; for (const n of ['LeftFoot', 'RightFoot'] as const) { const a = c.onde(n); if (Math.hypot(a.x - antes[n].x, a.z - antes[n].z) < 0.004) parados++; else pés[n]++; } if (!parados) juntos++; antes = { LeftFoot: c.onde('LeftFoot').clone(), RightFoot: c.onde('RightFoot').clone() }; }
    expect(pés.LeftFoot).toBeGreaterThan(25); expect(pés.RightFoot).toBeGreaterThan(25); expect(juntos).toBeLessThan(50);
  });
  it('joelho e quadril nunca passam do chão', () => { for (const p of POSTOS) { const c = new Corpo(R); firmar(c, trabalhar(p, sit(1.5))); for (const n of ['LeftLeg', 'RightLeg', 'Hips', 'LeftFoot', 'RightFoot'] as const) expect(c.onde(n).y, `${p.papel} ${n}`).toBeGreaterThan(0.05); } });
});
