/** Lê public/mov/movimentos.bin e entrega poses. Hot path: mutates in place for per-frame speed. */
import { NOSSOS, OSSOS } from './comum.ts';

export interface Clipe {
  nome: string; dur: number; n: number; ini: number;
  ciclo?: boolean; vel?: [number, number]; bola?: 'E' | 'D';
  /** Instante que define o gesto: bater na bola, alcançar a bola. */
  chave?: number;
  /** Sai do chão, ponto mais alto, volta ao chão. */
  ar?: [number, number, number];
  salto?: number;
  /** Condução: segundo de cada toque na bola e o pé que toca (0 esquerdo, 1 direito). */
  toques?: [number, 0 | 1][];
  /** Bola na mão: fração do ciclo em que a bola sai da mão, e segundos até voltar. */
  solta?: number; livre?: number;
}

/** Uma pose: giros locais em relação à pose comum, quadril em comprimentos de perna e apoio dos pés. */
export interface Pose { g: Float32Array; h: Float32Array; raiz: Float32Array; apoio: Float32Array }

export const criarPose = (): Pose => {
  const g = new Float32Array(NOSSOS * 4);
  for (let i = 3; i < g.length; i += 4) g[i] = 1;
  return { g, h: new Float32Array([0, 1, 0]), raiz: new Float32Array(2), apoio: new Float32Array(2) };
};

export class Movimentos {
  readonly clipes = new Map<string, Clipe>();
  private readonly dados: Int16Array;
  private readonly passo: number;
  private readonly escala: number;

  constructor(buf: ArrayBuffer) {
    const tam = new DataView(buf).getUint32(0, true);
    const cab = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, tam))) as { passo: number; escala: number; clipes: Clipe[] };
    this.passo = cab.passo; this.escala = cab.escala;
    this.dados = new Int16Array(buf, 4 + tam);
    for (const c of cab.clipes) this.clipes.set(c.nome, c);
  }

  static async abrir(url: string): Promise<Movimentos> {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Movimentos: ${r.status} em ${url}`);
    return new Movimentos(await r.arrayBuffer());
  }

  clipe(nome: string): Clipe {
    const c = this.clipes.get(nome);
    if (!c) throw new Error(`Movimento desconhecido: ${nome}`);
    return c;
  }

  /** Escreve em `p` a pose do clipe no instante `t` (segundos). Ciclos dão a volta sozinhos. */
  ler(nome: string, t: number, p: Pose): Pose {
    const c = this.clipe(nome), d = this.dados, passo = this.passo;
    const u = c.ciclo ? (((t / c.dur) % 1) + 1) % 1 : Math.min(1, Math.max(0, t / c.dur));
    const x = u * (c.n - 1), i = Math.min(c.n - 2, Math.floor(x)), f = x - i;
    const a = c.ini + i * passo, b = a + passo, k = 1 / this.escala, G = NOSSOS * 4;
    for (let q = 0; q < G; q += 4) misturarGiro(p.g, q, d, a + q, d, b + q, f);
    for (let j = 0; j < 3; j++) p.h[j] = (d[a + G + j]! * (1 - f) + d[b + G + j]! * f) * k;
    for (let j = 0; j < 2; j++) {
      p.raiz[j] = (d[a + G + 3 + j]! * (1 - f) + d[b + G + 3 + j]! * f) * k;
      p.apoio[j] = (d[a + G + 5]! >> j) & 1;
    }
    return p;
  }
}

/** Troca esquerda por direita. A numeração dos ossos está em comum.ts. */
export function espelhar(p: Pose): Pose {
  const g = p.g;
  const vira = (o: number): void => { g[o + 1] = -g[o + 1]!; g[o + 2] = -g[o + 2]!; };
  for (let k = 0; k < NOSSOS; k++) vira(k * 4);
  for (const [a, b] of PARES) for (let j = 0; j < 4; j++) { const x = g[a * 4 + j]!; g[a * 4 + j] = g[b * 4 + j]!; g[b * 4 + j] = x; }
  p.h[0] = -p.h[0]!; p.raiz[0] = -p.raiz[0]!;
  const x = p.apoio[0]!; p.apoio[0] = p.apoio[1]!; p.apoio[1] = x;
  return p;
}
const PARES = OSSOS.flatMap(([n], i) => (n.endsWith('E') ? [[i, OSSOS.findIndex(([m]) => m === `${n.slice(0, -1)}D`)] as const] : []));

export function copiar(de: Pose, para: Pose): Pose {
  para.g.set(de.g); para.h.set(de.h); para.raiz.set(de.raiz); para.apoio.set(de.apoio);
  return para;
}

type Serie = ArrayLike<number>;

/** Interpola dois giros e grava normalizado. Aceita Int16 cru, porque a escala some na normalização. */
export function misturarGiro(sai: Float32Array, o: number, a: Serie, ia: number, b: Serie, ib: number, f: number): void {
  const dot = a[ia]! * b[ib]! + a[ia + 1]! * b[ib + 1]! + a[ia + 2]! * b[ib + 2]! + a[ia + 3]! * b[ib + 3]!;
  const e = 1 - f, s = dot < 0 ? -f : f;
  const x = a[ia]! * e + b[ib]! * s, y = a[ia + 1]! * e + b[ib + 1]! * s, z = a[ia + 2]! * e + b[ib + 2]! * s, w = a[ia + 3]! * e + b[ib + 3]! * s;
  const l = 1 / (Math.hypot(x, y, z, w) || 1);
  sai[o] = x * l; sai[o + 1] = y * l; sai[o + 2] = z * l; sai[o + 3] = w * l;
}

/** `sai` = mistura de `a` e `b`. `ossos` limita a mistura a uma parte do corpo. */
export function misturar(sai: Pose, a: Pose, b: Pose, f: number, ossos?: readonly number[]): Pose {
  if (ossos) { for (const o of ossos) misturarGiro(sai.g, o * 4, a.g, o * 4, b.g, o * 4, f); return sai; }
  for (let q = 0; q < sai.g.length; q += 4) misturarGiro(sai.g, q, a.g, q, b.g, q, f);
  for (let j = 0; j < 3; j++) sai.h[j] = a.h[j]! * (1 - f) + b.h[j]! * f;
  for (let j = 0; j < 2; j++) sai.apoio[j] = (f < 0.5 ? a : b).apoio[j]!;
  return sai;
}
