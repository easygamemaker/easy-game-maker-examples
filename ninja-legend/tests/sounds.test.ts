import type { App } from 'easy-game-maker';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Sounds } from '../src/audio/Sounds';
import type { World } from '../src/sim/world';

/** The part of the audio of the engine that is used here: a channel holds one sound per key until it is stopped. */
function fakeAudio(): { app: App; heard: Set<string> } {
  const loaded = new Set<string>();
  const heard = new Set<string>();
  const audio = {
    hasBuffer: (name: string) => loaded.has(name),
    loadBuffer: async (name: string) => { loaded.add(name); },
    playOnChannel: (_: string, name: string) => { heard.add(name); },
    channel: () => ({ stop: (name: string) => { heard.delete(name); } }),
  };
  return { app: { audio } as unknown as App, heard };
}
const settle = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve, 0); });
const answer = (ok: boolean): Response => ({ ok, status: ok ? 200 : 503, arrayBuffer: async () => new ArrayBuffer(0) }) as Response;

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('the sounds of a place', () => {
  it('leaves only the ambience of the place one is in', async () => {
    vi.stubGlobal('fetch', async () => answer(true));
    const { app, heard } = fakeAudio();
    const sounds = new Sounds(app);
    for (const place of ['rooftops', 'market', 'subway', 'tower'] as const) {
      sounds.enter(place);
      await settle();
    }
    expect([...heard]).toEqual(['tower']);
    sounds.enter('rooftops');
    expect([...heard]).toEqual(['rain']);
  });

  it('silences the place one left while the new one is still loading', async () => {
    vi.stubGlobal('fetch', async () => answer(true));
    const { app, heard } = fakeAudio();
    const sounds = new Sounds(app);
    sounds.enter('rooftops');
    await settle();
    sounds.enter('subway');
    expect([...heard]).toEqual([]);
  });

  it('asks again for a sound that could not load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let online = false;
    vi.stubGlobal('fetch', async () => answer(online));
    const { app, heard } = fakeAudio();
    const sounds = new Sounds(app);
    sounds.enter('subway');
    await settle();
    expect([...heard]).toEqual([]);
    online = true;
    sounds.enter('subway');
    await settle();
    expect([...heard]).toEqual(['subway']);
  });
});

describe('the last blow of a stage', () => {
  function silentRoom(): { sounds: Sounds; levels: { music: number; ambience: number }; played: string[] } {
    const levels = { music: 1, ambience: 1 };
    const played: string[] = [];
    const audio = {
      hasBuffer: () => true, sfx: { play: (name: string) => { played.push(name); } }, music: { play: () => undefined },
      bus: () => ({ volume: 1, fade: (to: number) => { levels.music = to; } }),
      setChannelVolume: (_: string, to: number) => { levels.ambience = to; },
    };
    return { sounds: new Sounds({ audio } as unknown as App), levels, played };
  }
  const calmWorld = (focusing: boolean): World => ({ alarm: 0, focusing }) as unknown as World;

  it('hushes the music and the place, and brings them back with the colours', () => {
    const { sounds, levels, played } = silentRoom();
    sounds.finale('blow');
    expect(levels.music).toBeLessThan(0.1);
    expect(levels.ambience).toBeLessThan(0.1);
    sounds.finale('back');
    expect(levels.music).toBeCloseTo(0.5);
    sounds.finale('fall');
    expect(played).toEqual(['finale_blow', 'finale_back', 'finale_fall']);
  });

  it('stays hushed when slow time ends under it, and lets go when the room starts again', () => {
    const { sounds, levels } = silentRoom();
    sounds.sync(calmWorld(true));
    sounds.finale('blow');
    sounds.sync(calmWorld(false));
    expect(levels.music).toBeLessThan(0.1);
    sounds.finale('end');
    expect(levels.music).toBeCloseTo(0.5);
  });
});
