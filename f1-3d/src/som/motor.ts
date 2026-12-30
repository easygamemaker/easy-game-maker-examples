/** Motor V10 sintetizado explosão por explosão. Cada faixa de giro guarda o mesmo número de ciclos, então todas tocam travadas em fase e a passagem de uma para a outra não desafina. */
import { sorteio } from '../regras/comum.ts';

export const BANDAS = [4200, 6200, 8600, 11200, 13800, 16400, 19000] as const;
export const CICLOS = 48;
const CILINDROS = 10;
/** Diferenças fixas entre cilindros: criam o ronco grave por baixo da nota. */
const FORCA = [1.12, 0.9, 1.04, 0.86, 1.16, 0.94, 1.02, 0.83, 1.1, 0.92], ATRASO = [0, 0.05, -0.02, 0.04, 0.01, 0.06, -0.03, 0.03, 0, 0.05];
/** Ressonâncias do escapamento: frequência, largura, ganho acelerando e ganho sem acelerar. */
const TUBOS = [[210, 90, 0.75, 0.9], [560, 160, 1, 0.8], [1150, 260, 1.05, 0.55], [2150, 420, 0.8, 0.3], [3500, 700, 0.55, 0.14], [5600, 1200, 0.34, 0.06]] as const;

export const giroParaRpm = (giro: number): number => 4200 + Math.min(1.02, Math.max(0, giro)) * 14600;
export function misturar(rpm: number): number[] {
  const n = BANDAS.length, r = Array.from({ length: n }, () => 0); if (rpm <= BANDAS[0]) { r[0] = 1; return r; } if (rpm >= BANDAS[n - 1]!) { r[n - 1] = 1; return r; }
  const i = BANDAS.findIndex((b) => b > rpm) - 1, t = (rpm - BANDAS[i]!) / (BANDAS[i + 1]! - BANDAS[i]!); r[i] = Math.cos((t * Math.PI) / 2); r[i + 1] = Math.sin((t * Math.PI) / 2); return r;
}
export function sintetizar(rpm: number, gas: 0 | 1, sr: number): Float32Array {
  const N = Math.round((CICLOS * 120 * sr) / rpm), total = CICLOS * CILINDROS, a = sorteio(Math.round(rpm) + gas), pulso = new Float32Array(N), largura = sr * (gas ? 0.00021 : 0.00038);
  for (let k = 0; k < total; k++) {
    const c = k % CILINDROS, falha = !gas && a() < 0.05 ? 1.9 : 1, t = ((k + ATRASO[c]! + (a() - 0.5) * (gas ? 0.025 : 0.07)) / total) * N, f = FORCA[c]! * (1 + (a() - 0.5) * (gas ? 0.12 : 0.4)) * falha, L = Math.ceil(largura * 2);
    for (let i = -L; i <= L; i++) { const p = Math.floor(t) + i, d = Math.abs(p - t) / (largura * 2); if (d < 1) { const j = ((p % N) + N) % N; pulso[j]! += f * (0.5 + 0.5 * Math.cos(Math.PI * d)) * (i < 0 ? 1 : 1 - d * 0.5) * (1 + (a() - 0.5) * 0.35); } }
  }
  const x = new Float32Array(N);
  for (const [f, b, on, off] of TUBOS) {
    // Ressonador de dois polos; a primeira volta só enche o tubo, para o fim emendar no começo.
    const r = Math.exp((-Math.PI * b) / sr), c1 = 2 * r * Math.cos((2 * Math.PI * f) / sr), c2 = -r * r, g = (gas ? on : off) * (1 - r) * 2.2; let y1 = 0, y2 = 0, ant = pulso[N - 1]!;
    for (let volta = 0; volta < 2; volta++) for (let i = 0; i < N; i++) { const e = pulso[i]!, y = g * (e - ant) + c1 * y1 + c2 * y2; ant = e; y2 = y1; y1 = y; if (volta) x[i]! += y; }
  }
  const nivel = (v: Float32Array): number => { let s = 0; for (const q of v) s += q * q; return Math.sqrt(s / N) || 1; }, forca = (gas ? 1.15 : 0.6) / nivel(x);
  for (let i = 0; i < N; i++) x[i] = Math.tanh(x[i]! * forca + (gas ? 0.18 : 0.05));
  let media = 0; for (const v of x) media += v / N; for (let i = 0; i < N; i++) x[i]! -= media;
  const fim = 0.2 / nivel(x); for (let i = 0; i < N; i++) x[i] = Math.max(-1, Math.min(1, x[i]! * fim)); return x;
}
