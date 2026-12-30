/** Linha ideal e velocidade possível em cada ponto, calculadas ao abrir o circuito. */
import { ARRASTO, FORCA_FREIO, MASSA, MU, POTENCIA, PRESSAO } from './carro.ts';
import { G, limitar } from './comum.ts';
import type { Pista } from './pista.ts';

const GROSSO = 4, MARGEM = 1.7;
export class Tracado {
  private readonly lados: Float64Array; readonly velocidade: Float64Array; readonly tempoDeVolta: number;
  constructor(private readonly pista: Pista) {
    this.lados = this.linha(); this.velocidade = this.ritmo();
    let t = 0; for (const v of this.velocidade) t += pista.passo / v;
    this.tempoDeVolta = t;
  }
  /** Reduz a curvatura aos poucos: cada ponto procura a posição que deixa a linha mais reta, sem sair da pista. */
  private linha(): Float64Array {
    const p = this.pista, m = Math.floor(p.n / GROSSO), e = new Float64Array(m), max = p.largura / 2 - MARGEM;
    const s = Array.from({ length: m }, (_, i) => p.em((i / m) * p.comprimento)), nx = s.map((q) => Math.cos(q.rumo)), nz = s.map((q) => -Math.sin(q.rumo));
    const X = (i: number): number => { const k = (i + m) % m; return s[k]!.x + nx[k]! * e[k]!; }, Z = (i: number): number => { const k = (i + m) % m; return s[k]!.z + nz[k]! * e[k]!; };
    for (let volta = 0; volta < 1500; volta++) for (let i = 0; i < m; i++) {
      // Minimiza a soma das segundas diferenças em torno do ponto i.
      const ax = (4 * (X(i - 1) + X(i + 1)) - X(i - 2) - X(i + 2)) / 6, az = (4 * (Z(i - 1) + Z(i + 1)) - Z(i - 2) - Z(i + 2)) / 6;
      e[i] = limitar((ax - s[i]!.x) * nx[i]! + (az - s[i]!.z) * nz[i]!, -max, max);
    }
    return Float64Array.from({ length: p.n }, (_, i) => { const f = (i / p.n) * m, k = Math.floor(f), t = f - k, u = (1 - Math.cos(t * Math.PI)) / 2; return limitar(e[k % m]! * (1 - u) + e[(k + 1) % m]! * u, -max, max); });
  }
  private ritmo(): Float64Array {
    const p = this.pista, n = p.n, x = new Float64Array(n), z = new Float64Array(n), v = new Float64Array(n), curva = new Float64Array(n);
    for (let i = 0; i < n; i++) { const w = p.mundo(i * p.passo, this.lados[i]!); x[i] = w.x; z[i] = w.z; }
    for (let i = 0; i < n; i++) {
      const a = (i + n - 4) % n, b = (i + 4) % n, r1 = Math.atan2(x[i]! - x[a]!, z[i]! - z[a]!), r2 = Math.atan2(x[b]! - x[i]!, z[b]! - z[i]!);
      curva[i] = Math.abs(Math.atan2(Math.sin(r2 - r1), Math.cos(r2 - r1))) / (4 * p.passo);
      const resto = curva[i]! - (MU * PRESSAO) / MASSA;
      v[i] = resto > 1e-5 ? Math.min(92, Math.sqrt((MU * G) / resto)) : 92;
    }
    const sobra = (i: number, vel: number): number => { const max = MU * (G + (PRESSAO * vel * vel) / MASSA), lado = curva[i]! * vel * vel; return Math.sqrt(Math.max(0, max * max - lado * lado)); };
    for (let volta = 0; volta < 2; volta++) {
      for (let k = n - 1; k >= 0; k--) { const prox = v[(k + 1) % n]!, freio = Math.min(FORCA_FREIO, sobra(k, prox) * 0.9) + (ARRASTO * prox * prox) / MASSA; v[k] = Math.min(v[k]!, Math.sqrt(prox * prox + 2 * freio * p.passo)); }
      for (let k = 0; k < n; k++) { const ant = v[(k + n - 1) % n]!, motor = Math.min(POTENCIA / Math.max(ant, 12) / MASSA, sobra(k, ant) * 0.6) - (ARRASTO * ant * ant) / MASSA; v[k] = Math.min(v[k]!, Math.sqrt(Math.max(16, ant * ant + 2 * motor * p.passo))); }
    }
    return v;
  }
  private ler(a: Float64Array, s: number): number { const f = this.pista.volta(s) / this.pista.passo, i = Math.floor(f) % this.pista.n, t = f - Math.floor(f); return a[i]! + (a[(i + 1) % this.pista.n]! - a[i]!) * t; }
  lado(s: number): number { return this.ler(this.lados, s); }
  veloz(s: number): number { return this.ler(this.velocidade, s); }
}
