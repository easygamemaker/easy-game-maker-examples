/** Guarda os últimos segundos do lance e mostra o gol de novo, em câmera lenta. Hot path: mutates in place for per-frame speed. */
import { DT, giroCurto } from '../jogo/campo.ts';
import type { Gesto } from '../jogo/gestos.ts';
import type { Partida } from '../jogo/tipos.ts';

export const ANTES = 120, DEPOIS = 54, CORPOS = 23, LENTO = 0.5;
const TOTAL = ANTES + DEPOIS + 1, POR = 7;
export interface Corpo { x: number; z: number; rumo: number; vx: number; vz: number; gesto: Gesto | null; toque: { falta: number; desde: number } | null }
interface Rede { x: number; y: number; z: number; vx: number; vy: number; vz: number }

export class Replay {
  private readonly corpos = new Float32Array(TOTAL * CORPOS * POR); private readonly bolas = new Float32Array(TOTAL * 3); private readonly donos = new Int8Array(TOTAL); private readonly maos = new Int8Array(TOTAL);
  private readonly gestos: (Gesto | null)[] = new Array<Gesto | null>(TOTAL * CORPOS).fill(null); private readonly tempos = new Float32Array(TOTAL * CORPOS);
  private n = 0; private falta = -1; private rede: { em: number; r: Rede } | null = null; private t = -1; private bateu = false;
  /** Cópias com o tempo da cena; o gesto de verdade continua onde parou. */
  private readonly vistos = new Map<Gesto, Gesto>(); private readonly saida: Corpo = { x: 0, z: 0, rumo: 0, vx: 0, vz: 0, gesto: null, toque: null }; private readonly pe = { falta: 0, desde: 0 };

  zerar(): void { this.n = 0; this.falta = -1; this.rede = null; this.t = -1; this.vistos.clear(); }
  /** Chamado a cada passo da partida. Depois do gol grava só mais um pouco e para. */
  gravar(m: Partida, gol: boolean, rede: Rede | null): void {
    if (this.falta === 0) return; if (gol && this.falta < 0) this.falta = DEPOIS; else if (this.falta > 0) this.falta--;
    const k = this.n % TOTAL, b = m.bola; this.bolas.set([b.x, b.y, b.z], k * 3); this.donos[k] = m.dono?.id ?? -1; this.maos[k] = m.naMao?.id ?? -1;
    for (let i = 0; i < CORPOS; i++) { const p = i < 22 ? m.atletas[i]! : m.arbitro, o = (k * CORPOS + i) * POR, c = this.corpos; c[o] = p.x; c[o + 1] = p.z; c[o + 2] = p.rumo; c[o + 3] = p.vx; c[o + 4] = p.vz; if (i < 22) { const a = m.atletas[i]!; c[o + 5] = a.toque; c[o + 6] = a.desdeToque; } this.gestos[k * CORPOS + i] = p.gesto; this.tempos[k * CORPOS + i] = p.gesto?.t ?? 0; }
    if (rede && !this.rede) this.rede = { em: this.n, r: { ...rede } }; this.n++;
  }
  get pronto(): boolean { return this.falta === 0 && this.t < 0; }
  get rodando(): boolean { return this.t >= 0; }
  private get primeiro(): number { return Math.max(0, this.n - TOTAL); }
  comecar(): void { this.t = 0; this.bateu = false; }
  parar(): void { this.t = -1; this.falta = -2; this.n = 0; }
  /** Avança a cena. Devolve falso quando ela acaba. */
  passar(dt: number): boolean { this.t += (dt * LENTO) / DT; return this.primeiro + this.t < this.n - 1; }
  private onde(): [number, number, number] { const q = Math.min(this.n - 1, this.primeiro + this.t), i = Math.floor(q); return [i % TOTAL, Math.min(this.n - 1, i + 1) % TOTAL, q - i]; }
  bola(para: { set(x: number, y: number, z: number): unknown }): void { const [a, b, f] = this.onde(), l = (e: number): number => { const u = this.bolas[a * 3 + e]!, w = this.bolas[b * 3 + e]!; return Math.abs(w - u) > 2 ? w : u + (w - u) * f; }; para.set(l(0), l(1), l(2)); }
  get dono(): number { return this.donos[this.onde()[0]]!; }
  get naMao(): number { return this.maos[this.onde()[0]]!; }
  /** O corpo neste instante da cena. O objeto devolvido é reaproveitado. */
  corpo(i: number): Corpo {
    const [a, b, f] = this.onde(), c = this.corpos, o = (a * CORPOS + i) * POR, u = (b * CORPOS + i) * POR, s = this.saida, l = (e: number): number => c[o + e]! + (c[u + e]! - c[o + e]!) * f;
    s.x = l(0); s.z = l(1); s.rumo = c[o + 2]! + giroCurto(c[o + 2]!, c[u + 2]!) * f; s.vx = l(3); s.vz = l(4);
    const g = this.gestos[a * CORPOS + i] ?? null; if (!g) s.gesto = null; else { let v = this.vistos.get(g); if (!v) { v = { ...g }; this.vistos.set(g, v); } const t = this.tempos[a * CORPOS + i]!; v.t = this.gestos[b * CORPOS + i] === g ? t + (this.tempos[b * CORPOS + i]! - t) * f : t; s.gesto = v; }
    if (this.dono === i) { this.pe.falta = c[o + 5]!; this.pe.desde = c[o + 6]!; s.toque = this.pe; } else s.toque = null; return s;
  }
  /** A batida na rede, uma vez só, no instante em que aconteceu. */
  naRede(): Rede | null { if (this.bateu || !this.rede || this.primeiro + this.t < this.rede.em) return null; this.bateu = true; return this.rede.r; }
}
