/** Três partidas, uma por quadra. O progresso é um valor simples, guardado no navegador. */
import { DUPLAS, LOCAIS, rival, type DuplaId, type QuadraId } from './equipes.ts';

export type Placar = readonly [number, number];
export interface Campeonato {
  readonly versao: 1; readonly dupla: DuplaId;
  /** Dificuldade escolhida no começo, de 0 a 1. */
  readonly base: number;
  /** Só as vitórias, na ordem das quadras. */
  readonly placares: readonly Placar[];
  readonly derrotas: number; readonly campeao: boolean;
}
export interface Confronto { readonly numero: number; readonly quadra: QuadraId; readonly minha: DuplaId; readonly deles: DuplaId; readonly nivel: number }
export type Guarda = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const CHAVE = 'street-campeonato';
/** Quanto cada partida soma à dificuldade escolhida. */
const DEGRAU = [-0.15, 0, 0.15] as const;

export const novoCampeonato = (dupla: DuplaId, base: number): Campeonato => ({ versao: 1, dupla, base, placares: [], derrotas: 0, campeao: false });

export function confronto(c: Campeonato): Confronto | null {
  const i = c.placares.length, l = LOCAIS[i];
  if (!l) return null;
  return { numero: i + 1, quadra: l.id, minha: c.dupla, deles: rival(c.dupla, l.id), nivel: Math.min(1, Math.max(0, c.base + DEGRAU[i]!)) };
}

/** Vitória avança; derrota repete a partida. */
export function registrar(c: Campeonato, p: Placar): Campeonato {
  if (p[0] <= p[1]) return { ...c, derrotas: c.derrotas + 1 };
  const placares = [...c.placares, p];
  return { ...c, placares, campeao: placares.length === LOCAIS.length };
}

const inteiro = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const vitoria = (p: unknown): boolean => { const [a, b, ...sobra] = Array.isArray(p) ? (p as unknown[]) : []; return inteiro(a) && inteiro(b) && a > b && !sobra.length; };
function valido(v: unknown): v is Omit<Campeonato, 'campeao'> {
  if (typeof v !== 'object' || v === null) return false;
  const c = v as Record<string, unknown>;
  return c.versao === 1 && DUPLAS.some((d) => d.id === c.dupla) && typeof c.base === 'number' && c.base >= 0 && c.base <= 1 && inteiro(c.derrotas)
    && Array.isArray(c.placares) && c.placares.length <= LOCAIS.length && c.placares.every(vitoria);
}

export function abrir(g: Guarda): Campeonato | null {
  try {
    const v: unknown = JSON.parse(g.getItem(CHAVE) ?? 'null');
    return valido(v) ? { versao: 1, dupla: v.dupla, base: v.base, placares: v.placares, derrotas: v.derrotas, campeao: v.placares.length === LOCAIS.length } : null;
  } catch { return null; }
}

/** Falso quando o navegador não deixa guardar: o campeonato segue valendo até fechar a página. */
export function guardar(g: Guarda, c: Campeonato | null): boolean {
  try { if (c) g.setItem(CHAVE, JSON.stringify(c)); else g.removeItem(CHAVE); return true; } catch { return false; }
}
