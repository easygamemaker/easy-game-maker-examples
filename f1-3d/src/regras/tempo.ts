/** O céu e a água no asfalto. A cena é sorteada antes da largada e fica fixa naquela corrida. Hot path: mutates in place for per-frame speed. */
import { limitar, misturar, sorteio, suave } from './comum.ts';

export type Clima = 'variavel' | 'seco' | 'chuva';
export type Cena = 'sol' | 'nublado' | 'chega' | 'seca' | 'chuva';
export function sortearCena(clima: Clima, semente: number): Cena {
  const r = sorteio(semente ^ 0x51ed27)(); if (clima === 'chuva') return 'chuva'; if (clima === 'seco') return r < 0.6 ? 'sol' : 'nublado';
  return r < 0.36 ? 'sol' : r < 0.56 ? 'nublado' : r < 0.86 ? 'chega' : 'seca';
}
type Marca = readonly [t: number, nuvem: number, chuva: number];
function roteiro(cena: Cena, semente: number, dura: number): readonly Marca[] {
  const acaso = sorteio(semente ^ 0x2f6e2b1), forte = 0.32 + acaso() * 0.63;
  if (cena === 'sol') return [[0, 0.2, 0]]; if (cena === 'nublado') return [[0, 0.72, 0]];
  if (cena === 'chega') { const em = dura * (0.28 + acaso() * 0.22); return [[0, 0.35, 0], [Math.max(1, em - 65), 0.45, 0], [em, 0.95, 0], [em + 30, 1, forte]]; }
  if (cena === 'seca') { const em = dura * (0.06 + acaso() * 0.1); return [[0, 1, 0.55], [em, 0.95, 0.4], [em + 25, 0.7, 0], [em + 120, 0.3, 0]]; }
  return [[0, 1, 0.45 + forte * 0.4], [dura * 0.4, 1, 0.9], [dura * 0.8, 1, 0.5 + forte * 0.3]];
}
/** Segundos para a água chegar perto do que a chuva pede, e água que some por segundo sem chuva. */
const ENCHE = 30, SECA = 0.0062;
const molhar = (agua: number, chuva: number, dt: number): number => (chuva > agua ? agua + (chuva - agua) * (1 - Math.exp(-dt / ENCHE)) : Math.max(chuva * 0.9, agua - SECA * dt));
export class Tempo {
  nuvem = 0; chuva = 0; agua = 0; t = 0; private readonly marcas: readonly Marca[];
  constructor(readonly cena: Cena, semente: number, /** Segundos previstos de corrida. */ dura: number) { this.marcas = roteiro(cena, semente, dura); [this.nuvem, this.chuva] = this.ceu(0); this.agua = this.chuva; }
  private ceu(t: number): [number, number] { const m = this.marcas; let i = 0; while (i < m.length - 1 && m[i + 1]![0] <= t) i++; const a = m[i]!, b = m[i + 1] ?? a, k = b[0] > a[0] ? suave(a[0], b[0], t) : 0; return [misturar(a[1], b[1], k), misturar(a[2], b[2], k)]; }
  passar(dt: number): void { this.t += dt; [this.nuvem, this.chuva] = this.ceu(this.t); this.agua = molhar(this.agua, this.chuva, dt); }
  /** Água na pista daqui a tantos segundos. */
  previsao(seg: number): number { let a = this.agua; for (let s = 0; s < seg; s += 2) a = molhar(a, this.ceu(this.t + s + 2)[1], 2); return a; }
  /** Segundos até a chuva começar; infinito se não vem. */
  faltaParaChover(limite = 240): number { if (this.chuva > 0.08) return 0; for (let s = 2; s <= limite; s += 2) if (this.ceu(this.t + s)[1] > 0.08) return s; return Infinity; }
  /** Os carros secam primeiro o trilho. `fora` são os metros até a linha ideal. */
  aguaEm(fora: number): number { return this.agua * (1 - 0.4 * (1 - limitar(this.chuva / 0.2, 0, 1)) * Math.exp(-((fora / 2) ** 2))); }
}
