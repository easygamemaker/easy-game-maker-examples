// Hot path: mutates in place for per-frame speed.
export const NAV_KEYS = ['up', 'down', 'left', 'right', 'ok', 'back', 'pause', 'help'] as const;
export type NavKey = (typeof NAV_KEYS)[number];
export type NavState = Readonly<Record<NavKey, boolean>>;

const REPEATS: ReadonlySet<NavKey> = new Set(['up', 'down', 'left', 'right']);
/** Seconds a direction is held before it repeats, and between repeats. */
const REPEAT = { first: 0.4, next: 0.12 } as const;

/** Turns what is held into menu steps: once per press, and again and again for a held direction. */
export class Nav {
  /** Seconds until the next repeat of each held key. */
  private readonly held = new Map<NavKey, number>(NAV_KEYS.map((k) => [k, Infinity]));

  /** `struck` has the keys that went down since the last step: they count even after a reset. */
  step(state: NavState, dt: number, struck?: NavState): NavKey[] {
    return NAV_KEYS.filter((key) => {
      if (!state[key]) {
        this.held.delete(key);
        return false;
      }
      const left = struck?.[key] ? undefined : this.held.get(key);
      if (left === undefined) {
        this.held.set(key, REPEATS.has(key) ? REPEAT.first : Infinity);
        return true;
      }
      if (left - dt > 0) {
        this.held.set(key, left - dt);
        return false;
      }
      this.held.set(key, REPEAT.next);
      return true;
    });
  }

  /** What is held now has to be let go before it counts. */
  reset(): void {
    for (const key of NAV_KEYS) this.held.set(key, Infinity);
  }
}

/** Keeps buttons quiet until they are released, so the press that closed a menu does not act in the game. */
export class Mute<K extends string> {
  private readonly quiet = new Set<K>();

  all(keys: readonly K[]): void {
    for (const key of keys) this.quiet.add(key);
  }

  filter(key: K, down: boolean): boolean {
    if (!down) this.quiet.delete(key);
    return down && !this.quiet.has(key);
  }
}
