import { FINAL } from './data/stages';

export interface Result { readonly stars: number; readonly score: number }
/** `seen` is true after the opening film was shown. */
export interface Save { readonly muted: boolean; readonly seen: boolean; readonly stages: readonly (Result | null)[] }

const KEY = 'fhz3d';
export const EMPTY: Save = { muted: false, seen: false, stages: [] };

export function withResult(save: Save, index: number, stars: number, score: number): Save {
  const old = save.stages[index];
  const best = { stars: Math.max(stars, old?.stars ?? 0), score: Math.max(score, old?.score ?? 0) };
  const stages = Array.from({ length: Math.max(save.stages.length, index + 1) }, (_, i) => (i === index ? best : save.stages[i] ?? null));
  return { ...save, stages };
}

export const unlocked = (save: Save, index: number): boolean => index === 0 || Boolean(save.stages[index - 1]);

/** The first stage without a result, or the first of all when every one is won. */
export function nextStage(save: Save): number {
  const open = Array.from({ length: FINAL + 1 }, (_, i) => save.stages[i]).findIndex((r) => !r);
  return Math.max(0, open);
}

export type Word = 'muitobem' | 'arrasou' | 'perfeito';
export const resultWord = (stars: number): Word => (stars >= 3 ? 'perfeito' : stars === 2 ? 'arrasou' : 'muitobem');

const isResult = (r: unknown): boolean => {
  if (r === null) return true;
  const { stars, score } = (r ?? {}) as Partial<Result>;
  return Number.isFinite(stars) && Number.isFinite(score) && stars! >= 1 && stars! <= 3;
};

/** Whatever was stored, a valid save comes out. */
export function parse(text: string | null): Save {
  try {
    const d = JSON.parse(text ?? 'null') as Partial<Save> | null;
    if (typeof d?.muted !== 'boolean' || !Array.isArray(d.stages) || !d.stages.every(isResult)) return EMPTY;
    return { muted: d.muted, seen: d.seen === true, stages: d.stages };
  } catch {
    return EMPTY;
  }
}

/** A private window may refuse the storage: the game goes on without it. */
export function load(): Save {
  try { return parse(localStorage.getItem(KEY)); } catch { return EMPTY; }
}
export function store(save: Save): void {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (error) { console.warn('The progress could not be saved', error); }
}
