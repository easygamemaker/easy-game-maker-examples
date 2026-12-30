import { describe, expect, it } from 'vitest';
import { REST } from '../src/sim/tuning';
import { bandHold } from '../src/view/hold';

const at = (state: 'sling' | 'flight' | 'burst') => ({ state, x: REST.x, y: REST.y });

describe('where the fruit holds the rubber band', () => {
  it('lets go of the band when the fruit flies or bursts', () => {
    expect(bandHold(at('flight'), null, 60)).toBeNull();
    expect(bandHold(at('burst'), null, 60)).toBeNull();
    expect(bandHold(null, null, 60)).toBeNull();
  });
  it('passes behind the fruit, on the side away from the slingshot', () => {
    expect(bandHold(at('sling'), { x: -100, y: 0 }, 60)).toEqual({ x: REST.x - 145, y: REST.y });
  });
  it('rests under the fruit before the pull', () => {
    const hold = bandHold(at('sling'), null, 60)!;
    expect(hold.y).toBeGreaterThan(REST.y);
  });
});
