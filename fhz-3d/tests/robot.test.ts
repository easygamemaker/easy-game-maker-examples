import { describe, expect, it } from 'vitest';
import { castOf, PER_PLACE, PLACES, STAGES } from '../src/data/stages';
import { pull, type Vec } from '../src/sim/sling';
import { createWorld, starsOf, fruitsLeft, step, type World } from '../src/sim/world';
import { FRUITS, ZOMBIES } from '../src/sim/tuning';

const DT = 1 / 60;
const LIMIT = 180;
/** Moments of the flight when the robot tries the power. The first is never. */
const TAPS = [99, 0.35, 0.6, 0.85, 1.1, 1.4] as const;
const left = (w: World): number => w.zombies.reduce((n, z) => n + z.hits, 0);

/** Plays one shot to its end, with the power at a moment of the flight. */
function shoot(from: World, release: Vec, tapAt: number): World {
  let w = step(from, { release }, DT);
  for (let t = 0; t < 12 && w.phase === 'play' && w.fruit && w.fruit.state !== 'sling'; t += DT) w = step(w, { tap: t >= tapAt && t < tapAt + DT }, DT);
  return w;
}

/** Tries pulls and moments: what a player learns by practice. */
function bestShot(w: World): World {
  let best: World | null = null;
  for (let angle = 0.06; angle < 0.9; angle += 0.07) for (const tap of TAPS) {
    const after = shoot(w, pull(-Math.cos(angle) * 180, Math.sin(angle) * 180), tap);
    if (!best || left(after) < left(best)) best = after;
  }
  return best!;
}

function play(w: World): World {
  let now = w;
  for (let t = 0; t < LIMIT && now.phase !== 'won' && now.phase !== 'lost'; t += DT) now = now.phase === 'play' && now.fruit?.state === 'sling' ? bestShot(now) : step(now, {}, DT);
  return now;
}

describe('the stages', () => {
  it('are in six places', () => { expect(PLACES.map((p) => p.id)).toEqual(['italia', 'rio', 'franca', 'novayork', 'favela', 'saofrancisco']); });
  it('are three for each place, in the order of the places', () => {
    expect(STAGES.map((s) => s.place)).toEqual(PLACES.flatMap((p) => Array(PER_PLACE).fill(p.id)));
  });
  it('use every zombie and every fruit of the game', () => {
    const casts = STAGES.map((s) => castOf(s.stage));
    expect(new Set(casts.flatMap((c) => c.fruits)).size).toBe(Object.keys(FRUITS).length);
    expect(new Set(casts.flatMap((c) => c.zombies)).size).toBe(Object.keys(ZOMBIES).length);
  });
  it.each(STAGES)('$name loads at most three kinds of fruit and of zombie', ({ stage }) => {
    const cast = castOf(stage);
    expect(cast.fruits.length).toBeLessThanOrEqual(3);
    expect(cast.zombies.length).toBeLessThanOrEqual(3);
  });
});

describe('a robot plays every stage', () => {
  it.each(STAGES)('$name can be won with three stars', ({ stage }) => {
    const end = play(createWorld(stage));
    expect(end.phase).toBe('won');
    expect(starsOf(fruitsLeft(end))).toBe(3);
  });
  it.each(STAGES)('$name is lost by who does nothing', ({ stage }) => {
    let w = createWorld(stage);
    for (let t = 0; t < LIMIT && w.phase !== 'lost'; t += DT) w = step(w, {}, DT);
    expect(w.phase).toBe('lost');
  });
});
