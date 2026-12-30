/** Contra o relógio: grava a volta e repete o caminho da melhor, como um carro fantasma. */
import { angulo } from './comum.ts';
import type { CircuitoId } from './circuitos.ts';

/** Segundos entre duas amostras. */
export const INTERVALO = 0.1;
const MAXIMO = 4000;
/** `pontos` traz x e z em centímetros e o rumo em milésimos de radiano, em fila. */
export interface Fantasma { readonly circuito: CircuitoId; readonly tempo: number; readonly pontos: readonly number[] }
/** Hot path: mutates in place for per-frame speed. */
export class Gravador {
  private pontos: number[] = [];
  passar(t: number, x: number, z: number, rumo: number): void {
    const n = this.pontos.length / 3; if (t < n * INTERVALO - 1e-6 || n >= MAXIMO) return;
    this.pontos.push(Math.round(x * 100), Math.round(z * 100), Math.round(angulo(rumo) * 1000));
  }
  fechar(circuito: CircuitoId, tempo: number): Fantasma { const f = { circuito, tempo, pontos: this.pontos }; this.pontos = []; return f; }
  zerar(): void { this.pontos = []; }
}
/** Onde o fantasma está no segundo `t` da volta; nulo depois que ele termina. */
export function onde(f: Fantasma, t: number): { x: number; z: number; rumo: number } | null {
  const n = f.pontos.length / 3, u = Math.max(0, t) / INTERVALO, i = Math.floor(u); if (t > f.tempo + INTERVALO || n < 1) return null;
  const a = Math.min(i, n - 1) * 3, b = Math.min(i + 1, n - 1) * 3, k = u - i, p = f.pontos, r = p[a + 2]! / 1000;
  return { x: (p[a]! + (p[b]! - p[a]!) * k) / 100, z: (p[a + 1]! + (p[b + 1]! - p[a + 1]!) * k) / 100, rumo: r + angulo(p[b + 2]! / 1000 - r) * k };
}
/** Lê o que ficou guardado no navegador; qualquer estrago vira nulo. */
export function ler(texto: string | null, circuito: CircuitoId): Fantasma | null {
  if (!texto) return null;
  try {
    const f = JSON.parse(texto) as Partial<Fantasma> | null, p = f?.pontos;
    if (!f || f.circuito !== circuito || typeof f.tempo !== 'number' || !(f.tempo > 0) || !Array.isArray(p) || p.length % 3 || p.length > MAXIMO * 3 || p.length / 3 < f.tempo / INTERVALO - 3 || !p.every(Number.isFinite)) return null;
    return { circuito, tempo: f.tempo, pontos: [...p] };
  } catch { return null; }
}
/** Compara o relógio do jogador com o do fantasma no mesmo ponto da pista. */
export class Comparador {
  private readonly s: Float32Array;
  constructor(f: Fantasma, onde: (x: number, z: number) => number, volta: number) {
    const n = f.pontos.length / 3; this.s = new Float32Array(n); let maior = 0;
    for (let i = 0; i < n; i++) { const s = onde(f.pontos[i * 3]! / 100, f.pontos[i * 3 + 1]! / 100); if (!(i < n / 4 && s > volta / 2) && !(i > (n * 3) / 4 && s < volta / 2)) maior = Math.max(maior, s); this.s[i] = maior; }
  }
  /** Segundos a mais que o fantasma; negativo quando o jogador está na frente. */
  diferenca(t: number, s: number): number {
    let a = 0, b = this.s.length - 1; while (a < b) { const m = (a + b) >> 1; if (this.s[m]! < s) a = m + 1; else b = m; }
    const antes = this.s[Math.max(0, a - 1)]!, d = this.s[a]! - antes, k = a > 0 && d > 0 ? Math.min(1, Math.max(0, (s - antes) / d)) : 1; return t - (Math.max(0, a - 1) + (a > 0 ? k : 0)) * INTERVALO;
  }
}
