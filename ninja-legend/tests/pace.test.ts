import { describe, expect, it } from 'vitest';
import { Pace, resFor } from '../src/view/pace';

describe('the size of the picture', () => {
  it('stays when the card has time to spare', () => {
    expect(resFor(7, 1.5)).toBe(1.5);
    expect(resFor(10, 1.5)).toBe(1.5);
  });

  it('goes down to 720p when the card is close to its limit', () => {
    expect(resFor(13, 1.5)).toBe(1);
    expect(resFor(90, 1.5)).toBe(1);
  });

  it('never goes up, nor below the size without a graphics card', () => {
    expect(resFor(2, 1)).toBe(1);
    expect(resFor(90, 0.5)).toBe(0.5);
  });
});

describe('Pace', () => {
  /** Each picture takes `ms` to draw. */
  const setup = (ms: () => number) => {
    let clock = 0;
    const pace = new Pace(() => { clock += ms(); }, () => clock);
    const play = async (pictures: number) => { for (let i = 0; i < pictures; i++) { pace.watch(); await Promise.resolve(); } };
    return { pace, play };
  };

  it('says nothing before it saw enough pictures', async () => {
    const { pace, play } = setup(() => 13);
    await play(40);
    expect(pace.take()).toBeNull();
  });

  it('gives the middle of what it saw, so one slow picture does not count', async () => {
    let n = 0;
    const { pace, play } = setup(() => (n++ % 9 === 0 ? 80 : 13));
    await play(200);
    expect(pace.take()).toBe(13);
  });

  it('looks at the menu and at three rooms, and then leaves the card alone', async () => {
    let drawn = 0;
    const { pace, play } = setup(() => { drawn++; return 5; });
    for (let scene = 0; scene < 8; scene++) { await play(200); pace.take(); }
    expect(drawn).toBe(4 * 24);
  });
});
