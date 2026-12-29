/**
 * A rede da cesta: doze laços de corda presos ao aro, simulados corda por corda.
 * A bola abre o gargalo, estica a malha e, ao sair, a corda solta chicoteia para cima.
 * Coordenadas locais do aro: origem no centro, Y para cima. Hot path: mutates in place for per-frame speed.
 */
import { ARO_R, BOLA_R, GRAVIDADE, sorteio } from '../jogo/quadra.ts';

/** O que encosta na rede: bola, mãos, cabeça de quem se pendura. */
export interface Esfera { x: number; y: number; z: number; r: number }

const LACOS = 12, FILAS = 6;
/** Raio e altura de cada fila de nós com a rede parada. */
const FORMA: ReadonlyArray<readonly [number, number]> = [[ARO_R, 0], [0.198, -0.075], [0.166, -0.15], [0.136, -0.225], [0.114, -0.3], [0.1, -0.37], [0.104, -0.44]];
export const FUNDO = FORMA[FILAS]![1];
const CORDA = 0.0045, SUB = 4, VOLTAS = 7;
/** Volta à forma: a corda trançada é um pouco rígida e a malha não murcha. Limite em m/s². */
const MOLA = 95, MOLA_MAX = 13, FREIO = 2.1;

export class Rede {
  /** Posição atual dos nós, três números por nó. Os primeiros `LACOS` ficam presos no aro. */
  readonly nos: Float32Array;
  readonly cordas: ReadonlyArray<readonly [number, number]>;
  private readonly antes: Float32Array;
  private readonly repouso: Float32Array;
  private readonly tamanho: Float32Array;
  private readonly fila: Uint8Array;
  private readonly bolaAntes = { x: 0, y: 9, z: 0 };
  private dentro = false;
  private quieta = 0;
  private readonly acaso = sorteio(7);

  constructor() {
    const pos: number[] = [], fila: number[] = [], cordas: Array<[number, number]> = [];
    const no = (r: number, y: number, a: number, f: number): number => { pos.push(Math.cos(a) * r, y, Math.sin(a) * r); fila.push(f); return fila.length - 1; };
    const ang = (i: number, f: number): number => ((i + (f % 2) * 0.5) / LACOS) * Math.PI * 2;
    const grade: number[][] = FORMA.map(([r, y], f) => Array.from({ length: LACOS }, (_, i) => no(r, y, ang(i, f), f)));
    for (let f = 0; f < FILAS; f++) for (let i = 0; i < LACOS; i++) for (const lado of [0, 1]) {
      // Cada nó desce em V para os dois vizinhos; um nó no meio deixa a corda dobrar.
      const j = (i + (f % 2 ? lado : lado - 1) + LACOS) % LACOS, a = grade[f]![i]!, b = grade[f + 1]![j]!;
      const m = no(1, 0, 0, f + 1), k = m * 3;
      for (let e = 0; e < 3; e++) pos[k + e] = (pos[a * 3 + e]! + pos[b * 3 + e]!) / 2;
      cordas.push([a, m], [m, b]);
    }
    this.cordas = cordas; this.nos = Float32Array.from(pos); this.antes = Float32Array.from(pos); this.repouso = Float32Array.from(pos); this.fila = Uint8Array.from(fila);
    this.tamanho = Float32Array.from(cordas.map(([a, b]) => Math.hypot(pos[a * 3]! - pos[b * 3]!, pos[a * 3 + 1]! - pos[b * 3 + 1]!, pos[a * 3 + 2]! - pos[b * 3 + 2]!)));
    for (let i = 0; i < 240; i++) this.passo(1 / 240, []);
    this.antes.set(this.nos); this.repouso.set(this.nos);
  }

  /** `inclina`: giro do aro, em radianos, em volta da tabela, que fica a `braco` metros em +X. Devolve se a rede se mexeu. */
  passar(dt: number, bola: Esfera, corpos: readonly Esfera[], inclina: number, braco: number): boolean {
    const perto = Math.hypot(bola.x, bola.z) < 0.5 && Math.abs(bola.y + 0.2) < 0.55, mexe = perto || corpos.length > 0 || Math.abs(inclina) > 1e-3;
    this.quieta = mexe ? 0 : this.quieta + dt;
    const b = this.bolaAntes, salto = Math.hypot(bola.x - b.x, bola.y - b.y, bola.z - b.z) > 1.2;
    if (salto) { b.x = bola.x; b.y = bola.y; b.z = bola.z; }
    if (this.quieta > 3.5) { b.x = bola.x; b.y = bola.y; b.z = bola.z; return false; }
    const c = Math.cos(inclina), s = Math.sin(inclina);
    for (let i = 0; i < LACOS; i++) {
      const x = this.repouso[i * 3]! - braco;
      this.nos[i * 3] = x * c + braco; this.nos[i * 3 + 1] = x * s; this.nos[i * 3 + 2] = this.repouso[i * 3 + 2]!;
      for (let e = 0; e < 3; e++) this.antes[i * 3 + e] = this.nos[i * 3 + e]!;
    }
    const h = dt / SUB, vy = dt > 0 ? (bola.y - b.y) / dt : 0;
    for (let k = 1; k <= SUB; k++) {
      const f = k / SUB, y0 = this.meio.y;
      this.meio.x = b.x + (bola.x - b.x) * f; this.meio.y = b.y + (bola.y - b.y) * f; this.meio.z = b.z + (bola.z - b.z) * f; this.meio.r = bola.r + CORDA;
      const r = Math.hypot(this.meio.x, this.meio.z);
      if (r < ARO_R && this.meio.y < -0.05 && this.meio.y > FUNDO) this.dentro = true;
      if (this.dentro && y0 > FUNDO - 0.07 && this.meio.y <= FUNDO - 0.07) { this.dentro = false; this.chicotear(-vy, h); }
      if (r > 0.45) this.dentro = false;
      this.passo(h, corpos);
    }
    b.x = bola.x; b.y = bola.y; b.z = bola.z;
    return true;
  }
  private readonly meio: Esfera = { x: 0, y: 9, z: 0, r: BOLA_R };

  /** A bola largou o gargalo: a corda esticada volta para cima, mais forte embaixo e desigual entre os laços. */
  private chicotear(v: number, h: number): void {
    if (v <= 0.5) return;
    const sobe = Math.min(5.6, 0.3 + v * 0.8), torto = this.acaso() * Math.PI * 2, vies = 0.12 + this.acaso() * 0.2;
    for (let i = LACOS; i < this.fila.length; i++) {
      const k = i * 3, u = (this.fila[i]! / FILAS) ** 1.6, a = Math.atan2(this.nos[k + 2]!, this.nos[k]!), forca = sobe * u * (1 + Math.cos(a - torto) * vies + (this.acaso() - 0.5) * 0.24);
      this.antes[k + 1] = this.nos[k + 1]! - forca * h;
      const abre = v * 0.1 * u; this.antes[k] = this.nos[k]! - (Math.cos(a) * abre + Math.cos(torto) * vies * v * 0.25) * h; this.antes[k + 2] = this.nos[k + 2]! - (Math.sin(a) * abre + Math.sin(torto) * vies * v * 0.25) * h;
    }
  }

  private passo(h: number, corpos: readonly Esfera[]): void {
    const p = this.nos, o = this.antes, q = this.repouso, perde = Math.exp(-FREIO * h), g = GRAVIDADE * h * h;
    for (let k = LACOS * 3; k < p.length; k += 3) {
      const dx = q[k]! - p[k]!, dy = q[k + 1]! - p[k + 1]!, dz = q[k + 2]! - p[k + 2]!, d = Math.hypot(dx, dy, dz), m = d > 1e-6 ? (Math.min(MOLA * d, MOLA_MAX) / d) * h * h : 0;
      const x = p[k]!, y = p[k + 1]!, z = p[k + 2]!;
      p[k] = x + (x - o[k]!) * perde + dx * m; p[k + 1] = y + (y - o[k + 1]!) * perde - g + dy * m * 0.4; p[k + 2] = z + (z - o[k + 2]!) * perde + dz * m;
      o[k] = x; o[k + 1] = y; o[k + 2] = z;
    }
    for (let v = 0; v < VOLTAS; v++) {
      for (let i = 0; i < this.cordas.length; i++) {
        const [a, b] = this.cordas[i]!, ka = a * 3, kb = b * 3, dx = p[kb]! - p[ka]!, dy = p[kb + 1]! - p[ka + 1]!, dz = p[kb + 2]! - p[ka + 2]!, d = Math.hypot(dx, dy, dz) || 1e-6, L = this.tamanho[i]!;
        // Corda só puxa; dobrada, resiste pouco.
        const e = d > L ? (d - L) / d : ((d - L) / d) * 0.12, preso = a < LACOS, wa = preso ? 0 : 0.5, wb = preso ? 1 : 0.5;
        p[ka] = p[ka]! + dx * e * wa; p[ka + 1] = p[ka + 1]! + dy * e * wa; p[ka + 2] = p[ka + 2]! + dz * e * wa;
        p[kb] = p[kb]! - dx * e * wb; p[kb + 1] = p[kb + 1]! - dy * e * wb; p[kb + 2] = p[kb + 2]! - dz * e * wb;
      }
      this.empurrar(this.meio, 0.5);
      for (const c of corpos) this.empurrar(c, 0.35);
    }
  }

  /** Tira os nós de dentro da esfera; o atrito arrasta a corda junto. */
  private empurrar(c: Esfera, arrasta: number): void {
    if (c.y - c.r > 0.5 || c.y + c.r < FUNDO - 0.35 || Math.hypot(c.x, c.z) > ARO_R + c.r + 0.3) return;
    const p = this.nos, o = this.antes, r2 = c.r * c.r;
    for (let k = LACOS * 3; k < p.length; k += 3) {
      const dx = p[k]! - c.x, dy = p[k + 1]! - c.y, dz = p[k + 2]! - c.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= r2) continue;
      const d = Math.sqrt(d2) || 1e-6, e = (c.r - d) / d;
      p[k] = p[k]! + dx * e; p[k + 1] = p[k + 1]! + dy * e; p[k + 2] = p[k + 2]! + dz * e;
      o[k] = o[k]! + (p[k]! - o[k]!) * arrasta * 0.2; o[k + 1] = o[k + 1]! + (p[k + 1]! - o[k + 1]!) * arrasta * 0.2; o[k + 2] = o[k + 2]! + (p[k + 2]! - o[k + 2]!) * arrasta * 0.2;
    }
  }
}
export const RAIO_DA_CORDA = CORDA;
