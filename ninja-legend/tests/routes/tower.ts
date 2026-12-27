import { col, cross, dropTo, heading, hunt, jumpTo, rollPast, script, until, use, walk, type Route } from '../pilot';

export const TOWER: Readonly<Record<string, Route>> = {
  'tower-1': {
    shadow: () => script(cross(0, 1), cross(1, 1), cross(2, 1), jumpTo(22, 9), jumpTo(26, 7), walk(42, true), jumpTo(44, 8), walk(47.8, true), until((w) => heading(w, 1) < 0), dropTo(11), walk(51)),
    blade: () => script(cross(0, 1), cross(1, 1), cross(2, 1), hunt(0), hunt(1), walk(51)),
  },
  'tower-2': {
    shadow: () => script(
      until((w) => heading(w, 0) > 0 && col(w, 0) < 11.4), jumpTo(7.5, 8), jumpTo(12.6, 7), walk(19, true), cross(0, 1, true), cross(1, 1, true), walk(38, true), jumpTo(42, 8), walk(44), jumpTo(49.5, 8), walk(52), dropTo(11), walk(55),
    ),
    blade: () => script(hunt(0), rollPast(2, 1), rollPast(3, 1), rollPast(4, 1), hunt(1), hunt(2), walk(55)),
  },
  'tower-3': {
    shadow: () => script(
      until((w) => heading(w, 3) > 0 && col(w, 3) > 13), walk(7), jumpTo(10, 23), until((w) => heading(w, 3) < 0 && col(w, 3) < 9), walk(14.6), dropTo(26), walk(23), jumpTo(26.5, 23), jumpTo(23, 20), walk(20, true), cross(2, -1), jumpTo(14, 17), walk(8.6), dropTo(20), walk(4.6), use(), jumpTo(7.4, 14), until((w) => heading(w, 1) > 0 && col(w, 1) < 18), cross(1, 1), walk(20, true), use(), until((w) => heading(w, 1) < 0 && col(w, 1) < 18.4), use(), walk(22, true), walk(25), jumpTo(26.5, 11), jumpTo(23, 8), cross(0, -1), jumpTo(12, 5), walk(9.4), until((w) => heading(w, 0) > 0 && col(w, 0) > 9.6), walk(7.6), dropTo(8), walk(2),
    ),
    blade: () => script(hunt(3), walk(23), jumpTo(26.5, 23), jumpTo(23, 20), cross(2, -1), hunt(2), walk(4.6), use(), jumpTo(7.4, 14), cross(1, 1), hunt(1), walk(24), jumpTo(26.5, 11), jumpTo(23, 8), cross(0, -1), hunt(0), walk(2)),
  },
  'tower-4': {
    shadow: () => script(
      until((w) => heading(w, 1) > 0), walk(5, true), walk(12, true), use(), until((w) => heading(w, 1) < 0 && col(w, 1) < 11), use(), walk(14, true), walk(17), use(), walk(19.6), jumpTo(20.6, 8), until((w) => heading(w, 0) > 0), jumpTo(22.6, 5), walk(24, true), use(), walk(33), use(), walk(42), jumpTo(44, 8), jumpTo(47, 5), walk(51), jumpTo(54.6, 8), walk(57.6), dropTo(11), walk(63),
    ),
    blade: () => script(hunt(1), hunt(2), jumpTo(20.6, 8), jumpTo(22.6, 5), hunt(0), walk(33), use(), walk(36), dropTo(11), hunt(3), hunt(4), walk(63)),
  },
};
