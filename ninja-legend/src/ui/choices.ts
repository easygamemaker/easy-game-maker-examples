export interface MenuItem {
  readonly label: string;
  /** Text at the right, such as the level of an option. */
  readonly value?: () => string;
  readonly locked?: boolean;
  readonly act?: () => void;
  /** Left and right on the item. */
  readonly change?: (by: -1 | 1) => void;
}

/** Next item that can be chosen, going around the ends. */
export function nextIndex(items: readonly { readonly locked?: boolean }[], from: number, by: -1 | 1): number {
  for (let i = 1; i <= items.length; i++) {
    const at = (from + by * i + items.length * i) % items.length;
    if (!items[at]!.locked) return at;
  }
  return from;
}
