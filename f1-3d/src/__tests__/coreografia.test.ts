import { describe, expect, it } from 'vitest';
import { novaParada, passarParada } from '../regras/box.ts';
import { BRACO, POSTOS, POSTOS_DA_ASA, bicoNoAr, descansar, fila, macaco, ombro, pistola, regua, rodaNova, rodaVelha, trabalhar, trilha, type Situacao, type V3 } from '../regras/coreografia.ts';

const dist = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const sit = (u: number, mais: Partial<Situacao> = {}): Situacao => ({ u, garagem: 1, troca: true, encaixe: u > 0.5 && u < 6 ? 1 : 0, livre: u >= 7, parou: true, recua: u >= 7 ? 0.55 : 0, afasta: Math.min(1, Math.max(0, u - 5.7)), t: u * 0.4, ...mais });
const reguas = Array.from({ length: 141 }, (_, i) => i * 0.05);

describe('coreografia da parada', () => {
  it('são 16: três por roda, dois macacos, mangueira e placa', () => { expect(POSTOS).toHaveLength(16); for (let r = 0; r < 4; r++) expect(POSTOS.filter((p) => p.roda === r)).toHaveLength(3); });
  it.each([1, -1] as const)('com a garagem do lado %d, as mãos sempre alcançam a meta', (garagem) => {
    for (const p of POSTOS) for (const u of reguas) { const o = trabalhar(p, sit(u, { garagem })); for (const k of [0, 1] as const) expect(dist(ombro(o, k), o.maos[k]), `${p.papel} roda ${p.roda} em ${u.toFixed(2)} mão ${k}`).toBeLessThan(BRACO + 0.06); }
  });
  it('ninguém atravessa o chão nem fica mais alto que em pé', () => { for (const p of POSTOS) for (const u of reguas) { const o = trabalhar(p, sit(u)); expect(o.quadril[1]).toBeGreaterThanOrEqual(0.36); expect(o.quadril[1]).toBeLessThanOrEqual(0.985); for (const m of o.maos) expect(m[1]).toBeGreaterThan(0.1); } });
  it('antes de o carro parar e depois da luz verde, o caminho dele está livre', () => {
    for (const [nome, s] of [['chegando', sit(0, { parou: false, recua: 0.35 })], ['saindo', sit(7, { afasta: 1 })]] as const) for (const p of POSTOS) {
      if (nome === 'chegando' && p.papel === 'macacoF') { expect(trabalhar(p, s).quadril[2]).toBeGreaterThan(4); continue; }
      const o = trabalhar(p, s); if (nome === 'saindo' && p.papel === 'macacoT') { expect(o.quadril[2]).toBeLessThan(-2.8); continue; } expect(Math.abs(o.quadril[0]), `${nome} ${p.papel}`).toBeGreaterThan(1.3);
    }
  });
  it('ninguém atravessa o colega em nenhum momento', () => {
    let pior = 9, quem = ''; for (const garagem of [1, -1] as const) for (const u of reguas) { const c = POSTOS.map((p) => trabalhar(p, sit(u, { garagem })).quadril); for (let i = 0; i < 16; i++) for (let j = 0; j < i; j++) { const d = Math.hypot(c[i]![0] - c[j]![0], c[i]![2] - c[j]![2]); if (d < pior) { pior = d; quem = `${POSTOS[i]!.papel} ${POSTOS[i]!.roda} e ${POSTOS[j]!.papel} ${POSTOS[j]!.roda} em ${u.toFixed(2)}`; } } }
    expect(pior, quem).toBeGreaterThan(0.45);
  });
  it('a roda velha sai do cubo e a nova chega nele', () => { const p = POSTOS[1]!; expect(rodaVelha(p, 2)).toBeNull(); expect(dist(rodaVelha(p, 2.121)!, [0.8, 0.45, 1.75])).toBeLessThan(0.01); expect(dist(rodaNova(p, 3.89)!, [0.8, 0.45, 1.75])).toBeLessThan(0.01); expect(rodaNova(p, 3.9)).toBeNull(); });
  it('as duas rodas nunca se encostam', () => { const p = POSTOS[1]!; for (let u = 2.12; u < 3.9; u += 0.02) { const a = rodaVelha(p, u)!, b = rodaNova(p, u)!; expect(Math.abs(a[2] - b[2]) > 0.72 || Math.abs(a[0] - b[0]) > 0.4, u.toFixed(2)).toBe(true); } });
  it('a pistola está na porca enquanto solta e aperta, e longe enquanto a roda passa', () => { const p = POSTOS[0]!, em = (u: number): number => pistola(p, u)[0] - 0.8; for (const u of [1, 1.5, 2, 4.1, 4.9]) expect(em(u)).toBeLessThan(0.23); for (const u of [2.4, 3, 3.6]) expect(em(u)).toBeGreaterThan(0.75); });
  it('sem troca de pneu, só mangueira e placa trabalham', () => { for (const p of POSTOS) if (p.roda >= 0 || p.papel.startsWith('macaco')) expect(trabalhar(p, sit(3, { troca: false }))).toEqual(trabalhar(p, sit(0, { troca: false, t: 1.2 }))); });
  it('nada pula de lugar entre dois quadros', () => {
    const s = novaParada({ composto: 'macio', litros: 30, asa: false }, 20, 0, 0); let antes: V3[] | null = null, uAntes = 0;
    for (let k = 0; k < 600 && !s.livre; k++) { passarParada(s, 1 / 120); const u = regua(s), agora = POSTOS.map((p) => trabalhar(p, sit(u, { livre: false, encaixe: 1 })).quadril); if (antes && u - uAntes < 0.2) agora.forEach((q, i) => expect(dist(q, antes![i]!), `${POSTOS[i]!.papel} em ${u.toFixed(2)}`).toBeLessThan(0.12)); expect(u).toBeGreaterThanOrEqual(uAntes); antes = agora; uAntes = u; }
  });
  describe('troca do bico', () => {
    const passos = Array.from({ length: 101 }, (_, i) => i / 100), todos = [...POSTOS, ...POSTOS_DA_ASA];
    it('o bico sai, some do lado da garagem e volta ao lugar', () => { for (const g of [1, -1] as const) { expect(bicoNoAr(0, g).map(Math.abs)).toEqual([0, 0, 0]); expect(bicoNoAr(1, g).map(Math.abs)).toEqual([0, 0, 0]); expect(bicoNoAr(0.5, g)[0] * g).toBeGreaterThan(3); } });
    it('os dois alcançam o bico o tempo todo e ninguém se atravessa', () => {
      for (const garagem of [1, -1] as const) for (const f of passos) {
        const s = sit(Math.min(6, f * 6), { garagem, asa: f }), o = todos.map((p) => trabalhar(p, s));
        for (const k of [16, 17]) for (const m of [0, 1] as const) expect(dist(ombro(o[k]!, m), o[k]!.maos[m]), `mão em ${f}`).toBeLessThan(BRACO + 0.06);
        for (let i = 16; i < 18; i++) for (let j = 0; j < i; j++) expect(Math.hypot(o[i]!.quadril[0] - o[j]!.quadril[0], o[i]!.quadril[2] - o[j]!.quadril[2]), `${todos[j]!.papel} ${todos[j]!.roda} em ${f}`).toBeGreaterThan(0.42);
      }
    });
    it('na saída, a frente do carro está livre', () => { for (const p of todos) if (p.papel !== 'macacoT') expect(Math.abs(trabalhar(p, sit(7, { asa: 1, afasta: 1 })).quadril[0]), p.papel).toBeGreaterThan(1.3); });
  });
  it('a alavanca só levanta o carro com a troca', () => { expect(macaco(false, 3, true).baixa).toBe(1); expect(macaco(false, 3, false).baixa).toBe(0); expect(macaco(true, 3, true).pe[2]).toBeLessThan(-2); });
  it('a trilha respeita as pontas', () => { expect(trilha(-1, [[0, 5], [1, 9]])).toEqual([5]); expect(trilha(9, [[0, 5], [1, 9]])).toEqual([9]); });
  it('na fila ninguém ocupa o lugar do outro, e em pé as mãos alcançam', () => { for (let i = 0; i < 16; i++) { const a = fila(i, 1); for (let j = 0; j < i; j++) { const b = fila(j, 1); expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.55); } const o = descansar(a.x, a.z, a.rumo, 0.2); for (const k of [0, 1] as const) expect(dist(ombro(o, k), o.maos[k])).toBeLessThan(0.7); } });
});
