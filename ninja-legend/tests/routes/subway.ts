import { col, dropTo, heading, hunt, jumpTo, script, until, use, walk, type Route } from '../pilot';

export const SUBWAY: Readonly<Record<string, Route>> = {
  'subway-1': {
    shadow: () => script(jumpTo(7.5, 8), walk(9.5), jumpTo(12, 5), walk(17.6), walk(19), dropTo(13), walk(33.6, true), jumpTo(35.5, 11), jumpTo(37, 8), jumpTo(40, 5), walk(46), until((w) => heading(w, 2) < 0 && col(w, 2) < 45.5), walk(48.6), dropTo(11), walk(51)),
    blade: () => script(hunt(0), hunt(1), hunt(2), walk(51)),
  },
  'subway-2': {
    shadow: () => script(jumpTo(11, 8), jumpTo(14.6, 6), walk(20, true), use(), until((w) => heading(w, 0) < 0 && col(w, 0) < 18.6), use(), walk(40), jumpTo(45, 8), jumpTo(48, 5), walk(53.4), dropTo(11), walk(55)),
    blade: () => script(hunt(1), hunt(2), hunt(3), jumpTo(45, 8), jumpTo(41, 6), hunt(0), jumpTo(45, 8), dropTo(11), walk(55)),
  },
  'subway-3': {
    shadow: () => script(
      until((w) => heading(w, 3) > 0), walk(11, true), use(), until((w) => heading(w, 3) < 0 && col(w, 3) < 7.4), use(), walk(29), jumpTo(31, 18), jumpTo(26.6, 16), walk(17, true), use(), until((w) => heading(w, 2) > 0 && col(w, 2) > 20.6), use(), walk(6.4),
      jumpTo(4, 13), walk(3), walk(5), until((w) => heading(w, 1) > 0 && col(w, 1) > 13 && col(w, 1) < 15), jumpTo(8.4, 11), walk(16, true), use(), until((w) => heading(w, 1) < 0 && col(w, 1) < 13), use(), walk(30), jumpTo(31, 8), until((w) => heading(w, 0) < 0 && col(w, 0) < 19), jumpTo(26.6, 6), walk(22), walk(15, true), use(), until((w) => heading(w, 0) > 0 && col(w, 0) > 17.5), use(), walk(11, true), walk(2),
    ),
    blade: () => script(hunt(3), walk(29), jumpTo(31, 18), jumpTo(26.6, 16), hunt(2), walk(6), jumpTo(4, 13), jumpTo(8.4, 11), hunt(1), walk(29.5), jumpTo(31, 8), jumpTo(26.6, 6), hunt(0), walk(2)),
  },
  'subway-4': {
    shadow: () => script(
      walk(6), walk(14), jumpTo(16.6, 11), jumpTo(17.5, 8), until((w) => heading(w, 0) < 0 && col(w, 0) < 21), jumpTo(22, 8), walk(25), dropTo(11), walk(26), use(), jumpTo(29, 8), jumpTo(32.6, 6), walk(36), jumpTo(40.6, 6), walk(47), jumpTo(51, 8), jumpTo(54, 5), walk(57.4), dropTo(11), walk(59),
    ),
    blade: () => script(hunt(0), hunt(1), hunt(2), hunt(3), walk(59)),
  },
};
