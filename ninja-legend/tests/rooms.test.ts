import { describe, expect, test } from 'vitest';
import { ROOMS } from '../src/data/stages';
import { gradeOf } from '../src/sim/score';
import type { World } from '../src/sim/world';
import { drive, type Route } from './pilot';
import { MARKET } from './routes/market';
import { ROOFTOPS } from './routes/rooftops';
import { SUBWAY } from './routes/subway';
import { SUMMIT } from './routes/summit';
import { TOWER } from './routes/tower';

/** One way to win each room without being seen and one with the blade. */
const RUNS: Readonly<Record<string, Route>> = { ...ROOFTOPS, ...MARKET, ...SUBWAY, ...TOWER, ...SUMMIT };

describe.each(ROOMS.map((room) => [room.id, room] as const))('%s', (id, room) => {
  const run = RUNS[id]!;
  const grade = (w: World) => gradeOf(w.stats, w.guards.length, room.par);

  test('the shadow crosses it unseen, with the scroll', () => {
    const { w } = drive(room, run.shadow());
    expect({ status: w.status, alarms: w.stats.alarms, kills: w.stats.kills, scroll: w.stats.scroll, x: Math.round(w.player.body.x / 40), y: w.player.body.y / 40 })
      .toMatchObject({ status: 'won', alarms: 0, kills: w.boss ? 1 : 0, scroll: true });
    expect(grade(w)).toMatchObject({ style: 'shadow', grade: 'S' });
  });

  test('the blade cuts its way through', () => {
    const { w } = drive(room, run.blade());
    expect({ status: w.status, dead: w.guards.map((g) => g.state === 'dead'), x: Math.round(w.player.body.x / 40), y: w.player.body.y / 40, t: w.stats.tick })
      .toMatchObject({ status: 'won', dead: w.guards.map(() => true) });
    expect(grade(w).blade).toBeGreaterThanOrEqual(0.9);
  });

  test('only names pictures that exist', async () => {
    const art = (await import('../src/data/art.json')).default as Record<string, unknown>;
    for (const d of room.decor ?? []) expect(art).toHaveProperty(d.name);
  });
});
