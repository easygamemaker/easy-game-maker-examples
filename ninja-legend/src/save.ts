import { DEFAULT_BINDINGS, parseBindings, type Bindings } from './input/bindings';
import type { Grade } from './sim/score';

export interface RoomResult { readonly grade: Grade; readonly style: 'shadow' | 'blade'; readonly ticks: number; readonly scroll: boolean }
export interface Options { readonly music: number; readonly effects: number; readonly shake: number; readonly flash: number }
export interface Save { readonly options: Options; readonly bindings: Bindings; readonly best: Readonly<Record<string, RoomResult>> }

const KEY = 'last-ninja-save';
export const LEVELS = 10;
const ORDER: readonly Grade[] = ['C', 'B', 'A', 'S'];
export const EMPTY_SAVE: Save = { options: { music: 7, effects: 8, shake: 10, flash: 10 }, bindings: DEFAULT_BINDINGS, best: {} };

export function withOption(save: Save, name: keyof Options, value: number): Save {
  return { ...save, options: { ...save.options, [name]: Math.max(0, Math.min(LEVELS, Math.round(value))) } };
}

/** Keeps the best of each part, even when they come from different runs. */
export function withResult(save: Save, room: string, now: RoomResult): Save {
  const old = save.best[room];
  if (!old) return { ...save, best: { ...save.best, [room]: { ...now } } };
  const top = ORDER.indexOf(now.grade) > ORDER.indexOf(old.grade) ? now : old;
  const kept = { grade: top.grade, style: top.style, ticks: Math.min(old.ticks, now.ticks), scroll: old.scroll || now.scroll };
  return { ...save, best: { ...save.best, [room]: kept } };
}

/** Starts the story again. The options and the keys stay. */
export const withoutProgress = (save: Save): Save => ({ ...save, best: {} });

export interface Totals { readonly rooms: number; readonly won: number; readonly top: number; readonly scrolls: number; readonly ticks: number }

/** What was done in all the rooms, for the end of the game. */
export function totals(save: Save, ids: readonly string[]): Totals {
  const done = ids.flatMap((id) => save.best[id] ?? []);
  return {
    rooms: ids.length, won: done.length, top: done.filter((r) => r.grade === 'S').length,
    scrolls: done.filter((r) => r.scroll).length, ticks: done.reduce((sum, r) => sum + r.ticks, 0),
  };
}

/** A room opens when the one before it was won. */
export const isOpen = (save: Save, rooms: readonly string[], index: number): boolean =>
  index === 0 || save.best[rooms[index - 1]!] !== undefined;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function readResult(v: unknown): RoomResult | null {
  if (!isRecord(v) || !ORDER.includes(v['grade'] as Grade) || typeof v['ticks'] !== 'number') return null;
  return { grade: v['grade'] as Grade, style: v['style'] === 'shadow' ? 'shadow' : 'blade', ticks: v['ticks'], scroll: v['scroll'] === true };
}

/** Reads a stored save. Anything that is not understood is left out. */
export function parseSave(text: string | null): Save {
  let raw: unknown;
  try {
    raw = JSON.parse(text ?? '');
  } catch {
    return EMPTY_SAVE;
  }
  if (!isRecord(raw)) return EMPTY_SAVE;
  const options = isRecord(raw['options']) ? raw['options'] : {};
  const known = (Object.keys(EMPTY_SAVE.options) as (keyof Options)[]).filter((k) => typeof options[k] === 'number');
  const base = known.reduce((save, k) => withOption(save, k, options[k] as number), EMPTY_SAVE);
  const best = Object.entries(isRecord(raw['best']) ? raw['best'] : {}).flatMap(([room, v]) => {
    const result = readResult(v);
    return result ? [[room, result] as const] : [];
  });
  return { ...base, bindings: parseBindings(raw['bindings']), best: Object.fromEntries(best) };
}

/** Save of this browser. Without storage (a private window, a strict portal) it lasts until the page closes. */
export class SaveStore {
  private current: Save;

  constructor() {
    this.current = parseSave(this.read());
  }

  private read(): string | null {
    try {
      return localStorage.getItem(KEY);
    } catch (error) {
      console.info('Progress lasts only while this page is open', error);
      return null;
    }
  }

  get value(): Save {
    return this.current;
  }

  set(save: Save): void {
    this.current = save;
    try {
      localStorage.setItem(KEY, JSON.stringify(save));
    } catch (error) {
      console.info('Progress could not be stored', error);
    }
  }
}
