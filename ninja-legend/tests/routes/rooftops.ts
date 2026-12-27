import { climb, col, cutDown, dropTo, heading, jumpTo, script, slayer, until, use, walk, type Route } from '../pilot';

export const ROOFTOPS: Readonly<Record<string, Route>> = {
  'rooftops-1': {
    shadow: () => script(
      jumpTo(6, 12), jumpTo(10, 9), jumpTo(14, 6), walk(20), walk(23, true),
      until((w) => heading(w, 2) > 0 && col(w, 2) > 33 && (heading(w, 0) > 0 || col(w, 0) > 35.5)), walk(26), walk(31), walk(33, true), use(),
      until((w) => heading(w, 2) < 0 && col(w, 2) < 31), use(), walk(36, true), walk(45),
    ),
    blade: () => script(cutDown(1), walk(23.9), climb(25, 11), jumpTo(28, 10), cutDown(0), walk(40.2), dropTo(15), cutDown(2), walk(45)),
  },
  'rooftops-2': {
    shadow: () => script(jumpTo(5, 12), jumpTo(8, 9), jumpTo(12, 6), walk(15), walk(21, true), jumpTo(27, 9), jumpTo(32, 6), walk(39, true), walk(43), dropTo(15), walk(46)),
    blade: () => slayer,
  },
  'rooftops-3': {
    shadow: () => script(
      walk(27, true), use(), until((w) => heading(w, 3) > 0), until((w) => heading(w, 3) < 0 && col(w, 3) < 22), use(), walk(25, true), jumpTo(22, 12), walk(20.5, true),
      until((w) => heading(w, 2) < 0 && col(w, 2) < 11.5 && col(w, 2) > 10), walk(17.4, true), jumpTo(13, 12), walk(9, true),
      until((w) => heading(w, 2) > 0 && col(w, 2) > 13), walk(3.9), climb(5, 7),
      until((w) => heading(w, 0) > 0 && col(w, 0) > 12), jumpTo(9, 4), walk(11), jumpTo(17, 4), jumpTo(23, 4), walk(29),
    ),
    blade: () => script(cutDown(3), cutDown(2), walk(3.9), climb(5, 7), cutDown(0), cutDown(1), walk(29)),
  },
  'rooftops-4': {
    shadow: () => script(jumpTo(4, 12), jumpTo(7, 9), jumpTo(11, 6), walk(18, true), jumpTo(23, 6), walk(26), walk(29, true), jumpTo(34, 6), walk(41, true), jumpTo(45, 9), walk(46), dropTo(12), walk(48), walk(50)),
    blade: () => slayer,
  },
};
