import { expect, test } from 'vitest';
import { TRAINING } from '../src/data/training';
import { replay } from '../src/sim/replay';
import { gradeOf } from '../src/sim/score';
import { drive, dropTo, jumpTo, script, slayer, walk } from './pilot';

const grade = (w: ReturnType<typeof drive>['w']) => gradeOf(w.stats, w.guards.length, TRAINING.par);

test('the shadow crosses the practice room unseen and untouched', () => {
  const { w } = drive(TRAINING, script(
    jumpTo(2, 8), jumpTo(3, 5), walk(31, true), dropTo(8), walk(32, true), dropTo(11), walk(33, true), walk(34),
  ));
  expect(w.status).toBe('won');
  expect(w.stats).toMatchObject({ kills: 0, alarms: 0, scroll: true });
  expect(grade(w)).toMatchObject({ style: 'shadow', grade: 'S' });
});

test('the blade cuts through the practice room', () => {
  const { w } = drive(TRAINING, slayer);
  expect(w.status).toBe('won');
  expect(w.stats.kills).toBe(3);
  expect(grade(w).blade).toBeGreaterThanOrEqual(0.9);
});

test('a recording plays back to exactly the same end', () => {
  const { w, inputs } = drive(TRAINING, slayer);
  expect(replay(TRAINING, inputs)).toEqual(w);
});
