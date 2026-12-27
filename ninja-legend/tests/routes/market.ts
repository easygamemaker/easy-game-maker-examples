import { col, cutDown, dropTo, heading, hunt, jumpTo, lob, script, until, use, walk, type Route } from '../pilot';

export const MARKET: Readonly<Record<string, Route>> = {
  'market-1': {
    shadow: () => script(
      jumpTo(6, 12), jumpTo(11, 9), dropTo(15), walk(12), until((w) => heading(w, 0) > 0 && col(w, 0) < 21.5), walk(19, true), lob('bomb', -0.7, 0.9), use(),
      until((w) => col(w, 0) < 18.6), use(), walk(24, true), walk(34), jumpTo(36.5, 12), jumpTo(41, 9), until((w) => col(w, 1) < 42), walk(45.4), dropTo(15), walk(47),
    ),
    blade: () => script(hunt(0), hunt(1), walk(47)),
  },
  'market-2': {
    shadow: () => script(
      walk(23.6), lob('dart', 7, -4.6), jumpTo(27, 12), until((w) => col(w, 0) < 31), walk(33, true), dropTo(15), walk(38), jumpTo(41, 12), jumpTo(45, 9), walk(48.7), dropTo(15), walk(51),
    ),
    blade: () => script(hunt(0), hunt(1), walk(51)),
  },
  'market-3': {
    shadow: () => script(
      jumpTo(5, 12), jumpTo(3, 10), jumpTo(8.4, 8), walk(11, true), use(), until((w) => heading(w, 0) < 0 && col(w, 0) < 10.4), use(), walk(14, true), walk(32), walk(34.5),
      until((w) => heading(w, 2) < 0 && col(w, 2) < 33), walk(36), dropTo(15), walk(39),
    ),
    blade: () => script(jumpTo(5, 12), jumpTo(3, 10), jumpTo(8.4, 8), hunt(0), walk(36), dropTo(15), hunt(2), hunt(1), walk(39)),
  },
  'market-4': {
    shadow: () => script(
      jumpTo(5, 12), jumpTo(8, 9), jumpTo(11, 7), walk(22.4), use(), jumpTo(33, 7), walk(43, true), walk(44.4, true), dropTo(15), walk(46), use(),
      until((w) => heading(w, 3) > 0 && col(w, 3) > 52), walk(49.3, true), jumpTo(52, 12), until((w) => heading(w, 3) < 0 && col(w, 3) < 51), walk(54.6), dropTo(15), walk(59),
    ),
    blade: () => script(cutDown(1), hunt(2), hunt(0), hunt(3), walk(59)),
  },
};
